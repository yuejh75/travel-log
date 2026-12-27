// PDF 축소·분할 엔진. 모든 처리는 브라우저 안에서 이루어진다.
// PDF 해석은 pdf-lib이 하고, 저장은 메모리를 아끼려고 Blob 조각으로 직접 쓴다.
const PdfFit = (() => {
  const { PDFDocument, PDFName, PDFDict, PDFArray, PDFRef, PDFRawStream, PDFNumber, PDFBool, decodePDFRawStream } = PDFLib;
  const N = s => PDFName.of(s);
  const enc = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255);
  const tick = () => new Promise(r => setTimeout(r));

  // 약한 압축부터 강한 압축 순서. 0은 이미지를 건드리지 않는다.
  const LEVELS = [null, { dpi: 220, q: .85 }, { dpi: 170, q: .78 }, { dpi: 140, q: .68 }, { dpi: 110, q: .58 }, { dpi: 85, q: .45 }];

  class Fail extends Error {}

  async function pipe(bytes, stream) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  }
  const deflate = b => pipe(b, new CompressionStream('deflate'));

  function toBytes(obj) {
    const b = new Uint8Array(obj.sizeInBytes());
    obj.copyBytesInto(b, 0);
    return b;
  }

  // ───── 읽기 ─────
  async function open(file) {
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); }
    catch { throw new Fail('파일이 너무 커서 이 기기의 메모리로는 열 수 없습니다. PC의 크롬에서 다시 시도해 주세요.'); }
    if (!new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF')) throw new Fail('PDF 파일이 아닙니다.');
    bytes.slice = Uint8Array.prototype.subarray; // 스트림을 복사하지 않고 원본을 가리키게 한다
    let doc;
    try { doc = await PDFDocument.load(bytes, { updateMetadata: false, objectsPerTick: 500 }); }
    catch (e) {
      if (/encrypt/i.test(e.message)) throw new Fail('암호나 편집 제한이 걸린 PDF입니다. 제한을 푼 뒤 다시 시도해 주세요.');
      throw new Fail('PDF를 읽지 못했습니다. 파일이 손상되었을 수 있습니다.');
    }
    const ctx = doc.context, get = o => ctx.lookup(o), root = get(ctx.trailerInfo.Root);
    const pages = [], seen = new Set();
    const walk = (ref, inherit) => {
      const d = get(ref);
      if (!(d instanceof PDFDict)) return;
      const own = { ...inherit };
      for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (d.get(N(k))) own[k] = d.get(N(k));
      const kids = get(d.get(N('Kids')));
      if (kids instanceof PDFArray) {
        if (seen.has(d)) return;
        seen.add(d);
        for (const k of kids.asArray()) walk(k, own);
      } else if (ref instanceof PDFRef) pages.push({ ref, dict: d, own });
    };
    walk(root.get(N('Pages')), {});
    if (!pages.length) throw new Fail('페이지를 찾지 못했습니다. 파일이 손상되었을 수 있습니다.');
    return { ctx, get, root, pages, pageRefs: new Set(pages.map(p => p.ref)) };
  }

  // start에서 참조로 닿는 모든 객체를 seen에 담는다. add는 새 객체마다 불린다.
  function reach(pdf, start, seen, add, stop) {
    const stack = [start];
    while (stack.length) {
      const o = stack.pop();
      if (o instanceof PDFRef) {
        if (seen.has(o) || stop?.has(o)) continue;
        const v = pdf.ctx.lookup(o);
        if (!v) continue;
        seen.add(o);
        add?.(o, v);
        stack.push(v);
      } else if (o instanceof PDFDict) { for (const [, v] of o.entries()) stack.push(v); }
      else if (o instanceof PDFArray) { for (const v of o.asArray()) stack.push(v); }
      else if (o instanceof PDFRawStream) stack.push(o.dict);
    }
  }

  // ───── 쓰기 ─────
  // objs: Map<PDFRef, 객체>. 스트림의 새 내용은 pdf.swap(Map<ref, {dict, data}>)에서 찾는다.
  async function write(pdf, objs, rootRef, extra) {
    const parts = [];
    let buf = [], held = 0, pos = 0;
    const put = b => {
      buf.push(b);
      const n = b.size ?? b.length;
      pos += n; held += n;
      if (held > 16e6) { parts.push(new Blob(buf)); buf = []; held = 0; }
    };
    const rows = new Map(), small = [];
    let max = 0;
    put(enc('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n'));
    const stream = (num, gen, dict, data) => {
      rows.set(num, [1, pos, gen]);
      dict.set(N('Length'), PDFNumber.of(data.size ?? data.length));
      put(enc(`${num} ${gen} obj\n`)); put(toBytes(dict)); put(enc('\nstream\n')); put(data); put(enc('\nendstream\nendobj\n'));
    };
    let count = 0;
    for (const [ref, obj] of objs) {
      max = Math.max(max, ref.objectNumber);
      if (obj instanceof PDFRawStream) {
        const s = pdf.swap?.get(ref);
        stream(ref.objectNumber, ref.generationNumber, s?.dict ?? obj.dict, s?.data ?? obj.contents);
        if (++count % 200 === 0) await tick();
      } else if (ref.generationNumber) {
        rows.set(ref.objectNumber, [1, pos, ref.generationNumber]);
        put(enc(`${ref.objectNumber} ${ref.generationNumber} obj\n`)); put(toBytes(obj)); put(enc('\nendobj\n'));
      } else small.push([ref.objectNumber, obj]);
    }
    let next = Math.max(max, pdf.ctx.largestObjectNumber) + 1;
    for (let i = 0; i < small.length; i += 200) {
      const chunk = small.slice(i, i + 200), num = next++, bodies = [];
      let head = '', off = 0;
      chunk.forEach(([n, o], j) => {
        const b = toBytes(o);
        head += `${n} ${off} `; off += b.length + 1;
        bodies.push(b, enc('\n'));
        rows.set(n, [2, num, j]);
      });
      const data = await deflate(new Blob([enc(head), ...bodies]));
      stream(num, 0, pdf.ctx.obj({ Type: 'ObjStm', N: chunk.length, First: head.length, Filter: 'FlateDecode' }), data);
    }
    // 상호 참조 스트림
    const num = next++, at = pos;
    rows.set(num, [1, at, 0]);
    rows.set(0, [0, 0, 65535]);
    const nums = [...rows.keys()].sort((a, b) => a - b), table = new Uint8Array(nums.length * 8), index = [];
    nums.forEach((n, i) => {
      const [t, a, b] = rows.get(n), p = i * 8;
      table[p] = t;
      for (let k = 0, v = a; k < 5; k++) { table[p + 5 - k] = v % 256; v = Math.floor(v / 256); }
      table[p + 6] = b >> 8; table[p + 7] = b & 255;
      if (i && nums[i - 1] === n - 1) index[index.length - 1]++; else index.push(n, 1);
    });
    const d = pdf.ctx.obj({ Type: 'XRef', Size: next, W: [1, 5, 2], Index: index, Filter: 'FlateDecode' });
    d.set(N('Root'), rootRef);
    for (const [k, v] of Object.entries(extra ?? {})) if (v) d.set(N(k), v);
    stream(num, 0, d, await deflate(table));
    put(enc(`startxref\n${at}\n%%EOF\n`));
    parts.push(new Blob(buf));
    return new Blob(parts, { type: 'application/pdf' });
  }

  async function writeWhole(pdf) {
    const { Root, Info, ID } = pdf.ctx.trailerInfo, objs = new Map(), seen = new Set();
    for (const r of [Root, Info]) if (r) reach(pdf, r, seen, (ref, o) => objs.set(ref, o));
    return write(pdf, objs, Root, { Info: Info instanceof PDFRef ? Info : null, ID });
  }

  // ───── 이미지 ─────
  function filters(pdf, dict) {
    const f = pdf.get(dict.get(N('Filter')));
    return (f instanceof PDFArray ? f.asArray().map(pdf.get) : f ? [f] : []).map(x => x.asString().slice(1));
  }
  const num = (pdf, d, k, def) => { const v = pdf.get(d.get(N(k))); return v instanceof PDFNumber ? v.asNumber() : def; };

  // 색 공간 → 성분 수. 다룰 수 없는 색 공간은 0.
  function colors(pdf, cs) {
    cs = pdf.get(cs);
    if (cs instanceof PDFName) return { '/DeviceRGB': 3, '/DeviceGray': 1, '/DeviceCMYK': 4 }[cs.asString()] ?? 0;
    if (!(cs instanceof PDFArray)) return 0;
    const kind = pdf.get(cs.get(0)).asString();
    if (kind === '/CalRGB') return 3;
    if (kind === '/CalGray') return 1;
    if (kind === '/ICCBased') { const n = num(pdf, pdf.get(cs.get(1)).dict, 'N', 0); return n; }
    return 0;
  }

  // 다시 압축해도 안전한 이미지만 고르고, 가장 크게 놓일 수 있는 페이지 길이(인치)를 함께 기록한다.
  function findImages(pdf) {
    const found = new Map(), masks = new Set();
    for (const p of pdf.pages) {
      const box = pdf.get(p.own.MediaBox);
      let inch = 11.7;
      if (box instanceof PDFArray && box.size() === 4) {
        const [a, b, c, d] = box.asArray().map(v => pdf.get(v)?.asNumber?.() ?? 0);
        inch = Math.max(Math.abs(c - a), Math.abs(d - b)) / 72 * num(pdf, p.dict, 'UserUnit', 1);
      }
      inch = Math.min(Math.max(inch, 4), 16.5);
      const add = (ref, o) => {
        if (!(o instanceof PDFRawStream) || o.dict.get(N('Subtype')) !== N('Image')) return;
        const m = o.dict.get(N('SMask'));
        if (m) masks.add(m);
        found.set(ref, { ref, obj: o, inch: Math.max(inch, found.get(ref)?.inch ?? 0) });
      };
      const seen = new Set();
      if (p.own.Resources) reach(pdf, p.own.Resources, seen, add, pdf.pageRefs);
      if (p.dict.get(N('Annots'))) reach(pdf, p.dict.get(N('Annots')), seen, add, pdf.pageRefs);
    }
    const out = [];
    for (const im of found.values()) {
      const d = im.obj.dict, f = filters(pdf, d), size = im.obj.contents.length;
      const last = f[f.length - 1];
      if (masks.has(im.ref) || size < 8000) continue;
      if (pdf.get(d.get(N('ImageMask'))) === PDFBool.True) continue;
      const dec = pdf.get(d.get(N('Decode')));
      if (dec) { // 뒤집힌 CMYK만 다룬다
        if (!(dec instanceof PDFArray) || dec.asArray().map(v => pdf.get(v).asNumber?.()).join() !== '1,0,1,0,1,0,1,0') continue;
        im.invert = true;
      }
      if (pdf.get(d.get(N('Mask'))) instanceof PDFArray) continue;
      const soft = pdf.get(d.get(N('SMask')));
      if (soft?.dict?.get(N('Matte'))) continue;
      if (f.some(x => !['FlateDecode', 'DCTDecode'].includes(x)) || f.length > 2 || (f.length === 2 && last !== 'DCTDecode')) continue;
      im.w = num(pdf, d, 'Width', 0); im.h = num(pdf, d, 'Height', 0);
      im.size = size; im.jpeg = last === 'DCTDecode'; im.wrapped = f.length === 2;
      if (!im.w || !im.h || im.w * im.h > 120e6) continue;
      if (im.jpeg) {
        if (d.get(N('DecodeParms')) && !im.wrapped) continue;
        im.n = colors(pdf, d.get(N('ColorSpace')));
      } else {
        if (num(pdf, d, 'BitsPerComponent', 8) !== 8) continue;
        const cs = pdf.get(d.get(N('ColorSpace')));
        if (cs instanceof PDFArray && pdf.get(cs.get(0)) === N('Indexed')) {
          im.base = colors(pdf, cs.get(1)); im.lut = pdf.get(cs.get(3)); im.n = im.base ? 1 : 0;
        } else im.n = colors(pdf, cs);
      }
      if (im.n && (!im.invert || im.n === 4)) out.push(im);
    }
    return out;
  }

  async function inflate(obj) {
    try { return await pipe(obj.contents, new DecompressionStream('deflate')); }
    catch { return decodePDFRawStream(obj).decode(); }
  }

  // PDF 뷰어는 EXIF 회전과 내장 색 프로필을 무시하므로 브라우저도 못 보게 걷어 낸다.
  function cleanJpeg(b) {
    if (b[0] !== 0xFF || b[1] !== 0xD8) return null;
    const keep = [b.subarray(0, 2)];
    let i = 2, comps = 0;
    while (i + 4 < b.length) {
      if (b[i] !== 0xFF) return null;
      const m = b[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m === 0xDA) break;
      const len = (b[i + 2] << 8 | b[i + 3]) + 2;
      if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) comps = b[i + 9];
      if (m !== 0xE1 && m !== 0xE2) keep.push(b.subarray(i, i + len));
      i += len;
    }
    keep.push(b.subarray(i));
    return { comps, blob: new Blob(keep, { type: 'image/jpeg' }) };
  }

  function unpredict(raw, w, h, n, pred) {
    const row = w * n, out = new Uint8Array(row * h);
    if (pred < 10) {
      if (raw.length < out.length) return null;
      out.set(raw.subarray(0, out.length));
      if (pred === 2) for (let y = 0; y < h; y++) for (let x = n; x < row; x++) out[y * row + x] += out[y * row + x - n];
      return out;
    }
    if (raw.length < (row + 1) * h) return null;
    for (let y = 0; y < h; y++) {
      const t = raw[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
      for (let x = 0; x < row; x++) {
        const a = x >= n ? out[o + x - n] : 0, b = y ? out[o + x - row] : 0;
        let p = 0;
        if (t === 1) p = a; else if (t === 2) p = b; else if (t === 3) p = (a + b) >> 1;
        else if (t === 4) {
          const c = x >= n && y ? out[o + x - row - n] : 0, e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c);
          p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        }
        out[o + x] = raw[s + x] + p;
      }
    }
    return out;
  }

  // CMYK(0~255) → RGB. 계수는 PDF.js(Apache-2.0)의 인쇄 색 근사식.
  function cmyk(s, i, o, p, flip) {
    const v = j => (flip ? 255 - s[i + j] : s[i + j]) / 255, c = v(0), m = v(1), y = v(2), k = v(3);
    o[p] = 255 + c * (-4.387332384609988 * c + 54.48615194189176 * m + 18.82290502165302 * y + 212.25662451639585 * k - 285.2331026137004) + m * (1.7149763477362134 * m - 5.6096736904047315 * y - 17.873870861415444 * k - 5.497006427196366) + y * (-2.5217340131683033 * y - 21.248923337353073 * k + 17.5119270841813) + k * (-21.86122147463605 * k - 189.48180835922747);
    o[p + 1] = 255 + c * (8.841041422036149 * c + 60.118027045597366 * m + 6.871425592049007 * y + 31.159100130055922 * k - 79.2970844816548) + m * (-15.310361306967817 * m + 17.575251261109482 * y + 131.35250912493976 * k - 190.9453302588951) + y * (4.444339102852739 * y + 9.8632861493405 * k - 24.86741582555878) + k * (-20.737325471181034 * k - 187.80453709719578);
    o[p + 2] = 255 + c * (0.8842522430003296 * c + 8.078677503112928 * m + 30.89978309703729 * y - 0.23883238689178934 * k - 14.183576799673286) + m * (10.49593273432072 * m + 63.02378494754052 * y + 50.606957656360734 * k - 112.23884253719248) + y * (0.03296041114873217 * y + 115.60384449646641 * k - 193.58209356861505) + k * (-22.33816807309886 * k - 180.12613974708367);
  }

  // 브라우저마다 CMYK JPEG의 색을 다르게 풀어서 직접 해독한다. 결과는 PDF에 적힌 값의 반전이다.
  function decodeCmyk(bytes) {
    const j = new JpegImage();
    j.opts = { tolerantDecoding: true, maxResolutionInMP: 120, maxMemoryUsageInMB: 2000 };
    JpegImage.resetMaxMemoryUsage(2000 * 1024 * 1024);
    j.parse(bytes);
    return j.components.length === 4 ? { w: j.width, h: j.height, px: j.getData(j.width, j.height) } : null;
  }

  async function bitmap(pdf, im) {
    if (im.jpeg) {
      const src = im.wrapped ? await inflate(outerOnly(im.obj)) : im.obj.contents;
      if (im.n === 4) {
        await tick();
        const r = decodeCmyk(src);
        if (!r) return null;
        const img = new ImageData(r.w, r.h);
        for (let i = 0; i < r.px.length; i += 4) { cmyk(r.px, i, img.data, i, !im.invert); img.data[i + 3] = 255; }
        return createImageBitmap(img);
      }
      const j = cleanJpeg(src);
      if (!j || j.comps !== im.n) return null;
      return createImageBitmap(j.blob, { colorSpaceConversion: 'none' });
    }
    let parms = pdf.get(im.obj.dict.get(N('DecodeParms')));
    if (parms instanceof PDFArray) parms = pdf.get(parms.get(0));
    const pred = parms instanceof PDFDict ? num(pdf, parms, 'Predictor', 1) : 1;
    if (pred > 1 && (num(pdf, parms, 'Colors', 1) !== im.n || num(pdf, parms, 'Columns', 1) !== im.w)) return null;
    const raw = filters(pdf, im.obj.dict).length ? await inflate(im.obj) : im.obj.contents;
    const px = unpredict(raw, im.w, im.h, im.n, pred);
    if (!px) return null;
    const img = new ImageData(im.w, im.h), o = img.data, total = im.w * im.h;
    let lut = null;
    if (im.lut) lut = im.lut instanceof PDFRawStream ? decodePDFRawStream(im.lut).decode() : im.lut.asBytes();
    for (let i = 0, p = 0; i < total; i++, p += 4) {
      let src = px, k = i * im.n, n = im.n;
      if (lut) { src = lut; n = im.base; k = px[i] * n; }
      if (n === 4) { cmyk(src, k, o, p, im.invert); o[p + 3] = 255; continue; }
      o[p] = src[k]; o[p + 1] = src[n === 3 ? k + 1 : k]; o[p + 2] = src[n === 3 ? k + 2 : k]; o[p + 3] = 255;
    }
    return createImageBitmap(img);
  }
  // [FlateDecode DCTDecode]에서 바깥 압축만 풀기 위한 껍데기
  function outerOnly(obj) {
    const d = obj.dict.clone();
    d.set(N('Filter'), N('FlateDecode')); d.delete(N('DecodeParms'));
    return PDFRawStream.of(d, obj.contents);
  }

  async function shrink(pdf, im, level) {
    let bmp;
    try { bmp = await bitmap(pdf, im); } catch { return null; }
    if (!bmp) return null;
    const k = Math.min(1, level.dpi * im.inch / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { alpha: false });
    if (!g) { bmp.close(); return null; }
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const data = await new Promise(r => c.toBlob(r, 'image/jpeg', level.q));
    c.width = c.height = 0;
    if (!data || data.type !== 'image/jpeg' || data.size > im.size * .95) return null;
    const dict = im.obj.dict.clone();
    dict.set(N('Filter'), N('DCTDecode'));
    dict.delete(N('DecodeParms'));
    dict.delete(N('Decode'));
    dict.set(N('Width'), PDFNumber.of(w)); dict.set(N('Height'), PDFNumber.of(h));
    dict.set(N('BitsPerComponent'), PDFNumber.of(8));
    if (im.n !== 3 || im.lut) dict.set(N('ColorSpace'), N('DeviceRGB'));
    return { dict, data };
  }

  // 압축되지 않은 스트림을 무손실로 압축하고, 편집 프로그램 전용 데이터를 뺀다.
  async function tidy(pdf) {
    const base = new Map();
    for (const p of pdf.pages) for (const k of ['PieceInfo', 'Thumb']) p.dict.delete(N(k));
    pdf.root.delete(N('PieceInfo'));
    for (const [ref, o] of pdf.ctx.enumerateIndirectObjects()) {
      if (!(o instanceof PDFRawStream) || o.dict.get(N('Filter')) || o.dict.get(N('F')) || o.contents.length < 300) continue;
      if (o.dict.get(N('Type')) === N('Metadata')) continue;
      const data = await deflate(o.contents);
      if (data.length > o.contents.length * .95) continue;
      const dict = o.dict.clone();
      dict.set(N('Filter'), N('FlateDecode')); dict.delete(N('DecodeParms'));
      base.set(ref, { dict, data: new Blob([data]) });
    }
    return base;
  }

  // ───── 분할 ─────
  // 여러 페이지가 이미지 목록 하나를 함께 쓰는 PDF는 실제로 그리는 것만 남겨야 나눌 수 있다.
  async function pruned(pdf, p) {
    const res = pdf.get(p.own.Resources), xo = res && pdf.get(res.get(N('XObject')));
    if (!(xo instanceof PDFDict) || xo.keys().length < 2) return p.own.Resources;
    const fonts = pdf.get(res.get(N('Font')));
    if (fonts instanceof PDFDict && fonts.values().some(f => pdf.get(f)?.get?.(N('Subtype')) === N('Type3'))) return p.own.Resources;
    const c = pdf.get(p.dict.get(N('Contents'))), used = new Set();
    let text = '';
    try {
      for (const r of c instanceof PDFArray ? c.asArray() : c ? [c] : []) {
        const s = pdf.get(r), f = filters(pdf, s.dict);
        const b = !f.length ? s.contents : f.length === 1 && f[0] === 'FlateDecode' ? await inflate(s) : decodePDFRawStream(s).decode();
        text += new TextDecoder('latin1').decode(b) + '\n';
      }
    } catch { return p.own.Resources; }
    for (const m of text.matchAll(/\/([^\s\/\[\]<>(){}%]+)\s+Do\b/g)) used.add(N(m[1]));
    const slim = pdf.ctx.obj({});
    for (const [k, v] of xo.entries()) {
      if (!used.has(k)) continue;
      const o = pdf.get(v);
      if (o?.dict?.get(N('Subtype')) === N('Form') && !o.dict.get(N('Resources'))) return p.own.Resources;
      slim.set(k, v);
    }
    const out = res.clone();
    out.set(N('XObject'), slim);
    return out;
  }

  async function split(pdf, limit, say, check) {
    const sizes = new Map(), sizeOf = (ref, o) => {
      let n = sizes.get(ref);
      if (n === undefined) {
        const s = pdf.swap?.get(ref);
        n = (o instanceof PDFRawStream ? (s?.dict ?? o.dict).sizeInBytes() + (s ? s.data.size : o.contents.length) + 60 : o.sizeInBytes()) + 30;
        sizes.set(ref, n);
      }
      return n;
    };
    const top = pdf.ctx.largestObjectNumber, rootRef = PDFRef.of(top + 1), treeRef = PDFRef.of(top + 2);
    const form = pdf.get(pdf.root.get(N('AcroForm')));
    const base = pdf.ctx.obj({ Type: 'Catalog' });
    for (const k of ['OCProperties', 'Lang', 'ViewerPreferences', 'PageLayout', 'OutputIntents']) if (pdf.root.get(N(k))) base.set(N(k), pdf.root.get(N(k)));
    let formBase = null;
    if (form instanceof PDFDict) { formBase = form.clone(); for (const k of ['Fields', 'XFA', 'SigFlags', 'CO']) formBase.delete(N(k)); }
    const fresh = () => {
      const g = { seen: new Set(), objs: new Map(), pages: [], fields: new Set(), size: 3000 };
      const add = (r, o) => { g.objs.set(r, o); g.size += sizeOf(r, o); };
      reach(pdf, base, g.seen, add, pdf.pageRefs);
      if (formBase) reach(pdf, formBase, g.seen, add, pdf.pageRefs);
      return g;
    };
    // 다른 파일로 간 페이지를 가리키는 링크는 뺀다
    const dropDeadLinks = (page, here, objs) => {
      const list = pdf.get(page.get(N('Annots')));
      if (!(list instanceof PDFArray)) return;
      const keep = pdf.ctx.obj([]);
      for (const r of list.asArray()) {
        const a = pdf.get(r);
        if (a instanceof PDFDict && a.get(N('Subtype')) === N('Link')) {
          const act = pdf.get(a.get(N('A'))), dest = pdf.get(a.get(N('Dest')) ?? act?.get?.(N('D')));
          const to = dest instanceof PDFArray && dest.size() ? dest.get(0) : null;
          if (to instanceof PDFRef && !here.has(to)) { objs.delete(r); continue; }
        }
        keep.push(r);
      }
      page.set(N('Annots'), keep);
    };
    const parts = [];
    const finish = async g => {
      check();
      say(`${parts.length + 1}번째 파일을 쓰는 중`);
      const root = base.clone(), kids = pdf.ctx.obj([]);
      const here = new Set(g.pages.map(p => p.ref));
      for (const p of g.pages) {
        dropDeadLinks(p.dict, here, g.objs);
        g.objs.set(p.ref, p.dict); kids.push(p.ref);
      }
      const tree = pdf.ctx.obj({ Type: 'Pages', Count: g.pages.length });
      tree.set(N('Kids'), kids);
      root.set(N('Pages'), treeRef);
      if (formBase && g.fields.size) {
        const f = formBase.clone(), a = pdf.ctx.obj([]);
        for (const r of g.fields) a.push(r);
        f.set(N('Fields'), a); root.set(N('AcroForm'), f);
      }
      g.objs.set(rootRef, root); g.objs.set(treeRef, tree);
      const info = pdf.ctx.trailerInfo.Info;
      if (info instanceof PDFRef && pdf.get(info)) reach(pdf, info, g.seen, (r, o) => g.objs.set(r, o), pdf.pageRefs);
      const blob = await write(pdf, g.objs, rootRef, { Info: info instanceof PDFRef ? info : null });
      parts.push({ blob, from: g.pages[0].no, to: g.pages[g.pages.length - 1].no, over: blob.size > limit });
    };
    let g = fresh();
    for (let i = 0; i < pdf.pages.length; i++) {
      if (i % 20 === 0) { check(); say(`페이지 크기를 재는 중 ${i + 1}/${pdf.pages.length}`, i / pdf.pages.length); await tick(); }
      const p = pdf.pages[i], dict = p.dict.clone();
      for (const [k, v] of Object.entries(p.own)) dict.set(N(k), v);
      for (const k of ['B', 'StructParents', 'Parent']) dict.delete(N(k));
      if (p.own.Resources) dict.set(N('Resources'), await pruned(pdf, p));
      const fields = [];
      const annots = pdf.get(dict.get(N('Annots')));
      if (formBase && annots instanceof PDFArray) for (const r of annots.asArray()) {
        let ref = r, a = pdf.get(r), guard = 0;
        if (!(a instanceof PDFDict) || a.get(N('Subtype')) !== N('Widget')) continue;
        while (a.get(N('Parent')) instanceof PDFRef && guard++ < 50) { ref = a.get(N('Parent')); a = pdf.get(ref); }
        if (ref instanceof PDFRef) fields.push(ref);
      }
      const page = { ref: p.ref, dict, no: i + 1 };
      const measure = g => {
        const got = [], seen = { has: r => g.seen.has(r) || mine.has(r), add: r => mine.add(r) }, mine = new Set();
        let n = dict.sizeInBytes() + 60 + fields.length * 12;
        reach(pdf, dict, seen, (r, o) => { got.push([r, o]); n += sizeOf(r, o); }, pdf.pageRefs);
        return { got, n };
      };
      let m = measure(g);
      if (g.pages.length && g.size + m.n > limit) { await finish(g); g = fresh(); m = measure(g); }
      for (const [r, o] of m.got) { g.seen.add(r); g.objs.set(r, o); }
      g.size += m.n; dict.set(N('Parent'), treeRef);
      g.pages.push(page); fields.forEach(r => g.fields.add(r));
    }
    await finish(g);
    return parts;
  }

  // ───── 전체 흐름 ─────
  // opt: { limit(바이트), mode: 'auto' | 'split', floor(LEVELS 번호) }
  async function run(file, opt, say = () => {}, cancelled = () => false) {
    const check = () => { if (cancelled()) throw new Fail('취소했습니다.'); };
    const { limit } = opt;
    if (file.size <= limit) return { kind: 'fits', parts: [] };
    say('PDF를 읽는 중');
    await tick();
    const pdf = await open(file), notes = [], names = pdf.get(pdf.root.get(N('Names')));
    const form = pdf.get(pdf.root.get(N('AcroForm')));
    if (form instanceof PDFDict && num(pdf, form, 'SigFlags', 0) & 1) notes.push('전자서명이 있는 문서입니다. 결과 파일에서는 서명이 유효하지 않으니 원본을 보관하세요.');
    const splitNote = () => {
      const lost = [];
      if (pdf.root.get(N('Outlines'))) lost.push('책갈피');
      if (names instanceof PDFDict && names.get(N('EmbeddedFiles'))) lost.push('첨부 파일');
      if (lost.length) notes.push(`나눈 파일에는 ${lost.join('와 ')}${lost.at(-1) === '책갈피' ? '가' : '이'} 들어가지 않습니다.`);
    };
    const pages = pdf.pages.length;
    let level = 0;
    if (opt.mode === 'auto') {
      check();
      say('불필요한 데이터를 정리하는 중');
      const base = await tidy(pdf);
      pdf.swap = base;
      let blob = await writeWhole(pdf);
      if (blob.size <= limit) return { kind: 'shrunk', level: 0, pages, notes, parts: [{ blob, from: 1, to: pages }] };
      const images = findImages(pdf), total = images.reduce((s, i) => s + i.size, 0), rest = blob.size - total;
      blob = null;
      if (images.length) {
        // 몇 장만 먼저 줄여 보고 목표에 맞는 단계를 고른다
        const sorted = [...images].sort((a, b) => b.size - a.size), pick = [];
        for (let k = 0, n = Math.min(6, sorted.length); k < n; k++) pick.push(sorted[Math.floor(k * sorted.length / n)]);
        const was = pick.reduce((s, i) => s + i.size, 0);
        level = opt.floor;
        for (let l = 1; l < opt.floor; l++) {
          check();
          say('알맞은 화질을 찾는 중', l / opt.floor);
          let now = 0;
          for (const im of pick) now += (await shrink(pdf, im, LEVELS[l]))?.data.size ?? im.size;
          if (rest + total * now / was <= limit * .97) { level = l; break; }
        }
        for (; level <= opt.floor; level++) {
          pdf.swap = new Map(base);
          for (let i = 0; i < images.length; i++) {
            check();
            say(`이미지를 줄이는 중 ${i + 1}/${images.length}`, i / images.length);
            const s = await shrink(pdf, images[i], LEVELS[level]);
            if (s) pdf.swap.set(images[i].ref, s);
          }
          say('파일을 쓰는 중', 1);
          blob = await writeWhole(pdf);
          if (blob.size <= limit) return { kind: 'shrunk', level, pages, notes, parts: [{ blob, from: 1, to: pages }] };
        }
        level = opt.floor;
      }
    }
    const parts = await split(pdf, limit, say, check);
    splitNote();
    return { kind: 'split', level, pages, notes, parts };
  }

  return { run, LEVELS, Fail };
})();
