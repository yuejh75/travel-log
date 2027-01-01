const $=s=>document.querySelector(s),cv=$('#cv'),cx=cv.getContext('2d');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('seal.'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('seal.'+k,JSON.stringify(v))}catch(e){}}};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const DX=[1,0,-1,0],DY=[0,1,0,-1],GRAV=1500;
let TIME=9000;
// 난이도: 방 번호가 오를수록 빨라지고 시간은 줄어듭니다. 앞 12개 방은 가파르게, 그 뒤는 완만하게.
const ramp=(a,b,c)=>a+(b-a)*Math.min(lv,11)/11+(c-b)*Math.max(0,lv-11)/28;
const ANGELS=5,FIRE_AT=10000,LIFE_AT=40000,BIG_AT=100000;
const HIDE={1:'g',2:'F',3:'L',4:'H',5:'G'},PTS={g:200,G:1000,F:100,H:100,L:100,K:500};
const inp={left:0,right:0,down:0,jump:0,magic:0,fire:0},hit={};
let state='title',lv=0,score=0,lives=3,fires=2,angels=0,best=store.get('best',0),open=store.get('open',1);
let grid,items,foes,shots,parts,texts,pl,door,hasKey,doorOpen,time,clock=0,stT=0,shake=0,angel,scale=1,bg=null,blocks=[],tally=0,trail=null,toast=null;
muted=store.get('mute',false);

