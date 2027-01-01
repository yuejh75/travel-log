// 소리는 모두 웹 오디오로 만들어 냅니다.
let AC=null,master=null,noiseBuf=null,muted=false,musicW=0,musicOn=false,nextT=0,step=0;
function audioInit(){
 if(AC){if(AC.state==='suspended')AC.resume().catch(()=>{});return}
 const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
 try{AC=new C();master=AC.createGain();master.gain.value=muted?0:.5;
  const comp=AC.createDynamicsCompressor();master.connect(comp);comp.connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 }catch(e){AC=null}
}
function setMute(m){muted=m;if(master)master.gain.value=m?0:.5}
function tone(f,dur,type='triangle',vol=.2,to=0,at=0){
 if(!AC)return;const t=(at||AC.currentTime),o=AC.createOscillator(),g=AC.createGain();
 o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
 o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);
}
function hiss(dur,vol,freq,to){
 if(!AC)return;const t=AC.currentTime,s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();
 s.buffer=noiseBuf;f.type='bandpass';f.Q.value=.9;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(to||freq,t+dur);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur);
}
const seq=(a,gap,type,vol,dur)=>AC&&a.forEach((f,i)=>tone(f,dur||.18,type,vol,0,AC.currentTime+.005+i*gap));
const sfx={
 make(){tone(320,.16,'triangle',.25,880);hiss(.12,.12,1800,4200)},
 erase(){tone(760,.16,'triangle',.22,240);hiss(.16,.16,2600,700)},
 fizz(){tone(170,.1,'square',.06,120)},
 jump(){tone(240,.15,'sine',.22,470)},
 bump(){tone(130,.09,'square',.12,80);hiss(.07,.2,500)},
 crack(){hiss(.25,.4,900,220);tone(100,.16,'square',.12,50)},
 fire(){hiss(.35,.35,700,2600);tone(180,.3,'sawtooth',.08,520)},
 flame(){hiss(.3,.18,500,1100)},
 gem(){seq([988,1319],.06,'triangle',.18)},
 item(){seq([659,784,988,1319],.06,'triangle',.18)},
 key(){seq([523,659,784,1047,1319,1568],.075,'triangle',.22,.35)},
 bell(){seq([1568,1976,1568,1976],.1,'sine',.16,.5)},
 life(){seq([784,988,1175,1568,1175,1568,1976],.09,'triangle',.24,.4)},
 kill(){tone(500,.28,'square',.1,70);hiss(.2,.25,1200,300)},
 die(){seq([523,494,440,370,294,220],.11,'triangle',.24,.25)},
 clear(){seq([523,659,784,1047,784,1047,1319],.11,'triangle',.24,.3)},
 tick(){tone(1200,.03,'square',.03)},
 warn(){tone(880,.09,'square',.05)}
};
// 배경 음악: 16분음표 32개짜리 두 마디 묶음 네 개
const SONG=[
 {bpm:104,root:57,ch:[[0,3,7],[-4,0,3],[-2,2,5],[-5,-1,2]],mel:[12,-9,-9,15,-9,-9,14,12,10,-9,-9,7,-9,-9,-9,-9, 8,-9,-9,12,-9,-9,10,8,7,-9,-9,3,-9,-9,-9,-9, 10,-9,-9,14,-9,-9,17,14,15,-9,-9,14,-9,-9,12,-9, 11,-9,-9,14,-9,-9,19,-9,-9,-9,17,14,11,-9,-9,-9]},
 {bpm:122,root:52,ch:[[0,3,7],[1,5,8],[0,3,7],[-2,1,5]],mel:[12,-9,12,13,-9,12,-9,8,7,-9,-9,-9,7,8,10,-9, 13,-9,12,-9,10,-9,8,-9,5,-9,-9,-9,8,-9,5,-9, 12,-9,12,15,-9,12,-9,19,18,-9,-9,-9,15,-9,12,-9, 10,-9,13,-9,10,-9,8,-9,7,-9,-9,-9,1,-9,-9,-9]},
 {bpm:92,root:50,ch:[[0,4,7],[-3,0,4],[-7,-3,0],[-5,-1,2]],mel:[16,-9,-9,-9,19,-9,18,-9,14,-9,-9,-9,-9,-9,11,-9, 12,-9,-9,-9,16,-9,14,-9,9,-9,-9,-9,-9,-9,7,-9, 9,-9,-9,12,-9,-9,17,-9,16,-9,-9,-9,12,-9,-9,-9, 14,-9,-9,-9,11,-9,14,-9,19,-9,-9,-9,-9,-9,-9,-9]},
 {bpm:112,root:59,ch:[[0,3,7],[-2,2,5],[-4,0,3],[-5,-2,2]],mel:[19,-9,-9,15,-9,-9,12,-9,14,-9,15,-9,14,-9,-9,-9, 17,-9,-9,14,-9,-9,10,-9,12,-9,14,-9,10,-9,-9,-9, 15,-9,-9,12,-9,-9,8,-9,10,-9,12,-9,15,-9,-9,-9, 14,-9,10,-9,7,-9,10,-9,14,-9,-9,-9,-9,-9,-9,-9]},
 {bpm:118,root:50,ch:[[0,4,7],[1,5,8],[0,4,7],[-2,1,5]],mel:[12,-9,13,-9,16,-9,13,12,-9,-9,7,-9,-9,-9,-9,-9, 13,-9,17,-9,20,-9,17,-9,16,-9,13,-9,-9,-9,-9,-9, 19,-9,20,19,16,-9,13,-9,16,-9,-9,-9,12,-9,-9,-9, 13,12,10,-9,8,-9,7,-9,5,-9,4,-9,1,-9,-9,-9]},
 {bpm:132,root:53,ch:[[0,3,7],[-4,0,3],[3,7,10],[-2,2,5]],mel:[12,-9,-9,12,15,-9,19,-9,-9,-9,17,-9,15,-9,14,-9, 15,-9,-9,12,8,-9,12,-9,-9,-9,-9,-9,15,-9,17,-9, 19,-9,-9,19,22,-9,19,-9,-9,-9,17,-9,15,-9,19,-9, 17,-9,-9,14,10,-9,14,-9,17,-9,-9,-9,22,-9,-9,-9]}
];
const hz=n=>440*2**((n-69)/12);
setInterval(()=>{
 if(!AC||!musicOn||muted||AC.state!=='running'){nextT=0;return}
 const s=SONG[musicW],len=60/s.bpm/4;if(nextT<AC.currentTime)nextT=AC.currentTime+.05;
 while(nextT<AC.currentTime+.2){
  const i=step%64,ch=s.ch[i>>4],m=s.mel[i];
  if(i%8===0)tone(hz(s.root-12+ch[0]),len*7,'triangle',.17,0,nextT);
  if(i%8===6)tone(hz(s.root-12+ch[2]),len*2,'triangle',.1,0,nextT);
  if(i%2===0)tone(hz(s.root+12+ch[(i>>1)%3]),len*3,'sine',.055,0,nextT);
  if(m>-9)tone(hz(s.root+12+m),len*(s.mel[(i+1)%64]>-9?1.6:4.5),'triangle',.085,0,nextT);
  nextT+=len;step++;
 }
},60);
