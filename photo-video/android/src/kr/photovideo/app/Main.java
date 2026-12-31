package kr.photovideo.app;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.util.*;
import org.json.*;

/** 앱에 든 index.html을 보여 주고, 파일 고르기·갤러리 저장·공유만 맡는다. */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final int IMAGE = 1, AUDIO = 2, EDGE = 2400;
    WebView web;
    final List<Uri> picked = Collections.synchronizedList(new ArrayList<Uri>());
    Uri saving, saved;
    OutputStream out;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(0xff14181b);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String path = r.getUrl().getPath();
                if (HOST.equals(r.getUrl().getHost()) && path != null) try {
                    if (path.equals("/index.html")) return ok("text/html", getAssets().open("index.html"));
                    if (path.equals("/mp4-muxer.js")) return ok("text/javascript", getAssets().open("mp4-muxer.js"));
                    if (path.startsWith("/pick/")) return open(picked.get(Integer.parseInt(path.substring(6))));
                } catch (Exception | OutOfMemoryError e) { /* 아래에서 404 */ }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            // API 24부터 호출된다. (컴파일용 라이브러리가 23이라 @Override를 붙이지 않음)
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.loadUrl("https://" + HOST + "/index.html");
    }

    static WebResourceResponse ok(String type, InputStream in) {
        return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), in);
    }

    /** 웹 화면이 못 여는 HEIC 사진은 JPEG으로 바꿔서 준다. */
    WebResourceResponse open(Uri u) throws IOException {
        String type = getContentResolver().getType(u);
        if (type == null) type = "application/octet-stream";
        if (!type.startsWith("image/hei")) return ok(type, getContentResolver().openInputStream(u));
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        decode(u, o);
        o.inJustDecodeBounds = false;
        o.inSampleSize = 1;
        while (Math.max(o.outWidth, o.outHeight) / (o.inSampleSize * 2) >= EDGE) o.inSampleSize *= 2;
        Bitmap m = decode(u, o);
        if (m == null) throw new IOException("heic");
        ByteArrayOutputStream j = new ByteArrayOutputStream();
        m.compress(Bitmap.CompressFormat.JPEG, 93, j);
        m.recycle();
        return ok("image/jpeg", new ByteArrayInputStream(j.toByteArray()));
    }

    Bitmap decode(Uri u, BitmapFactory.Options o) throws IOException {
        try (InputStream in = getContentResolver().openInputStream(u)) { return BitmapFactory.decodeStream(in, null, o); }
    }

    class Bridge {
        @JavascriptInterface public void pick(final String kind) {
            final boolean img = "image".equals(kind);
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(img ? "image/*" : "audio/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, img);
                try { startActivityForResult(i, img ? IMAGE : AUDIO); }
                catch (ActivityNotFoundException e) { toast("파일을 고를 앱이 없습니다."); }
            }});
        }

        @JavascriptInterface public void keepOn(final boolean on) {
            runOnUiThread(new Runnable() { public void run() {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }});
        }

        /** 갤러리에 저장: 시작 → 조각 여러 번 → 끝. 실패하면 만들다 만 파일을 지운다. */
        @JavascriptInterface public boolean saveBegin(String name) {
            try {
                ContentValues v = new ContentValues();
                v.put("_display_name", name);
                v.put("mime_type", "video/mp4");
                v.put("relative_path", "Movies/사진영상");
                v.put("is_pending", 1);
                saving = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                out = getContentResolver().openOutputStream(saving);
                return out != null;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface public boolean saveChunk(String b64) {
            try { out.write(Base64.decode(b64, Base64.DEFAULT)); return true; }
            catch (Exception e) { return false; }
        }

        @JavascriptInterface public boolean saveEnd(boolean good) {
            try { if (out != null) out.close(); } catch (IOException e) { good = false; }
            out = null;
            if (saving == null) return false;
            try {
                if (good) {
                    ContentValues v = new ContentValues();
                    v.put("is_pending", 0);
                    good = getContentResolver().update(saving, v, null, null) > 0;
                }
                if (good) saved = saving; else getContentResolver().delete(saving, null, null);
            } catch (Exception e) { good = false; }
            saving = null;
            return good;
        }

        @JavascriptInterface public void share() {
            final Uri u = saved;
            if (u == null) return;
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, u)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri("", u));
                startActivity(Intent.createChooser(i, "영상 공유"));
            }});
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        if (res != RESULT_OK || d == null || (req != IMAGE && req != AUDIO)) return;
        List<Uri> list = new ArrayList<Uri>();
        ClipData c = d.getClipData();
        if (c != null) for (int i = 0; i < c.getItemCount(); i++) list.add(c.getItemAt(i).getUri());
        else if (d.getData() != null) list.add(d.getData());
        JSONArray a = new JSONArray();
        try {
            for (Uri u : list) {
                // 다른 앱이 준 content 주소만 받는다.
                if (u == null || !"content".equals(u.getScheme())) continue;
                picked.add(u);
                a.put(new JSONObject().put("id", picked.size() - 1).put("name", req == AUDIO ? name(u) : ""));
            }
        } catch (JSONException e) { return; }
        web.evaluateJavascript("appPicked('" + (req == IMAGE ? "image" : "audio") + "'," + a + ")", null);
    }

    String name(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) { /* 이름 없이 쓴다 */ }
        return "고른 음악";
    }

    void toast(String m) { web.evaluateJavascript("appToast('" + m + "')", null); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.appBack&&appBack())", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