// ---- 방 준비 ----
const cell=(x,y)=>x<0||y<0||x>=COLS||y>=ROWS?3:grid[y][x];
const mid=(x,y)=>[x*T+T/2,y*T+T/2];
function load(i){
 lv=i;TIME=Math.round(ramp(9000,8400,6200)/100)*100;grid=[];items=[];foes=[];shots=[];parts=[];texts=[];angel=null;toast=null;hasKey=false;doorOpen=0;time=TIME;trail=null;
 LEVELS[i].m.forEach((r,y)=>{grid.push([]);[...r].forEach((k,x)=>{
  let g=0;const[px,py]=mid(x,y);
  if(k==='#')g=3;else if(k==='B')g=1;else if(HIDE[k]){g=1;items.push({k:HIDE[k],x,y})}
  else if('gGFHLK'.includes(k))items.push({k,x,y});
  else if(k==='P')pl={x:px,y:py,w:30,h:46,vx:0,vy:0,dir:x>12?-1:1,gr:false,cast:0,duck:0,coy:0,buf:0,run:0,t:0};
  else if(k==='D')door={x,y};
  else if('wdjk'.includes(k))foes.push({k,hp:k==='k'?2:1,x:px,y:py,w:k==='d'?38:30,h:k==='d'||k==='k'?50:40,vx:0,vy:0,dir:x>9?-1:1,cd:k==='j'?1+x%3*.3:0,flip:0,fall:0});
  else if(k==='s'||k==='S')foes.push(crawler('s',x,y,k==='s'?0:2,k==='s'?1:-1,ramp(2.3,2.9,3.8)));
  else if(k==='o')foes.push({k,x:px,y:py,w:32,h:36,dir:x>9?-1:1,cd:0});
  else if(k==='e')foes.push({k,x:px,y:py,w:30,h:30,dir:-1,cd:2,thru:1});
  else if(k==='<'||k==='>')foes.push({k:'x',x:px,y:py,w:36,h:44,dir:k==='>'?1:-1,cd:2.2,fix:1});
  else if(k==='M')foes.push({k,x:px,y:py,w:20,h:20,dir:x>9?-1:1,cd:3,fix:1});
  grid[y].push(g)})});
 for(const f of foes)if('wdjk'.includes(f.k))f.y=(Math.floor(f.y/T)+1)*T-f.h/2;
 pl.y=(Math.floor(pl.y/T)+1)*T-pl.h/2;bake();
}
function crawler(k,x,y,d,h,sp){return{k,cx:x,cy:y,d,h,p:0,sp,x:x*T+T/2,y:y*T+T/2,ox:0,oy:0,w:26,h2:26,go:false,cr:1}}
function steer(e){ // 벽을 짚고 도는 움직임
 const at=(d,q=0,r=0)=>cell(e.cx+DX[d]+q,e.cy+DY[d]+r)>0,hd=(e.d+e.h+4)%4,away=(e.d-e.h+4)%4,back=(e.d+2)%4;
 let n=-1;
 if(!at(hd)){if(e.go&&cell(e.cx+DX[hd]-DX[e.d],e.cy+DY[hd]-DY[e.d])>0)n=hd;
  else if(e.k==='s'){if(!at(1))n=1;else n=e.h===1?0:2}
  else n=e.d}
 else n=e.d;
 if(at(n))n=!at(away)?away:!at(back)?back:-1;
 e.go=n>=0;if(n>=0)e.d=n;
}
function crawl(e,dt){
 if(!e.go){steer(e);if(!e.go)return}
 e.p+=e.sp*dt;
 if(e.p>=1){e.cx+=DX[e.d];e.cy+=DY[e.d];e.p-=1;steer(e);if(!e.go)e.p=0}
 const hd=(e.d+e.h+4)%4,k=1-Math.exp(-dt*14);e.ox+=(DX[hd]*12-e.ox)*k;e.oy+=(DY[hd]*12-e.oy)*k;
 e.x=(e.cx+.5+(e.go?DX[e.d]*e.p:0))*T+e.ox;e.y=(e.cy+.5+(e.go?DY[e.d]*e.p:0))*T+e.oy;
}
// ---- 충돌 ----
function solidBox(x,y,w,h){const x0=Math.floor((x-w/2)/T),x1=Math.floor((x+w/2-.01)/T),y0=Math.floor((y-h/2)/T),y1=Math.floor((y+h/2-.01)/T);for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)if(cell(i,j)>0)return true;return false}
function body(e,dt){
 e.wall=0;let nx=e.x+e.vx*dt;
 if(solidBox(nx,e.y,e.w,e.h)){const s=Math.sign(e.vx);nx=s>0?Math.floor((nx+e.w/2)/T)*T-e.w/2-.01:Math.ceil((nx-e.w/2)/T)*T+e.w/2+.01;if(solidBox(nx,e.y,e.w,e.h))nx=e.x;e.wall=s}
 e.x=nx;e.vy=Math.min(e.vy+GRAV*dt,820);let ny=e.y+e.vy*dt;e.gr=false;e.bump=false;
 if(solidBox(e.x,ny,e.w,e.h)){
  if(e.vy>0){ny=Math.floor((ny+e.h/2)/T)*T-e.h/2-.01;e.gr=true}else{ny=Math.ceil((ny-e.h/2)/T)*T+e.h/2+.01;e.bump=true}
  if(solidBox(e.x,ny,e.w,e.h))ny=e.y;e.vy=0}
 e.y=ny;
}
const near=(a,b,k=.8)=>Math.abs(a.x-b.x)<(a.w+b.w)/2*k&&Math.abs(a.y-b.y)<(a.h+(b.h2||b.h))/2*k;
// ---- 마법 ----
function target(){const x=Math.floor(pl.x/T)+pl.dir,y=Math.floor(pl.y/T)+(pl.duck?1:0);return[x,y]}
function occupied(x,y){
 if(door.x===x&&door.y===y)return true;
 return foes.some(e=>e.thru?false:e.cr?(e.cx===x&&e.cy===y)||(e.go&&e.cx+DX[e.d]===x&&e.cy+DY[e.d]===y):e.fix?Math.floor(e.x/T)===x&&Math.floor(e.y/T)===y:
  e.x+e.w/2>x*T+1&&e.x-e.w/2<x*T+T-1&&e.y+e.h/2>y*T+1&&e.y-e.h/2<y*T+T-1)||shots.some(e=>e.cr&&((e.cx===x&&e.cy===y)||(e.go&&e.cx+DX[e.d]===x&&e.cy+DY[e.d]===y)));
}
function magic(){
 const[x,y]=target(),g=cell(x,y),[px,py]=mid(x,y);pl.cast=.2;
 if(g===3||(g===0&&occupied(x,y))){sfx.fizz();burst(Math.max(4,Math.min(COLS*T-4,px)),Math.min(ROWS*T-4,py),6,'#bcd',60);return}
 if(g===0){grid[y][x]=1;const s=pl.dir>0?x*T-pl.w/2-.01:(x+1)*T+pl.w/2+.01;
  if(pl.y+pl.h/2>y*T+.1&&pl.y-pl.h/2<y*T+T-.1&&(pl.dir>0?pl.x>s:pl.x<s))pl.x=s;
  blocks.push({x,y,t:0});sfx.make();burst(px,py,14,'#ffe9a0',130)}
 else breakBlock(x,y,false);
}
function breakBlock(x,y,hard){grid[y][x]=0;const[px,py]=mid(x,y),p=PAL[worldOf(lv)].b;hard?sfx.crack():sfx.erase();
 for(let i=0;i<14;i++)parts.push({x:px+Math.random()*40-20,y:py+Math.random()*40-20,vx:(Math.random()-.5)*(hard?300:120),vy:-Math.random()*(hard?260:120),g:hard?900:200,r:3+Math.random()*5,l:.6,m:.6,c:p[i%3],sq:1})}
