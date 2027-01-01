// 모든 그림은 벡터로 그려 화면 해상도에 맞춰 선명하게 나옵니다.
const T=56,COLS=20,ROWS=10,OX=80,OY=104,W=1280,H=720,TAU=Math.PI*2;
const PAL=[
 {sky:['#0d3447','#1d6670','#4d9a8a'],far:'#2b7378',mid:'#1a5059',near:'#0f3843',moon:'#fff0c4',mote:'#ffe9a0',
  b:['#ffdc9c','#dca05a','#a86a3a','#6e4128'],s:['#5d8b94','#335a66','#1f3d49','#122a35']},
 {sky:['#2a0d18','#701f22','#d0532c'],far:'#7c2726',mid:'#54191f',near:'#330f18',moon:'#ffb35a',mote:'#ff9a4a',
  b:['#d9eef0','#86b3bd','#51808f','#2f5262'],s:['#94555a','#632f3a','#421d2a','#27101a']},
 {sky:['#0a1c50','#1b4d94','#5fb6c9'],far:'#285fa3',mid:'#1a4381',near:'#102c60',moon:'#eafcff',mote:'#c8fbff',
  b:['#ffe9dc','#eeb096','#bd7568','#7b4450'],s:['#7c9be0','#4461ac','#2b4080','#192756']},
 {sky:['#0f3d57','#3b8ba6','#b5e6e8'],far:'#5aa6ba',mid:'#358099',near:'#1d5d76',moon:'#ffffff',mote:'#ffffff',
  b:['#ffe0d4','#f09a86','#c05c58','#7a3140'],s:['#c9f4fa','#6fbccf','#39809a','#1a4d66']},
 {sky:['#3b2145','#b0523f','#f3b25a'],far:'#a8553f',mid:'#7c3a38',near:'#4c2434',moon:'#ffe9b0',mote:'#ffe2a0',
  b:['#ccfff2','#55c6b0','#2b8878','#17544e'],s:['#efc888','#a8744a','#6f4632','#43281f']},
 {sky:['#16304f','#a2557a','#ffbe93'],far:'#8a5a80',mid:'#5d4370',near:'#34305a',moon:'#fff3d6',mote:'#ffe6c0',
  b:['#fffbe8','#ead6a0','#b1925a','#6e5433'],s:['#9aa2c8','#565c8c','#373b62','#1d2040']}
];
function rng(s){return()=>{s=(s*16807)%2147483647;return s/2147483647}}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function circ(c,x,y,r,f){c.beginPath();c.arc(x,y,r,0,TAU);if(f)c.fillStyle=f;c.fill()}
function ell(c,x,y,a,b,f,ro=0){c.beginPath();c.ellipse(x,y,a,b,ro,0,TAU);if(f)c.fillStyle=f;c.fill()}
function poly(c,p,f){c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fillStyle=f;c.fill()}
function lg(c,x0,y0,x1,y1,...s){const g=c.createLinearGradient(x0,y0,x1,y1);s.forEach((v,i)=>g.addColorStop(i/(s.length-1),v));return g}
function rg(c,x,y,r,a,b){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function layer(w,h,k,fn){const v=document.createElement('canvas');v.width=Math.ceil(w*k);v.height=Math.ceil(h*k);const c=v.getContext('2d');c.scale(k,k);fn(c);return v}

// ---- 배경 ----
function arch(c,x,y,w,h,col){ // 뚫린 아치가 있는 벽
 c.fillStyle=col;c.beginPath();c.rect(x,y,w,h);
 const p=w*.2,r=w*.3;c.moveTo(x+p,y+h);c.lineTo(x+p,y+h*.42);c.arc(x+w/2,y+h*.42,r,Math.PI,0);c.lineTo(x+w-p,y+h);c.closePath();c.fill('evenodd');
 c.fillRect(x-6,y-10,w+12,14);c.fillRect(x-2,y-20,w+4,8);
}
function backdrop(c,w,seed){
 const p=PAL[w],R=rng(seed*97+11);
 c.fillStyle=lg(c,0,0,0,H,...p.sky);c.fillRect(0,0,W,H);
 if(w===0){
  c.fillStyle=rg(c,930,215,330,'#fff0c466','#fff0c400');c.fillRect(0,0,W,H);
  circ(c,930,215,86,p.moon);c.globalAlpha=.16;circ(c,905,195,20,'#a08a60');circ(c,955,240,28,'#a08a60');circ(c,945,180,10,'#a08a60');c.globalAlpha=1;
  for(let i=0;i<60;i++)circ(c,R()*W,R()*330,R()*1.5+.4,'#ffffff99');
  c.fillStyle='#5aa59a';c.beginPath();c.moveTo(0,480);c.bezierCurveTo(220,360,380,450,560,430);c.bezierCurveTo(760,400,960,340,W,440);c.lineTo(W,H);c.lineTo(0,H);c.globalAlpha=.55;c.fill();c.globalAlpha=1;
  arch(c,180,330,150,390,p.far);arch(c,330,330,150,390,p.far);arch(c,1010,300,170,420,p.far);
  poly(c,[[480,330],[540,352],[520,400],[560,440],[540,720],[480,720]],p.far);
  c.fillStyle=lg(c,0,470,0,H,'#8fd0b800','#8fd0b855');c.fillRect(0,0,W,H);
  arch(c,-60,250,230,470,p.mid);arch(c,640,390,190,330,p.mid);
  c.strokeStyle=p.near;c.lineWidth=5;c.lineCap='round';
  for(let i=0;i<16;i++){const x=R()*W,l=50+R()*150;c.beginPath();c.moveTo(x,50);c.quadraticCurveTo(x+R()*30-15,50+l/2,x+R()*20-10,50+l);c.stroke();for(let j=20;j<l;j+=17)ell(c,x+(j%34?8:-8),50+j,8,4,p.near,j%34?.5:-.5)}
 }else if(w===1){
  c.fillStyle=rg(c,640,760,620,'#ffb04aaa','#ffb04a00');c.fillRect(0,0,W,H);
  for(let i=0;i<5;i++)arch(c,60+i*250,280+(i%2)*40,170,440,p.far);
  for(let i=0;i<5;i++){const x=145+i*250;c.fillStyle=rg(c,x,560,120,'#ffb95a77','#ffb95a00');c.fillRect(x-120,440,240,240)}
  c.fillStyle=lg(c,0,600,0,H,'#ff8a3a','#ffd368');c.beginPath();c.moveTo(0,650);for(let x=0;x<=W;x+=80)c.quadraticCurveTo(x+20,635+R()*20,x+80,650);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  for(let i=0;i<22;i++){const x=i*62+R()*30-20,l=60+R()*170,b=22+R()*24;c.fillStyle=i%2?p.mid:p.near;c.beginPath();c.moveTo(x-b,40);c.quadraticCurveTo(x-4,60+l*.4,x,60+l);c.quadraticCurveTo(x+6,60+l*.4,x+b,40);c.fill()}
  c.strokeStyle=p.near;c.lineWidth=5;for(const x of[250,1015]){for(let y=60;y<330;y+=20){c.beginPath();c.ellipse(x,y,5,11,0,0,TAU);c.stroke()}c.fillStyle=p.near;c.beginPath();c.moveTo(x-40,330);c.lineTo(x+40,330);c.quadraticCurveTo(x+30,372,x,374);c.quadraticCurveTo(x-30,372,x-40,330);c.fill();c.fillStyle=rg(c,x,318,60,'#ffd98a','#ff8a3a00');c.fillRect(x-60,258,120,72)}
 }else if(w===3){
  c.fillStyle=rg(c,640,300,520,'#ffffff88','#ffffff00');c.fillRect(0,0,W,H);
  for(let i=0;i<9;i++){const x=i*160+R()*60-60,h=180+R()*210,b=70+R()*50;poly(c,[[x-b,H],[x-b*.3,H-h*.7],[x,H-h],[x+b*.5,H-h*.6],[x+b,H]],p.far);poly(c,[[x,H-h],[x+b*.5,H-h*.6],[x+b,H],[x+b*.2,H]],p.mid)}
  for(const x of[150,520,890]){arch(c,x,330,210,390,p.mid);c.fillStyle='#ffffff55';c.fillRect(x-6,318,222,5);for(let i=0;i<9;i++)poly(c,[[x+i*23,334],[x+18+i*23,334],[x+9+i*23,350+R()*40]],'#dff8ff')}
  for(let i=0;i<30;i++){const x=i*45+R()*20-10,l=50+R()*130;poly(c,[[x-15,50],[x+15,50],[x+2,60+l]],i%2?p.near:p.mid);poly(c,[[x-15,50],[x-6,50],[x+2,60+l]],'#ffffff44')}
  for(let i=0;i<90;i++)circ(c,R()*W,R()*H,R()*2.4+.5,'#ffffffaa');
 }else if(w===4){
  c.fillStyle=rg(c,350,330,420,'#fff0b0cc','#fff0b000');c.fillRect(0,0,W,H);circ(c,350,330,78,p.moon);
  poly(c,[[560,640],[860,270],[1180,640]],p.far);poly(c,[[860,270],[1180,640],[930,640]],p.mid);poly(c,[[30,640],[200,420],[400,640]],p.far);poly(c,[[200,420],[400,640],[240,640]],p.mid);
  c.fillStyle=p.mid;c.beginPath();c.moveTo(0,610);c.bezierCurveTo(260,540,430,660,700,600);c.bezierCurveTo(930,550,1100,630,W,570);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  for(const[x,h]of[[95,470],[505,430],[1010,500],[1170,440]]){const y=660-h;c.fillStyle=lg(c,x-30,0,x+34,0,p.mid,p.near);c.fillRect(x-28,y,56,h);c.fillStyle=p.near;c.fillRect(x-40,y-14,80,18);c.beginPath();c.moveTo(x-28,y+40);c.quadraticCurveTo(x-34,y+14,x-44,y+4);c.lineTo(x+44,y+4);c.quadraticCurveTo(x+34,y+14,x+28,y+40);c.fill();c.fillStyle='#ffd58a66';for(let i=0;i<5;i++){circ(c,x-10,y+80+i*58,5);c.fillRect(x+2,y+76+i*58,14,4);c.fillRect(x-14,y+94+i*58,30,4)}}
 }else if(w===5){
  c.fillStyle=rg(c,640,560,520,'#fff0c0dd','#fff0c000');c.fillRect(0,0,W,H);circ(c,640,520,70,p.moon);
  for(let i=0;i<50;i++)circ(c,R()*W,R()*260,R()*1.6+.3,'#ffffffaa');
  const spire=(x,y,w,f)=>{c.fillStyle=f;c.fillRect(x,y,w,H-y);poly(c,[[x-9,y],[x+w/2,y-w*1.7],[x+w+9,y]],f);c.fillRect(x-8,y+44,w+16,9);c.fillStyle='#ffe3a899';for(let i=0;i<4;i++){rr(c,x+w/2-7,y+74+i*80,14,30,7);c.fill()}};
  spire(200,330,74,p.far);spire(930,300,84,p.far);spire(380,430,50,p.far);spire(1060,420,60,p.far);
  for(let k=0;k<3;k++){c.fillStyle=['#ffd9c4aa','#f5b6b099','#b87f9f99'][k];for(let i=0;i<13;i++)circ(c,i*110+R()*60-40,600+k*42+R()*20,60+R()*34)}
  spire(60,260,92,p.mid);spire(1130,240,100,p.mid);
  c.strokeStyle=p.near;c.lineWidth=7;c.beginPath();c.moveTo(150,330);c.quadraticCurveTo(640,560,1135,310);c.stroke();c.lineWidth=3;for(let i=1;i<16;i++){const q=i/16,x=150*(1-q)**2+1280*q*(1-q)+1135*q*q,y=330*(1-q)**2+1120*q*(1-q)+310*q*q;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+26);c.stroke()}
 }else{
  for(let i=0;i<190;i++)circ(c,R()*W,R()*560,R()*1.9+.3,R()<.2?'#bff7ff':'#ffffffb0');
  for(let i=0;i<4;i++){c.fillStyle=lg(c,0,90,0,430,'#7ff0d000','#7ff0d03c','#7ff0d000');c.beginPath();const y=110+i*34;c.moveTo(0,y);c.bezierCurveTo(300,y+170,600,y-90,W,y+80);c.lineTo(W,y+260);c.bezierCurveTo(700,y+90,380,y+330,0,y+190);c.fill()}
  c.save();c.translate(640,350);c.strokeStyle='#9fd6ee55';c.lineWidth=5;for(const[r,a,s]of[[250,0,1],[250,.7,.35],[250,-.8,.3],[195,0,1]]){c.beginPath();c.ellipse(0,0,r,r*s,a,0,TAU);c.stroke()}
  for(let i=0;i<48;i++){c.rotate(TAU/48);c.beginPath();c.moveTo(i%4?238:224,0);c.lineTo(250,0);c.stroke()}c.restore();
  c.fillStyle=rg(c,640,350,130,'#f2ffff99','#f2ffff00');c.fillRect(500,210,280,280);
  const tower=(x,y,w,col)=>{poly(c,[[x,y],[x+w,y],[x+w+10,H],[x-10,H]],col);poly(c,[[x-10,y],[x+w/2,y-w*1.3],[x+w+10,y]],col);c.fillStyle='#ffe6a688';for(let i=0;i<3;i++){rr(c,x+w/2-6,y+34+i*74,12,26,6);c.fill()}};
  tower(110,350,70,p.far);tower(1080,320,84,p.far);tower(310,470,54,p.far);tower(900,450,60,p.far);tower(10,430,80,p.mid);tower(1190,440,70,p.mid);
  c.fillStyle=lg(c,0,520,0,H,'#d9fbff00','#d9fbff44');c.fillRect(0,0,W,H);
 }
 // 방 안쪽을 살짝 눌러 앞쪽 물체가 도드라지게
 c.fillStyle='#0008';c.globalAlpha=.42;c.fillRect(0,0,W,H);c.globalAlpha=1;
 for(let i=0;i<3;i++){const x=260+i*330;c.fillStyle=lg(c,0,80,0,620,'#ffffff16','#ffffff00');c.beginPath();c.moveTo(x,60);c.lineTo(x+70,60);c.lineTo(x-90,650);c.lineTo(x-260,650);c.fill()}
}
// ---- 돌 ----
function stone(c,x,y,p,v,cracked){
 const[a,b,d,e]=p,R=rng(v*31+7);c.save();c.translate(x,y);
 rr(c,.5,.5,T-1,T-1,7);c.fillStyle=e;c.fill();
 rr(c,2,2,T-4,T-6,6);c.fillStyle=lg(c,0,0,0,T,a,b,d);c.fill();
 rr(c,7,8,T-14,T-18,4);c.fillStyle=lg(c,0,8,T,T,b,d);c.fill();
 c.strokeStyle=e;c.globalAlpha=.55;c.lineWidth=1.6;rr(c,7,8,T-14,T-18,4);c.stroke();
 c.globalAlpha=.75;c.strokeStyle=a;c.beginPath();c.moveTo(8,T-10);c.lineTo(T-9,T-10);c.lineTo(T-7,12);c.stroke();
 c.globalAlpha=.6;c.strokeStyle=e;c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';c.beginPath(); // 새겨진 무늬
 if(v%3===0){c.moveTo(28,17);c.lineTo(37,27);c.lineTo(28,37);c.lineTo(19,27);c.closePath();c.moveTo(28,24);c.lineTo(28,30)}
 else if(v%3===1){c.arc(28,27,9,.4,TAU-.4);c.moveTo(28,27);c.lineTo(39,27)}
 else{c.moveTo(19,34);c.lineTo(28,18);c.lineTo(37,34);c.moveTo(23,28);c.lineTo(33,28)}
 c.stroke();c.globalAlpha=.25;for(let i=0;i<9;i++)circ(c,6+R()*44,6+R()*42,.7+R()*1.5,i%2?e:a);c.globalAlpha=1;
 if(cracked){c.strokeStyle='#1c0f0c';c.lineWidth=2.6;c.beginPath();c.moveTo(20,2);c.lineTo(27,15);c.lineTo(20,25);c.lineTo(31,34);c.lineTo(27,52);c.moveTo(27,15);c.lineTo(41,20);c.lineTo(53,16);c.moveTo(20,25);c.lineTo(4,33);c.moveTo(31,34);c.lineTo(46,41);c.stroke()}
 c.restore();
}
function wall(c,x,y,p,v,t,l){ // 부서지지 않는 벽: 벽돌 결
 const[a,b,d,e]=p;c.save();c.translate(x,y);c.fillStyle=e;c.fillRect(0,0,T,T);
 const br=(X,Y,w,h,k)=>{rr(c,X,Y,w,h,3);c.fillStyle=lg(c,0,Y,0,Y+h,k?b:d,k?d:e);c.fill();c.fillStyle=a;c.globalAlpha=.22;c.fillRect(X+3,Y+1,w-6,1.8);c.globalAlpha=1};
 const o=v%2;br(1,1,o?34:20,26,v%3);br(o?37:23,1,o?18:32,26,!(v%3));br(1,29,o?20:34,26,v%5>2);br(o?23:37,29,o?32:18,26,v%5<2);
 if(t){c.fillStyle=lg(c,0,0,0,11,a,b);c.fillRect(0,0,T,9);c.fillStyle=e;c.globalAlpha=.6;c.fillRect(0,9,T,3);c.globalAlpha=1}
 c.restore();
}
// ---- 보물 ----
function drawItem(c,k,x,y,t){
 c.save();c.translate(x,y+Math.sin(t*2.6+x)*2.5);
 if(k==='g'||k==='G'){const s=k==='G'?1.4:1,h=k==='G'?['#ffe0ec','#ff5d86','#b41f52']:['#e2fff8','#3fd9c0','#11857e'];c.scale(s,s);
  poly(c,[[-13,-4],[-7,-12],[7,-12],[13,-4],[0,13]],h[1]);poly(c,[[-13,-4],[-7,-12],[-4,-4]],h[0]);poly(c,[[-7,-12],[7,-12],[4,-4],[-4,-4]],h[0]+'cc');poly(c,[[4,-4],[13,-4],[0,13]],h[2]);poly(c,[[7,-12],[13,-4],[4,-4]],h[1]);
  const q=(t*.7+x*.01)%1;if(q<.18){c.globalAlpha=Math.sin(q/.18*Math.PI);star(c,-5,-9,8,'#fff')}
 }else if(k==='F'){c.fillStyle='#ffffff30';circ(c,0,4,14);c.fillStyle=lg(c,0,-6,0,18,'#ffb04a','#e8341f');c.beginPath();c.arc(0,4,12,-.35,Math.PI+.35);c.fill();c.strokeStyle='#eafcff';c.lineWidth=2.4;c.beginPath();c.arc(0,4,14,-1.15,Math.PI+1.15);c.stroke();c.fillStyle='#eafcff';c.fillRect(-5,-15,10,6);c.fillStyle='#8a5530';rr(c,-6,-21,12,8,2);c.fill();flame(c,0,9,.42,t);ell(c,-7,0,2,4.5,'#ffffffcc',.4)
 }else if(k==='H'){c.fillStyle='#c98b3c';rr(c,-13,-19,26,6,2);c.fill();rr(c,-13,13,26,6,2);c.fill();c.fillStyle='#e8fbffcc';c.beginPath();c.moveTo(-10,-13);c.lineTo(10,-13);c.quadraticCurveTo(9,-3,2,0);c.quadraticCurveTo(9,3,10,13);c.lineTo(-10,13);c.quadraticCurveTo(-9,3,-2,0);c.quadraticCurveTo(-9,-3,-10,-13);c.fill();poly(c,[[-7,-6],[7,-6],[0,0]],'#f2a93b');poly(c,[[-9,13],[9,13],[0,4]],'#f2a93b');c.fillStyle='#ffe2a0';c.fillRect(-11,-18,22,2)
 }else if(k==='L'){glow(c,0,0,38,'#fff3c0',.5);c.rotate(Math.sin(t*4)*.14);for(const s of[-1,1]){ell(c,s*16,-7,9,4,'#ffffff',s*-.5);ell(c,s*15,-1,7,3.2,'#d8e9ff',s*-.1)}c.fillStyle=lg(c,-14,0,14,0,'#fff3b8','#f2b53a','#a86a1c');c.beginPath();c.moveTo(-15,11);c.quadraticCurveTo(-9,6,-9,-4);c.quadraticCurveTo(-8,-15,0,-15);c.quadraticCurveTo(8,-15,9,-4);c.quadraticCurveTo(9,6,15,11);c.fill();circ(c,0,14,4,'#8a5118');c.strokeStyle='#f2b53a';c.lineWidth=3;c.beginPath();c.arc(0,-17,4,0,TAU);c.stroke()
 }else if(k==='K'){glow(c,0,0,46,'#ffe08a',.5+.15*Math.sin(t*4));c.rotate(-.5);c.lineCap='round';for(const[o,col,w]of[[1.5,'#8a4e12',8],[0,'#ffcf4d',6]]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(-10,o,8,0,TAU);c.moveTo(-2,o);c.lineTo(20,o);c.moveTo(13,o);c.lineTo(13,o+8);c.moveTo(20,o);c.lineTo(20,o+8);c.stroke()}circ(c,-10,0,3.5,'#f0603f');c.strokeStyle='#fff6c9';c.lineWidth=1.6;c.beginPath();c.arc(-10,0,9,3.4,5);c.moveTo(0,-1.6);c.lineTo(17,-1.6);c.stroke()}
 c.restore();
}
function star(c,x,y,r,f){c.beginPath();for(let i=0;i<8;i++){const q=i%2?r*.28:r,a=i*TAU/8;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fillStyle=f;c.fill()}
const glowCache={};
function glow(c,x,y,r,col,a=1){
 const g=glowCache[col]||(glowCache[col]=layer(128,128,1,k=>{k.fillStyle=rg(k,64,64,64,col,col+'00');k.fillRect(0,0,128,128)}));
 const o=c.globalAlpha;c.globalAlpha=o*a;c.drawImage(g,x-r,y-r,r*2,r*2);c.globalAlpha=o;
}
function flame(c,x,y,s,t){
 c.save();c.translate(x,y);c.scale(s,s);const w=Math.sin(t*17)*3,v=Math.cos(t*23)*3;
 for(const[k,col]of[[1,'#f0452a'],[.72,'#ff9d2e'],[.42,'#fff3b0']]){c.fillStyle=col;c.beginPath();c.moveTo(0,16);c.bezierCurveTo(-17*k,16,-17*k,-2,-7*k+v*k,-10*k);c.quadraticCurveTo(-3*k,-3*k,w*k,-26*k);c.quadraticCurveTo(5*k,-8*k,11*k,-8*k);c.bezierCurveTo(18*k,2,16*k,16,0,16);c.fill()}
 c.restore();
}
function drawDoor(c,x,y,open,t){
 c.save();c.translate(x,y);
 if(open>0)glow(c,0,0,80*open,'#ffe9a8',.8);
 const f=()=>{c.beginPath();c.moveTo(-23,28);c.lineTo(-23,-8);c.arc(0,-5,23,Math.PI,0);c.lineTo(23,28);c.closePath()};
 f();c.fillStyle=lg(c,-24,0,24,0,'#ffe3a0','#c98b3c','#7d4a1e');c.fill();
 const g=()=>{c.beginPath();c.moveTo(-17,28);c.lineTo(-17,-5);c.arc(0,-5,17,Math.PI,0);c.lineTo(17,28);c.closePath()};
 g();c.fillStyle=lg(c,0,-20,0,28,open?'#fffbe6':'#16303a',open?'#ffd27a':'#0a1a20');c.fill();
 c.save();g();c.clip();const w=17*(1-open*.82);
 for(const s of[-1,1]){c.fillStyle=lg(c,s*17,0,s*(17-w),0,'#1f7a78','#2fa39a');c.fillRect(s>0?17-w:-17,-24,w,54);c.strokeStyle='#0f4a4e';c.lineWidth=1.5;c.strokeRect(s>0?20-w:-14,-12,Math.max(0,w-6),17);c.strokeRect(s>0?20-w:-14,9,Math.max(0,w-6),15)}
 c.restore();
 if(open<.4){circ(c,0,4,6.5,'#ffd27a');circ(c,0,2.6,2.2,'#3a2410');c.fillRect(-1.1,3,2.2,5)}
 circ(c,0,-25,4.5,open?'#8dffdc':'#f0603f');c.restore();
}
// ---- 주인공 루미 ---- 원점은 발밑 가운데
function drawHero(c,o){
 const{t=0,run=0,air=0,duck=0,cast=0,dir=1}=o;c.save();c.scale(dir,1);
 ell(c,0,1,15,3,'#0005');
 const bob=run?Math.abs(Math.sin(t*14))*2.4:Math.sin(t*2.6)*.7,sw=run?Math.sin(t*14)*8:0;
 for(const s of[1,-1]){c.save();const f=air?(s>0?5:-6):sw*s;c.translate(f+s*3.5,air?(s>0?-5:-1):-Math.max(0,s*Math.cos(t*14)*run*4));c.fillStyle=s>0?'#7a4526':'#573018';rr(c,-5,-8,12,8,3.4);c.fill();c.fillStyle='#ffd27a';c.fillRect(-4.6,-9.5,8,2.6);c.restore()}
 c.translate(0,-bob);if(duck){c.translate(0,2);c.scale(1.08,.74)}
 // 뒤로 날리는 스카프
 const fl=Math.sin(t*(run?16:4))*3-(run||air?5:0);c.strokeStyle='#ffcf5c';c.lineWidth=5.5;c.lineCap='round';c.beginPath();c.moveTo(-5,-26);c.quadraticCurveTo(-15,-26+fl*.5,-22-(run?4:0),-21+fl);c.stroke();
 // 망토
 c.fillStyle=lg(c,-16,-28,14,-6,'#ff8a63','#ee5138','#a92c30');c.beginPath();c.moveTo(-6,-29);c.quadraticCurveTo(-13,-18,-15+fl*.3,-6);c.quadraticCurveTo(-6,-3,0,-6);c.quadraticCurveTo(7,-3,12,-6);c.quadraticCurveTo(11,-20,6,-29);c.fill();
 c.fillStyle='#fff1d2';c.beginPath();c.moveTo(0,-26);c.lineTo(4,-26);c.lineTo(9,-6);c.lineTo(1,-7);c.fill();
 c.strokeStyle='#ffcf5c';c.lineWidth=2;c.beginPath();c.moveTo(-14.5+fl*.3,-7.4);c.quadraticCurveTo(-6,-4.4,0,-7.4);c.stroke();
 c.strokeStyle='#ffcf5c';c.lineWidth=5;c.beginPath();c.moveTo(-6,-27);c.quadraticCurveTo(1,-23.5,8,-27);c.stroke();
 // 얼굴과 머리카락
 ell(c,-3,-36,12.5,11.5,'#f7ecd6');circ(c,2,-35.5,10,'#ffd9b8');c.fillStyle='#f7ecd6';c.beginPath();c.moveTo(-9,-43);c.quadraticCurveTo(4,-40,12,-41);c.quadraticCurveTo(8,-46,0,-46);c.fill();c.beginPath();c.moveTo(-11,-40);c.quadraticCurveTo(-13,-26,-6,-25);c.quadraticCurveTo(-7,-32,-4,-40);c.fill();
 const bl=(t%3.4)<.13;c.fillStyle='#24323c';if(bl){c.fillRect(2,-36,4,1.4);c.fillRect(8,-36,3,1.4)}else{ell(c,4,-35.6,1.9,3.1);ell(c,9.4,-35.6,1.6,2.9);circ(c,4.6,-36.8,.8,'#fff');circ(c,9.9,-36.8,.7,'#fff')}
 ell(c,1.6,-31.4,2.4,1.4,'#ff9d8488');
 // 모자
 c.fillStyle=lg(c,-10,-62,10,-42,'#3fc2b2','#1d8285','#125560');c.beginPath();c.moveTo(-10,-43);c.quadraticCurveTo(-7,-57,-9,-62);c.quadraticCurveTo(-13,-66,-19,-60+fl*.4);c.quadraticCurveTo(-13,-72,-1,-65);c.quadraticCurveTo(9,-57,10,-43);c.fill();
 ell(c,0,-42.5,18.5,4.6,'#125560',-.04);ell(c,0,-43.6,18.5,4,'#2ba59c',-.04);c.fillStyle='#ffcf5c';c.beginPath();c.moveTo(-10,-45);c.quadraticCurveTo(0,-42,10,-45.5);c.lineTo(9.3,-49);c.quadraticCurveTo(0,-46,-9.4,-49);c.fill();star(c,1,-47,5,'#fff6d8');
 // 팔과 지팡이
 const a=cast>0?-.1:air?-.9:.55+sw*.02;c.save();c.translate(4,-23);c.rotate(a);c.strokeStyle='#ee5138';c.lineWidth=6.5;c.beginPath();c.moveTo(0,0);c.lineTo(10,0);c.stroke();circ(c,13,0,3.4,'#ffd9b8');c.rotate(cast>0?0:-1.25);c.strokeStyle='#8a5530';c.lineWidth=3;c.beginPath();c.moveTo(cast>0?8:4,0);c.lineTo(27,0);c.stroke();
 glow(c,29,0,cast>0?34:15,'#ffe9a0',.9);star(c,29,0,cast>0?10:6.5,'#fffbe0');c.restore();
 c.restore();
}
// ---- 적 ---- 원점은 가운데
const eye=(c,x,y,r,l=1)=>{circ(c,x,y,r,'#fffbe8');circ(c,x+l*r*.35,y+.4,r*.55,'#1b1220')};
const FOE={
 w(c,e,t){const h=Math.abs(Math.sin(t*(e.fast?16:9)))*3;c.scale(e.dir,1);ell(c,0,20,15,3,'#0005');for(const s of[1,-1]){c.fillStyle='#2f5a1c';rr(c,s*6-5+Math.sin(t*(e.fast?16:9))*s*5,13,11,7,3);c.fill()}c.translate(0,-h);
  c.fillStyle='#5a9a2c';for(const s of[-1,1]){c.beginPath();c.moveTo(s*12,-8);c.lineTo(s*27,-17);c.lineTo(s*15,1);c.fill()}
  c.fillStyle=lg(c,-14,-20,12,18,'#c4ec62','#74b838','#3a7422');c.beginPath();c.moveTo(-16,2);c.bezierCurveTo(-18,-26,18,-26,16,2);c.bezierCurveTo(16,20,-16,20,-16,2);c.fill();ell(c,3,9,9,6,'#e2f5a3');poly(c,[[-4,-18],[2,-29],[7,-18]],'#fff1d2');eye(c,0,-5,5.4);eye(c,10,-5,4.4);c.strokeStyle='#24421a';c.lineWidth=2.4;c.beginPath();c.moveTo(-3,-13);c.lineTo(4,-10);c.moveTo(14,-12);c.lineTo(8,-10);c.stroke();c.fillStyle='#24421a';c.beginPath();c.moveTo(-1,4);c.quadraticCurveTo(6,10,13,3);c.fill();poly(c,[[2,5],[5,5],[3.5,9]],'#fff')},
 m(c,e,t){c.scale(e.dir,1);c.rotate(Math.sin(t*9)*.12);glow(c,0,0,34,'#ff7b4a',.5);c.fillStyle=lg(c,0,-18,0,18,'#ffb27a','#d8433c','#7d1d35');c.beginPath();c.moveTo(-15,0);c.bezierCurveTo(-15,-22,15,-22,15,0);c.bezierCurveTo(14,9,9,11,8,17);c.lineTo(-8,17);c.bezierCurveTo(-9,11,-14,9,-15,0);c.fill();for(const s of[-1,1])poly(c,[[s*8,-13],[s*18,-24],[s*14,-7]],'#ffe3b0');ell(c,-3,-1,4.6,5.6,'#2a0713');ell(c,8,-1,4.2,5.4,'#2a0713');circ(c,-2,-1,2,'#ffe56b');circ(c,9,-1,2,'#ffe56b');c.fillStyle='#fff';for(let i=0;i<4;i++)c.fillRect(-6+i*4,10,3,6)},
 s(c,e,t){glow(c,0,0,44,'#7fe9ff',.8);c.rotate(t*7*(e.h||1));c.fillStyle='#46c8f2';c.beginPath();for(let i=0;i<16;i++){const r=i%2?10:17+Math.sin(t*20+i)*2,a=i*TAU/16;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.fill();circ(c,0,0,9.5,'#d9fbff');circ(c,-3,-2,2.2,'#14506e');circ(c,4,-2,2.2,'#14506e')},
 o(c,e,t){c.scale(e.dir,1);c.globalAlpha*=.92;glow(c,0,0,46,'#cfd8ff',.4);c.fillStyle=lg(c,0,-22,0,24,'#ffffff','#c3cff7','#7f8fd8');c.beginPath();c.moveTo(16,2);c.bezierCurveTo(18,-28,-14,-28,-16,-2);c.quadraticCurveTo(-17,14,-27,18+Math.sin(t*8)*3);for(let i=0;i<4;i++)c.quadraticCurveTo(-18+i*9,24-(i%2)*3,-14+i*10,13+Math.sin(t*8+i)*3);c.closePath();c.fill();ell(c,2,-6,3.4,5,'#2a2f66');ell(c,11,-6,3,4.6,'#2a2f66');ell(c,7,5,4,3+Math.sin(t*6)*1.6,'#2a2f66');ell(c,-1,2,3,1.6,'#ff9fb2aa')},
 x(c,e,t){c.scale(e.dir,1);const hot=e.cd<.6;c.fillStyle='#4b525e';rr(c,-22,18,44,10,2);c.fill();c.fillStyle='#8b94a3';c.fillRect(-22,18,44,3);poly(c,[[-10,-6],[-27,-24],[-24,4],[-16,14]],'#5d6675');c.fillStyle=lg(c,-16,-20,16,20,'#c4ccd6','#838d9c','#4b525e');c.beginPath();c.moveTo(-15,19);c.quadraticCurveTo(-18,-8,-6,-12);c.lineTo(-6,-25);c.lineTo(1,-17);c.quadraticCurveTo(13,-20,17,-8);c.lineTo(23,-3);c.lineTo(20,5);c.lineTo(9,5);c.quadraticCurveTo(10,12,14,19);c.fill();if(hot)glow(c,20,0,26,'#ff9d2e',1-e.cd/.6);circ(c,9,-8,3.4,hot?'#ffdf5a':'#ff6a4a');c.strokeStyle='#3b414c';c.lineWidth=2;c.beginPath();c.moveTo(20,1);c.lineTo(10,1);c.moveTo(-4,6);c.lineTo(-2,18);c.moveTo(4,8);c.lineTo(5,18);c.stroke()},
 M(c,e,t){glow(c,0,0,50,'#c77bff',.35+(e.cd<1?.5*(1-e.cd):0));ell(c,0,0,23,28,'#7d4a1e');ell(c,-1,-1,22,27,'#e8b04e');ell(c,0,0,17,22,'#2a1048');c.save();c.beginPath();c.ellipse(0,0,17,22,0,0,TAU);c.clip();for(let i=0;i<4;i++){c.strokeStyle=['#f08cff','#a44fe0','#6f33b8','#ff9fd8'][i];c.lineWidth=3;c.beginPath();c.arc(0,0,4+i*5,t*2+i,t*2+i+3.4);c.stroke()}c.restore();for(const[x,y]of[[0,-28],[0,28],[-23,0],[23,0]])circ(c,x,y,3.6,'#f0603f')},
 d(c,e,t){c.scale(e.dir,1);ell(c,0,25,22,3,'#0005');const s=Math.sin(t*8)*(e.st?0:4);c.strokeStyle='#8f2140';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(-10,12);c.quadraticCurveTo(-24,18,-29,6+Math.sin(t*4)*4);c.stroke();poly(c,[[-6,-6],[-26,-26+Math.sin(t*5)*4],[-24,-8],[-14,6]],'#ff9a5a');for(const k of[1,-1]){c.fillStyle=k>0?'#8f2140':'#6b1733';rr(c,k*7-5+s*k,15,12,10,4);c.fill()}
  c.fillStyle=lg(c,-14,-18,12,22,'#ff7d8a','#d63a55','#8f2140');c.beginPath();c.moveTo(-15,8);c.bezierCurveTo(-18,-10,-4,-8,-3,-18);c.bezierCurveTo(-2,-30,14,-30,19,-19);c.lineTo(27,-15);c.quadraticCurveTo(29,-7,20,-6);c.lineTo(11,-5);c.bezierCurveTo(16,4,14,20,2,20);c.bezierCurveTo(-8,21,-14,18,-15,8);c.fill();c.fillStyle='#ffe0a8';c.beginPath();c.moveTo(8,-3);c.bezierCurveTo(14,6,11,18,2,19);c.quadraticCurveTo(-2,8,8,-3);c.fill();poly(c,[[0,-25],[-10,-34],[5,-28]],'#ffe0a8');poly(c,[[6,-27],[0,-38],[11,-27]],'#ffe0a8');eye(c,10,-18,4.4);circ(c,24,-14,1.3,'#4d0d22');if(e.st===1)glow(c,26,-9,28,'#ffb04a',.9)},
 j(c,e,t){c.scale(e.dir,1);const up=!e.gr,q=up?1.12:e.cd<.3?.82:1;c.translate(0,20);ell(c,0,0,17,3,'#0005');c.scale(2-q,q);c.fillStyle='#15695e';for(const s of[-1,1]){if(up){c.save();c.translate(s*11,-4);c.rotate(s*-.5+.3);rr(c,-4,0,8,17,4);c.fill();c.restore()}else{ell(c,s*14,-6,7,8,'#15695e');rr(c,s*13-8,-5,16,5,2);c.fill()}}
  c.fillStyle=lg(c,0,-34,0,0,'#9ff5d6','#38bfa0','#15695e');c.beginPath();c.moveTo(-17,-10);c.bezierCurveTo(-18,-32,18,-32,17,-10);c.bezierCurveTo(16,2,-16,2,-17,-10);c.fill();ell(c,3,-7,11,6,'#e9ffe9');circ(c,-5,-28,7,'#38bfa0');circ(c,10,-28,7,'#38bfa0');eye(c,-5,-29,5.2);eye(c,10,-29,5.2);c.strokeStyle='#0c3f3a';c.lineWidth=2.2;c.beginPath();c.moveTo(-7,-15);c.quadraticCurveTo(4,-9,15,-16);c.stroke();ell(c,-10,-17,2.6,1.6,'#ff8f9f')},
 k(c,e,t){c.scale(e.dir,1);ell(c,0,25,17,3,'#0005');const s=Math.sin(t*8)*4,sw=e.hit?-1.2+Math.sin(e.hit*18)*.9:-.5;for(const k of[1,-1]){c.fillStyle=k>0?'#5b6580':'#3b4259';rr(c,k*5-5+s*k,12,11,13,3);c.fill()}
  c.fillStyle='#8d2036';c.beginPath();c.moveTo(-6,-10);c.quadraticCurveTo(-20,2,-19+s*.4,19);c.lineTo(-4,16);c.fill();c.fillStyle=lg(c,-12,-10,13,16,'#e6ecf7','#8b96b2','#454e69');rr(c,-12,-9,25,24,7);c.fill();c.fillStyle='#e0b04a';c.fillRect(-12,8,25,3.5);
  c.fillStyle=lg(c,-11,-28,12,-6,'#f3f7ff','#98a3bf','#4d5673');c.beginPath();c.moveTo(-11,-7);c.lineTo(-11,-17);c.bezierCurveTo(-10,-31,13,-31,14,-16);c.lineTo(14,-7);c.closePath();c.fill();c.fillStyle='#1b1a2c';c.fillRect(0,-18,14,5);circ(c,6,-15.5,1.9,e.hp>1?'#ffdf5a':'#ff5a3a');circ(c,11,-15.5,1.6,e.hp>1?'#ffdf5a':'#ff5a3a');c.fillStyle='#f0603f';c.beginPath();c.moveTo(1,-27);c.quadraticCurveTo(-5,-39,-18,-31+s*.4);c.quadraticCurveTo(-9,-30,-4,-24);c.fill();
  if(e.hp<2){c.strokeStyle='#1b1a2c';c.lineWidth=2;c.beginPath();c.moveTo(-5,-8);c.lineTo(0,0);c.lineTo(-4,6);c.stroke()}c.save();c.translate(8,3);c.rotate(sw);c.strokeStyle='#7a4a2a';c.lineWidth=4;c.beginPath();c.moveTo(0,0);c.lineTo(20,0);c.stroke();c.fillStyle=lg(c,16,-9,28,9,'#dfe6f2','#6c7690');rr(c,16,-10,12,20,3);c.fill();circ(c,2,0,4,'#98a3bf');c.restore()},
 e(c,e,t){const o=Math.sin(t*1.7)>.96?.15:1;glow(c,0,0,48,'#ff7fae',.55);for(const s of[-1,1]){c.fillStyle='#5b1f4a';c.beginPath();c.moveTo(s*12,-3);const f=Math.sin(t*10)*7;c.quadraticCurveTo(s*22,-20+f,s*33,-12+f);c.quadraticCurveTo(s*27,-4+f*.5,s*28,4+f*.5);c.quadraticCurveTo(s*20,2,s*13,8);c.fill()}circ(c,0,0,17,'#5b1f4a');c.save();c.beginPath();c.ellipse(0,0,14,13*o,0,0,TAU);c.clip();circ(c,0,0,15,'#fff4ea');const x=e.lx||0,y=e.ly||0;circ(c,x,y,8,'#f0476e');circ(c,x,y,4,'#1d0716');circ(c,x-3,y-3,2,'#fff');c.restore()}
};
function drawAngel(c,x,y,t,g=.75){
 c.save();c.translate(x,y);glow(c,0,0,50,'#fff3c0',g);const f=Math.sin(t*9)*.28;
 for(const s of[-1,1]){c.save();c.scale(s,1);c.translate(3,-1);c.rotate(-.25+f);for(const[l,a,w]of[[22,-.5,5],[20,-.1,5],[15,.35,4]]){c.save();c.rotate(a);ell(c,l/2,0,l/2,w,'#ffffff');ell(c,l/2,1.6,l/2-2,w-2.4,'#d8e9ff');c.restore()}c.restore()}
 c.fillStyle=lg(c,0,-4,0,15,'#ffffff','#cfe3fb');c.beginPath();c.moveTo(-3,-4);c.quadraticCurveTo(-9,7,-8,14);c.quadraticCurveTo(0,17,8,14);c.quadraticCurveTo(9,7,3,-4);c.fill();c.fillStyle='#ffcf4d';c.fillRect(-5,2,10,2);
 circ(c,0,-9,6.6,'#ffe0c6');c.fillStyle='#f2b53a';c.beginPath();c.arc(0,-10.4,6.9,Math.PI*.95,Math.PI*2.05);c.quadraticCurveTo(0,-13,-6.8,-9.4);c.fill();circ(c,-2.4,-8.6,1,'#333');circ(c,2.4,-8.6,1,'#333');c.strokeStyle='#ffe27a';c.lineWidth=2.2;c.beginPath();c.ellipse(0,-20+Math.sin(t*3),7,2.5,0,0,TAU);c.stroke();c.restore();
}