function burst(x,y,n,c,v){for(let i=0;i<n;i++){const a=Math.random()*TAU,s=v*(.3+Math.random());parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,g:0,r:2+Math.random()*3,l:.5,m:.5,c})}}
function fire(){
 if(fires<=0||shots.some(s=>s.cr)){sfx.fizz();return}
 fires--;pl.cast=.2;sfx.fire();const x=Math.max(0,Math.min(COLS-1,Math.floor(pl.x/T))),y=Math.floor(pl.y/T),s=crawler('f',x,y,pl.dir>0?0:2,pl.dir,8.5);
 s.life=2.6;shots.push(s);
}
function say(x,y,s){texts.push({x,y,s,l:1})}
function award(n){ // 점수를 더하고, 넘어선 눈금마다 보너스
 const was=score;score+=n;const over=u=>Math.floor(score/u)-Math.floor(was/u),f=over(FIRE_AT),l=over(LIFE_AT),b=over(BIG_AT);
 if(f||l||b){if(f)fires=Math.min(9,fires+f);lives+=l+b;if(b)fires=9;const at=b?BIG_AT:l?LIFE_AT:FIRE_AT;
  toast={t:0,s:`${(Math.floor(score/at)*at).toLocaleString()}점 돌파! `+(b?`목숨 +${l+b}, 불꽃 가득`:l?`목숨 +${l}, 불꽃 +${f}`:`불꽃 +${f}`)};b||l?sfx.life():sfx.item()}
 if(score>best){best=Math.floor(score);store.set('best',best)}
}
function gain(n,x,y){award(n);if(x!=null)say(x,y,n)}
function kill(e){foes.splice(foes.indexOf(e),1);burst(e.x,e.y,22,'#ffb35a',220);sfx.kill();gain(500,e.x,e.y-10);const x=Math.floor(e.x/T),y=Math.floor(e.y/T);if(cell(x,y)===0&&!(door.x===x&&door.y===y)&&!items.some(i=>i.x===x&&i.y===y))items.push({k:'g',x,y})}
function die(){if(state!=='play')return;set('dead');lives--;sfx.die();shake=calm?0:.3;burst(pl.x,pl.y,30,'#ff8a63',240)}
// ---- 진행 ----
function set(s){state=s;stT=0;musicOn=s==='play'||s==='intro'||s==='title';$('#bp').style.visibility=s==='title'?'hidden':'';document.body.classList.toggle('playing',!['title','over','end','pause'].includes(s));$('#title').classList.toggle('on',s==='title');$('#msg').classList.toggle('on',['over','end','pause'].includes(s))}
function begin(i,fresh){if(fresh){score=0;lives=3;fires=2;angels=0}musicW=worldOf(i);load(i);for(const k in hit)hit[k]=0;set('intro')}
function box(s,h,p,ok,fn){set(s);$('#msg h2').textContent=h;$('#msg p').textContent=p;$('#ok').textContent=ok;$('#ok').onclick=()=>{audioInit();fn();$('#ok').blur()};$('#ok').focus({preventScroll:true})}
let tw=-1;
function title(w){tw=w??(tw<0?worldOf(Math.min(open,LEVELS.length)-1):tw);const a=START[tw],b=START[tw+1]??LEVELS.length;
 $('#rooms').innerHTML=LEVELS.slice(a,b).map((l,j)=>{const i=a+j;return`<button data-i="${i}" ${i<open?'':'disabled'} aria-label="${i+1}번 방 ${l.n}">${i+1}</button>`}).join('');
 $('#wname').textContent=WORLDS[tw];$('#wp').disabled=tw===0;$('#wn').disabled=tw===WORLDS.length-1;load(a);musicW=tw;set('title')}
function pause(){if(state==='play'||state==='intro'){box('pause','잠시 멈춤',`${lv+1}번 방 · ${LEVELS[lv].n}`,'계속하기',()=>set('play'))}else if(state==='pause')set('play')}

function update(dt){
 clock+=dt;stT+=dt;shake=Math.max(0,shake-dt);
 parts=parts.filter(p=>{p.l-=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;return p.l>0});
 texts=texts.filter(p=>{p.l-=dt;p.y-=30*dt;return p.l>0});blocks=blocks.filter(b=>(b.t+=dt)<.18);
 if(toast&&(toast.t+=dt)>2.6)toast=null;
 if(trail){trail.t+=dt*1.5;if(trail.t>=1)trail=null}
 if(hasKey&&!trail)doorOpen=Math.min(1,doorOpen+dt*3);
 if(state==='intro'&&stT>1.5)set('play');
 if(state==='dead'&&stT>1.7){if(lives<=0)box('over','마력이 다했습니다',`점수 ${score.toLocaleString()} · 최고 ${best.toLocaleString()}`,'이 방부터 다시',()=>begin(lv,true));else begin(lv)}
 if(state==='clear'){
  if(stT>.7&&time>0){const d=Math.min(time,dt*6000);time-=d;tally+=d;award(d);if((clock*20|0)!==((clock-dt)*20|0))sfx.tick()}
  else if(stT>.7&&time<=0&&stT>1.4&&!pl.done){pl.done=stT}
  if(pl.done&&stT>pl.done+.6){score=Math.round(score);
   if(lv+1<LEVELS.length){open=Math.max(open,lv+2);store.set('open',open);begin(lv+1)}
   else box('end','봉인이 풀렸습니다',`루미가 마흔 개의 방을 모두 지났어요.\n점수 ${score.toLocaleString()} · 최고 ${best.toLocaleString()}`,'처음부터 다시',()=>begin(0,true))}
 }
 if(state==='play')play(dt);
 for(const k in hit)hit[k]=0;
}
function play(dt){
 const was=time;time-=dt*50;if(time<1500&&(time/250|0)!==(was/250|0))sfx.warn();
 if(time<=0){time=0;return die()}
 // 주인공
 const p=pl;p.t+=dt;p.cast=Math.max(0,p.cast-dt);p.coy=p.gr?.08:p.coy-dt;p.buf=hit.jump?.12:p.buf-dt;
 const mv=(inp.right?1:0)-(inp.left?1:0);if(mv&&p.cast<=0)p.dir=mv;
 p.duck=inp.down&&p.gr?1:0;
 const want=p.duck||(p.cast>0&&p.gr)?0:mv*205;p.vx+=(want-p.vx)*Math.min(1,dt*(p.gr?22:14));if(Math.abs(p.vx)<3)p.vx=0;p.run=p.gr&&Math.abs(p.vx)>20?1:0;
 if(p.buf>0&&p.coy>0&&!p.duck){p.vy=-490;p.buf=p.coy=0;sfx.jump();for(let i=0;i<5;i++)parts.push({x:p.x+Math.random()*20-10,y:p.y+22,vx:(Math.random()-.5)*90,vy:-20,g:0,r:3,l:.3,m:.3,c:'#ffffff'})}
 if(p.vy<-180&&!inp.jump)p.vy=-180;
 body(p,dt);
 if(p.bump){const y=Math.floor((p.y-p.h/2-4)/T);let x=Math.floor(p.x/T);
  if(cell(x,y)===0){const l=x*T+p.w/2+.02,r=(x+1)*T-p.w/2-.02;const n=Math.max(l,Math.min(r,p.x));if((n-p.x)*mv>=0){p.x=n;p.vy=-250}} // 모서리는 비켜 간다
  else if(cell(x,y)===1){grid[y][x]=2;sfx.bump();shake=calm?0:.06}else if(cell(x,y)===2)breakBlock(x,y,true);else sfx.bump()}
 if(hit.magic&&p.cast<=.06)magic();if(hit.fire&&p.cast<=.06)fire();
 // 보물
 for(const it of[...items]){if(cell(it.x,it.y)>0)continue;const[x,y]=mid(it.x,it.y);if(Math.abs(x-p.x)<32&&Math.abs(y-p.y)<36){items.splice(items.indexOf(it),1);gain(PTS[it.k],x,y-10);burst(x,y,12,'#fff3b0',150);
  if(it.k==='K'){hasKey=true;sfx.key();const[a,b]=mid(door.x,door.y);trail={x,y,a,b,t:0}}
  else if(it.k==='F'){fires=Math.min(9,fires+1);sfx.item()}else if(it.k==='H'){time=Math.min(TIME,time+2500);sfx.item()}
  else if(it.k==='L'){sfx.bell();const[a,b]=mid(door.x,door.y);angel={x:a,y:b,t:Math.random()*9,w:24,h:24}}else sfx.gem()}}
 if(angel){const f=angel;f.t+=dt;const gx=COLS*T/2+Math.sin(f.t*.6)*COLS*T*.42,gy=ROWS*T*.5+Math.sin(f.t*.95+1)*ROWS*T*.38;f.x+=(gx-f.x)*dt*.9;f.y+=(gy-f.y)*dt*.9;if(near(p,f,1)){angel=null;angels++;sfx.item();gain(1000,p.x,p.y-30);if(angels>=ANGELS){angels=0;lives++;toast={t:0,s:'천사 다섯을 모았어요! 목숨 +1'};sfx.life()}else toast={t:0,s:`천사 ${angels} / ${ANGELS}`}}}
 // 적
 for(const e of[...foes]){
  if(e.k==='s')crawl(e,dt);
  else if(e.k==='o'){const sp=ramp(95,135,180)*dt;if(e.cd>0){e.cd-=dt;if(e.cd<=0){const x=Math.floor((e.x+e.dir*40)/T),y=Math.floor(e.y/T),g=cell(x,y);if(g===1||g===2)breakBlock(x,y,true);e.dir*=-1}}
   else if(cell(Math.floor((e.x+e.dir*(e.w/2+3))/T),Math.floor(e.y/T))>0)e.cd=.45;else e.x+=e.dir*sp}
  else if(e.k==='x'){e.cd-=dt;if(e.cd<=0){e.cd=ramp(2.8,2.5,1.7);sfx.flame();shots.push({k:'e',x:e.x+e.dir*24,y:e.y-3,w:18,h:16,vx:e.dir*ramp(230,250,310)})}}
  else if(e.k==='M'){const X=Math.floor(e.x/T),Y=Math.floor(e.y/T),sh=(X<1||cell(X-1,Y)>0)&&(X>=COLS-1||cell(X+1,Y)>0);if(sh)e.cd=Math.max(e.cd,1.2);e.cd-=dt;if(e.cd<=0){e.cd=ramp(6,5.4,4);if(foes.filter(f=>f.k==='m').length<(lv<20?3:lv<32?4:5)){let d=p.x>e.x?1:-1;if(cell(X+d,Y)>0)d=-d;foes.push({k:'m',x:e.x,y:e.y,w:28,h:34,vx:0,vy:0,dir:d,flip:0,life:16});sfx.flame()}}}
  else if(e.k==='e'){if(e.cd>0)e.cd-=dt;else{const a=p.x-e.x,b=p.y-e.y,d=Math.hypot(a,b)||1,sp=ramp(36,36,58);e.lx=a/d*5;e.ly=b/d*5;e.x+=a/d*sp*dt;e.y+=b/d*sp*dt}}
  else if(e.k==='j'){const g0=e.gr;body(e,dt);if(e.wall)e.dir=-e.wall;
   if(e.gr){if(!g0)e.vx=0;e.cd-=dt;if(e.cd<=0){e.cd=ramp(1.5,1.3,.8);if(Math.random()<.65)e.dir=p.x>e.x?1:-1;e.vy=-ramp(450,470,500);e.vx=e.dir*ramp(95,105,135);e.gr=false}}else if(e.wall)e.vx=e.dir*100}
  else{ // 걷는 마물
   if(e.k==='k'){const X=Math.floor((e.x+e.dir*(e.w/2+5))/T),Y=Math.floor(e.y/T),g=cell(X,Y);if(e.gr&&(g===1||g===2)){e.hit=(e.hit||0)+dt;if(e.hit>ramp(.9,.8,.5)){e.hit=0;breakBlock(X,Y,true)}e.flip=.1}else e.hit=0}
   if(e.k==='d'){const see=Math.abs(p.y-e.y)<T*.7&&(p.x-e.x)*e.dir>0&&Math.abs(p.x-e.x)<T*3.4;
    e.cd-=dt;if(!e.st&&see&&e.cd<=0&&e.gr){e.st=1;e.sT=ramp(.55,.55,.42)}else if(e.st){e.sT-=dt;if(e.sT<=0){if(e.st===1){e.st=2;e.sT=.75;sfx.fire()}else{e.st=0;e.cd=ramp(1.6,1.5,1)}}}
    if(e.st===2){let L=0;while(L<130&&cell(Math.floor((e.x+e.dir*(20+L+8))/T),Math.floor((e.y-6)/T))===0)L+=8;e.L=L;if((p.x-e.x)*e.dir>0&&Math.abs(p.x-e.x)<20+L+8&&Math.abs(p.y-(e.y-6))<34)die()}}
   if(e.k==='w')e.fast=Math.abs(p.y-e.y)<T*.6&&(p.x-e.x)*e.dir>0&&Math.abs(p.x-e.x)<T*5;
   const sp=e.k==='w'?(e.fast?ramp(125,135,165):ramp(68,75,95)):e.k==='d'?ramp(55,60,80):e.k==='k'?ramp(50,58,84):ramp(92,96,120);e.vx=e.st?0:e.gr||e.k==='m'?e.dir*sp:0;const y0=e.y;body(e,dt);e.flip-=dt;
   if(!e.gr){e.fall+=e.y-y0||0}else{if(e.fall>T*2.2&&e.k!=='m'){kill(e);continue}e.fall=0}
   const edge=e.gr&&e.k!=='m'&&cell(Math.floor((e.x+e.dir*(e.w/2+2))/T),Math.floor((e.y+e.h/2+6)/T))===0;
   if((e.wall||edge)&&e.flip<=0&&!e.st){e.dir*=-1;e.flip=.2;e.vx=0}else if(edge)e.x-=e.dir*sp*dt;
   if(e.life&&(e.life-=dt)<=0){foes.splice(foes.indexOf(e),1);burst(e.x,e.y,10,'#ff7b4a',90);continue}}
  if(e.k!=='M'&&near(p,e,.72))die();
 }
 // 불꽃과 불길
 shots=shots.filter(s=>{
  if(s.cr){s.life-=dt;crawl(s,dt);parts.push({x:s.x,y:s.y,vx:0,vy:-20,g:0,r:7,l:.25,m:.25,c:'#ff9d2e'});const e=foes.find(e=>e.k!=='M'&&Math.abs(e.x-s.x)<34&&Math.abs(e.y-s.y)<34);if(e){if(e.hp>1){e.hp--;e.dir=s.x>e.x?1:-1;burst(e.x,e.y,14,'#dfe8f5',200);sfx.crack()}else kill(e);return false}return s.life>0}
  s.x+=s.vx*dt;if(cell(Math.floor((s.x+Math.sign(s.vx)*8)/T),Math.floor(s.y/T))>0){burst(s.x,s.y,9,'#ff9d2e',110);return false}
  if(near({x:p.x,y:p.y+(p.duck?10:0),w:p.w,h:p.duck?24:p.h},s,.8))die();return true});
 // 문
 if(state==='play'&&doorOpen>=1){const[x,y]=mid(door.x,door.y);if(Math.abs(x-p.x)<18&&Math.abs(y-p.y)<24){tally=0;p.done=0;set('clear');sfx.clear();burst(x,y,34,'#ffe9a0',260)}}
}
// ---- 그리기 ----
let sprite={};
function bake(){
 const w=worldOf(lv),p=PAL[w];
 bg=layer(W,H,scale,c=>{
  backdrop(c,w,lv+1);
  // 틀
  for(let y=-2;y<=ROWS+1;y++)for(let x=-2;x<=COLS+1;x++)if(x<0||y<0||x>=COLS||y>=ROWS)wall(c,OX+x*T,OY+y*T,p.s,Math.abs(x*7+y*13)+lv,y===ROWS,0);
  c.fillStyle=lg(c,0,OY,0,OY+22,'#0009','#0000');c.fillRect(OX,OY,COLS*T,22);c.fillStyle=lg(c,OX,0,OX+20,0,'#0008','#0000');c.fillRect(OX,OY,20,ROWS*T);
  c.strokeStyle=p.s[0];c.lineWidth=3;c.strokeRect(OX-1.5,OY-1.5,COLS*T+3,ROWS*T+3);
  c.fillStyle='#04121ad0';c.fillRect(0,0,W,54);c.fillStyle='#ffd27a';c.fillRect(0,53,W,2);
  c.save();c.translate(OX,OY);c.fillStyle='#0006';for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(grid[y][x]===3)c.fillRect(x*T+9,y*T+9,T,T);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(grid[y][x]===3)wall(c,x*T,y*T,p.s,x*7+y*13,cell(x,y-1)!==3,0);c.restore();
 });
 sprite={};for(let v=0;v<3;v++){sprite[v]=layer(T,T,scale,c=>stone(c,0,0,p.b,v));sprite[v+3]=layer(T,T,scale,c=>stone(c,0,0,p.b,v,true))}
}
function resize(){const r=$('#stage').getBoundingClientRect(),k=Math.max(.5,Math.min(3,r.width*(devicePixelRatio||1)/W));if(Math.abs(k-scale)<.002&&bg)return;scale=k;cv.width=Math.round(W*k);cv.height=Math.round(H*k);if(grid)bake()}
function text(s,x,y,sz,col='#fff6e4',al='left',wt=800){cx.font=`${wt} ${sz}px Hahmlet,"Noto Serif KR",serif`;cx.textAlign=al;cx.textBaseline='middle';cx.lineJoin='round';cx.lineWidth=sz*.2;cx.strokeStyle='#04121acc';cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
function draw(){
 const c=cx,p=PAL[worldOf(lv)];c.setTransform(scale,0,0,scale,0,0);c.globalAlpha=1;c.drawImage(bg,0,0,W,H);
 c.save();c.translate(OX+(shake?(Math.random()-.5)*shake*40:0),OY+(shake?(Math.random()-.5)*shake*40:0));
 for(let i=0;i<26;i++){const x=(i*197+clock*(8+i%5*3))%(COLS*T),y=(i*131-clock*(10+i%7*4))%(ROWS*T);glow(c,x,y<0?y+ROWS*T:y,5+i%4*2,p.mote,.35+.3*Math.sin(clock*2+i))}
 if(state!=='title'){
 c.fillStyle='#0006';for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(grid[y][x]===1||grid[y][x]===2)c.fillRect(x*T+9,y*T+9,Math.min(T,COLS*T-x*T-9),Math.min(T,ROWS*T-y*T-9));
 drawDoor(c,...mid(door.x,door.y),doorOpen,clock);
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const g=grid[y][x];if(g!==1&&g!==2)continue;const b=blocks.find(b=>b.x===x&&b.y===y),k=b?.4+.6*b.t/.18:1;c.drawImage(sprite[(x*5+y*3)%3+(g===2?3:0)],x*T+T/2*(1-k),y*T+T/2*(1-k),T*k,T*k);if(b){c.globalAlpha=1-b.t/.18;glow(c,x*T+28,y*T+28,60,'#ffe9a0');c.globalAlpha=1}}
 for(const it of items){if(cell(it.x,it.y)>0){if(it.k==='K')glow(c,...mid(it.x,it.y),30,'#ffe08a',.8);continue}drawItem(c,it.k,...mid(it.x,it.y),clock)}
 }
 if(state==='play'&&!pl.cast){const[x,y]=target(),g=cell(x,y);if(g<3){c.strokeStyle='#fff6d8';c.globalAlpha=.3;c.lineWidth=2;c.setLineDash([7,7]);rr(c,x*T+4,y*T+4,T-8,T-8,6);c.stroke();c.setLineDash([]);c.globalAlpha=1}}
 for(const e of foes){c.save();c.translate(e.x,e.y);if(e.life&&e.life<2&&(clock*12|0)%2)c.globalAlpha=.4;FOE[e.k](c,e,clock);c.restore();
  if(e.st===2)for(let i=0;i*22<(e.L||0);i++){glow(c,e.x+e.dir*(34+i*22),e.y-8,34,'#ff8a3a',.7);flame(c,e.x+e.dir*(34+i*22),e.y-5,.7+i*.12,clock+i*.3)}}
 for(const s of shots){glow(c,s.x,s.y,s.cr?52:36,'#ff9d2e',.8);flame(c,s.x,s.y+(s.cr?3:0),s.cr?.95:.6,clock+s.x*.01)}
 if(angel)drawAngel(c,angel.x,angel.y,clock);
 if(state!=='title'&&!(state==='clear'&&stT>.5)&&!(state==='dead'&&stT>.9)){c.save();c.translate(pl.x,pl.y+pl.h/2);if(state==='dead'){c.translate(0,-stT*46-20);c.rotate(stT*5);c.globalAlpha=Math.max(0,1-stT/.9);c.translate(0,22)}if(state==='clear'){const k=1-stT*1.6;c.scale(k,k)}drawHero(c,{...pl,t:clock,air:!pl.gr&&state==='play'})
  ;c.restore()}
 if(trail){const k=trail.t,x=trail.x+(trail.a-trail.x)*k,y=trail.y+(trail.b-trail.y)*k-Math.sin(k*Math.PI)*70;glow(c,x,y,50,'#ffe9a0');star(c,x,y,15,'#fff');parts.push({x,y,vx:(Math.random()-.5)*50,vy:(Math.random()-.5)*50,g:0,r:4,l:.5,m:.5,c:'#ffe08a'})}
 for(const q of parts){c.globalAlpha=Math.max(0,q.l/q.m);c.fillStyle=q.c;if(q.sq)c.fillRect(q.x-q.r,q.y-q.r,q.r*2,q.r*2);else circ(c,q.x,q.y,q.r)}c.globalAlpha=1;
 for(const q of texts){c.globalAlpha=Math.min(1,q.l*2);text(q.s,q.x,q.y,20,'#fff3b0','center')}c.globalAlpha=1;
 if(state==='play'&&lv>=0&&stT<5.5){c.globalAlpha=Math.min(1,(5.5-stT)*1.4);text(LEVELS[lv].hint,COLS*T/2,ROWS*T+27,21,'#fff6e4','center',600);c.globalAlpha=1}
 c.restore();
 if(state==='title')titleArt(c);else hud(c);
 if(state==='intro'){c.fillStyle='#04121a';c.globalAlpha=Math.max(0,Math.min(.72,(1.5-stT)*1.6));c.fillRect(0,55,W,H);c.globalAlpha=Math.min(1,(1.5-stT)*3);text(WORLDS[worldOf(lv)],W/2,300,28,'#ffd27a','center',600);text(`${lv+1}. ${LEVELS[lv].n}`,W/2,362,62,'#fff6e4','center');c.globalAlpha=1}
 if(toast&&state!=='title'){const k=Math.min(1,toast.t*6,(2.6-toast.t)*3);c.globalAlpha=Math.max(0,k);c.fillStyle='#04121ae0';rr(c,W/2-270,66+k*8,540,48,24);c.fill();c.strokeStyle='#ffd27a';c.lineWidth=2;c.stroke();text(toast.s,W/2,91+k*8,24,'#ffe9a0','center');c.globalAlpha=1}
 if(state==='clear'&&stT>.5){c.fillStyle='#04121a';c.globalAlpha=.6;c.fillRect(0,260,W,200);c.globalAlpha=1;text('문이 열렸다!',W/2,325,56,'#ffd27a','center');text(`남은 시간 보너스 ${Math.round(tally).toLocaleString()}`,W/2,400,28,'#fff6e4','center',600)}
}
function hud(c){
 text(`${lv+1}번 방`,26,28,22,'#ffd27a');
 text('시간',122,28,18,'#fff6e4','left',600);rr(c,168,18,230,20,10);c.fillStyle='#0b2430';c.fill();const k=Math.max(0,time/TIME);if(k>.02){rr(c,170,20,Math.max(16,226*k),16,8);c.fillStyle=k<.17?((clock*6|0)%2?'#ff5a3a':'#ffd27a'):lg(c,0,20,0,36,'#8df0d8','#2ba59c');c.fill()}
 text(String(Math.ceil(time)),410,28,20);
 text('점수',500,28,18,'#fff6e4','left',600);text(Math.floor(score).toLocaleString(),548,24,24,'#ffd27a');
 c.fillStyle='#24566a';c.fillRect(548,41,120,5);c.fillStyle='#ffd27a';c.fillRect(548,41,120*(score%LIFE_AT)/LIFE_AT,5); // 다음 목숨까지
 c.save();c.translate(738,46);c.scale(.56,.56);drawHero(c,{t:0});c.restore();text('× '+Math.max(0,lives),758,28,22);
 flame(c,846,32,.72,clock);text('× '+fires,864,28,22);
 c.save();c.translate(936,32);c.scale(.78,.78);drawAngel(c,0,0,clock,.2);c.restore();text(angels+'/'+ANGELS,960,28,22);
 c.save();c.globalAlpha=hasKey?1:.25;c.translate(1034,28);c.scale(.8,.8);drawItem(c,'K',0,0,0);c.restore();
}
function titleArt(c){
 c.fillStyle=lg(c,0,0,W,0,'#06202be8','#06202b88','#06202b00');c.fillRect(0,0,W,H);
 c.save();c.translate(930,330);glow(c,30,40,430,'#ffe08a',.55);c.scale(6.2,6.2);drawDoor(c,16,8,.75+.1*Math.sin(clock*1.5),clock);c.restore();
 for(let i=0;i<6;i++)c.drawImage(sprite[i%3],720+i*98,566,100,100);
 for(let i=0;i<4;i++)c.drawImage(sprite[(i+1)%3],820+i*98,664,100,100);
 c.save();c.translate(850,570);c.scale(4.9,4.9);drawHero(c,{t:clock,cast:1});c.restore();
 c.save();c.translate(1182,522);c.scale(-2.3,2.3);FOE.w(c,{dir:1},clock);c.restore();
 c.save();c.translate(1120+Math.sin(clock)*14,150+Math.cos(clock*1.3)*12);c.scale(2.8,2.8);drawItem(c,'K',0,0,clock);c.restore();
 for(let i=0;i<16;i++){const a=clock*.5+i*1.7;star(c,1000+Math.cos(a)*(150+i*13),300+Math.sin(a*1.3)*200,4+3*Math.sin(clock*3+i),'#fff3b0')}
}
// ---- 입력 ----
const KEYS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',ArrowUp:'jump',KeyW:'jump',KeyZ:'magic',KeyJ:'magic',Space:'magic',KeyX:'fire',KeyK:'fire'};
const press=(k,v)=>{if(v&&!inp[k])hit[k]=1;inp[k]=v};
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return;audioInit();
 const inGame=!['title','over','end','pause'].includes(state);
 if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){pause();return}
 if(e.code==='KeyM'&&!e.repeat)return mute();
 if(e.code==='KeyR'&&state==='play'&&!e.repeat)return die();
 if(state==='title'&&e.code==='Enter'&&document.activeElement.tagName!=='BUTTON')return begin(open-1<LEVELS.length?open-1:0,true);
 const k=KEYS[e.code];if(k&&inGame){e.preventDefault();if(!e.repeat)press(k,1)}
});
addEventListener('keyup',e=>{const k=KEYS[e.code];if(k)press(k,0)});
addEventListener('blur',()=>{for(const k in inp)inp[k]=0;if(state==='play')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pause()});
const touchOn=()=>document.body.classList.add('touch');if(matchMedia('(pointer:coarse)').matches)touchOn();addEventListener('touchstart',touchOn,{once:true,passive:true});
const held=new Map(); // 손가락을 떼지 않고 옆 단추로 미끄러뜨려도 되게
function pad(e){const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pad button'),k=b?.dataset.k||null,o=held.get(e.pointerId);if(o===k)return;held.set(e.pointerId,k);if(o&&![...held.values()].includes(o))press(o,0);if(k)press(k,1)}
for(const el of document.querySelectorAll('.pad')){el.addEventListener('pointerdown',e=>{e.preventDefault();audioInit();e.target.releasePointerCapture?.(e.pointerId);pad(e)});el.addEventListener('contextmenu',e=>e.preventDefault())}
addEventListener('pointermove',e=>{if(held.has(e.pointerId))pad(e)});
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{const k=held.get(e.pointerId);held.delete(e.pointerId);if(k&&![...held.values()].includes(k))press(k,0)});
let gpWas={};
function gamepad(){const g=[...(navigator.getGamepads?.()||[])].find(Boolean);if(!g)return;const b=i=>g.buttons[i]?.pressed,s={left:b(14)||g.axes[0]<-.4,right:b(15)||g.axes[0]>.4,down:b(13)||g.axes[1]>.5,jump:b(0)||b(12),magic:b(2),fire:b(1)};for(const k in s)if(!!s[k]!==!!gpWas[k])press(k,s[k]?1:0);if(b(9)&&!gpWas.st)state==='title'?begin(open-1,true):pause();gpWas={...s,st:b(9)}}
function mute(){audioInit();setMute(!muted);store.set('mute',muted);$('#wave').style.opacity=muted?0:1}
$('#start').onclick=()=>{audioInit();$('#start').blur();begin(Math.min(open,LEVELS.length)-1,true)};
$('#rooms').onclick=e=>{const i=e.target.dataset.i;if(i!=null){audioInit();e.target.blur();begin(+i,true)}};
$('#wp').onclick=()=>title(tw-1);$('#wn').onclick=()=>title(tw+1);
$('#home').onclick=()=>title(worldOf(lv));
$('#bp').onclick=e=>{e.currentTarget.blur();pause()};$('#bm').onclick=e=>{e.currentTarget.blur();mute()};
$('#bf').onclick=async e=>{e.currentTarget.blur();try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape')}}catch(err){}};
// ---- 시작 ----
let last=0,acc=0;
function frame(n){const d=Math.min(.05,(n-last)/1000||0);last=n;gamepad();if(state!=='pause'){acc+=d;while(acc>=1/120){acc-=1/120;update(1/120)}}draw();requestAnimationFrame(frame)}
function boot(d){resize();$('#wave').style.opacity=muted?0:1;title();
 if(d&&d.lv>=0&&d.lv<LEVELS.length){begin(d.lv,true);({score,lives,fires,angels}=d);pause()}
 new ResizeObserver(resize).observe($('#stage'));requestAnimationFrame(frame)}
const hot=window.claude?.hot;hot?.snapshot?.(()=>['title','over','end'].includes(state)?{}:{lv,score,lives,fires,angels});
hot?.ready?hot.ready(boot):boot(hot?.data);
