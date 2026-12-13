export const avatarCanvasHtml = `<!doctype html>
<html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<style>*{box-sizing:border-box}html,body,canvas{width:100%;height:100%;margin:0;display:block;background:#f8fafc}</style>
</head><body><canvas aria-label="Animated ASL signer"></canvas><script>
'use strict';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const rest=[[666,500,333,500,700,710,300,710,650,835,350,835],null,null,[350,60,500]];
function restingHand(x,direction){
  const points=[[0,0],[-9,9],[-15,17],[-20,25],[-22,32]];
  for(const [offset,length] of [[-11,35],[-3,40],[5,36],[12,28]]){
    for(const fraction of [0,.42,.73,1])points.push([offset-6*fraction,21+length*fraction]);
  }
  return points.flatMap(([dx,dy])=>[x+dx*direction,835+dy]);
}
rest[1]=restingHand(650,1);rest[2]=restingHand(350,-1);
const transition=320;
let clips=[],index=0,elapsed=0,speed=1,playing=false,showSkeleton=false,loopMode=false,zoomMode=false,tick=0,previous=null,lastProgressEmit=0,lastEmittedProgress=-1;
let trails=[[],[]];
const fingers=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20]];
function send(type,extra){
  if(window.ReactNativeWebView){
    window.ReactNativeWebView.postMessage(JSON.stringify(Object.assign({type,index},extra||{})));
  }
}
function totalSpanMs(){
  if(!clips.length)return 1;
  let sum=0;
  for(let i=0;i<clips.length;i++){
    sum+=transition+clips[i].durationMs+(i===clips.length-1?transition:0);
  }
  return Math.max(1,sum);
}
function computeProgress(){
  if(!clips.length)return 0;
  if(index>=clips.length)return 1;
  let done=0;
  for(let i=0;i<index;i++){
    done+=transition+clips[i].durationMs;
  }
  return Math.max(0,Math.min(1,(done+elapsed)/totalSpanMs()));
}
function mix(a,b,t){return a+(b-a)*t;}
function ease(t){return t*t*(3-2*t);}
function lerpPt(a,b,t){return [mix(a[0],b[0],t),mix(a[1],b[1],t)];}
function catmull(p0,p1,p2,p3,t){
  const t2=t*t,t3=t2*t;
  return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);
}
function blend(a,b,t){
  return a.map((points,k)=>{
    const next=b[k];
    if(!points && !next)return null;
    if(points && next)return points.map((v,i)=>mix(v,next[i],t));
    const hand=points||next,wrist=(k+3)*2,anchor=(points?b:a)[0];
    return hand.map((v,i)=>points?mix(v,anchor[wrist+i%2],t):mix(anchor[wrist+i%2],v,t));
  });
}
function blendCatmull(f0,f1,f2,f3,t){
  return f1.map((p1,k)=>{
    const p2=f2[k];
    if(!p1 && !p2)return null;
    const p0=f0[k],p3=f3[k];
    if(p0 && p1 && p2 && p3){
      return p1.map((v,i)=>{
        const val=catmull(p0[i],v,p2[i],p3[i],t);
        return k===3?Math.max(0,Math.min(999,val)):val;
      });
    }
    if(p1 && p2)return p1.map((v,i)=>mix(v,p2[i],ease(t)));
    const hand=p1||p2,wrist=(k+3)*2,anchor=(p1?f2:f1)[0],u=ease(t);
    return hand.map((v,i)=>p1?mix(v,anchor[wrist+i%2],u):mix(anchor[wrist+i%2],v,u));
  });
}
function cued(clip,frame){
  const cue=clip.nmmOverride;
  if(!cue)return frame;
  const face=frame[3].slice();
  if(cue.eyebrows==='raised')face[0]=Math.max(760,face[0]);
  if(cue.eyebrows==='furrowed')face[0]=Math.min(160,face[0]);
  if(cue.headMovement==='tilt')face[2]=Math.max(680,face[2]);
  return [frame[0],frame[1],frame[2],face];
}
function first(clip){return cued(clip,clip.keyframes[0]);}
function last(clip){return cued(clip,clip.keyframes[clip.keyframes.length-1]);}
function sample(){
  if(!clips.length || index>=clips.length)return rest;
  const clip=clips[index],kf=clip.keyframes,n=kf.length;
  if(elapsed<transition)return blend(index?last(clips[index-1]):rest,first(clip),ease(elapsed/transition));
  const t=(elapsed-transition)/clip.durationMs;
  if(t>=1)return blend(last(clip),rest,ease(Math.min(1,(elapsed-transition-clip.durationMs)/transition)));
  const pos=t*(n-1),i=Math.min(n-1,Math.floor(pos)),u=pos-i;
  const f0=kf[Math.max(0,i-1)],f1=kf[i],f2=kf[Math.min(n-1,i+1)],f3=kf[Math.min(n-1,i+2)];
  return cued(clip,blendCatmull(f0,f1,f2,f3,u));
}
function line(a,b,width,color){
  ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
  ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function circle(x,y,r,fill,stroke,sw){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw||2;ctx.stroke();}
}
function ellipse(x,y,rx,ry,color){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
function joint(track,i){return [track[2*i],track[2*i+1]];}
function drawBackdrop(cx,cy){
  const bg=ctx.createRadialGradient(cx,cy-60,40,cx,cy,720);
  bg.addColorStop(0,'#ffffff');
  bg.addColorStop(0.52,'#f8fafc');
  bg.addColorStop(1,'#e0f2fe');
  ctx.fillStyle=bg;
  ctx.fillRect(-400,-400,1800,1800);
  ellipse(cx,cy+20,310,270,'rgba(14,165,233,0.06)');
}
function drawTorso(shL,shR){
  const cx=(shL[0]+shR[0])/2,cy=(shL[1]+shR[1])/2;
  const span=Math.max(180,Math.hypot(shL[0]-shR[0],shL[1]-shR[1]));
  const hipHalf=span*0.44;
  // Soft drop shadow behind torso
  ctx.save();
  ctx.fillStyle='rgba(15,23,42,0.07)';
  ctx.beginPath();
  ctx.moveTo(shR[0]-26,shR[1]+10);
  ctx.lineTo(shL[0]+26,shL[1]+10);
  ctx.lineTo(cx+hipHalf+16,1020);
  ctx.lineTo(cx-hipHalf-16,1020);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Seamless navy T-shirt torso anchored to shoulders
  const grad=ctx.createLinearGradient(cx,cy-30,cx,980);
  grad.addColorStop(0,'#1e3a5f');
  grad.addColorStop(1,'#0f2942');
  ctx.beginPath();
  ctx.moveTo(shR[0],shR[1]-14);
  ctx.quadraticCurveTo(cx,cy-32,shL[0],shL[1]-14);
  ctx.quadraticCurveTo(shL[0]+34,shL[1]+18,cx+hipHalf+18,shL[1]+210);
  ctx.lineTo(cx+hipHalf,1020);
  ctx.lineTo(cx-hipHalf,1020);
  ctx.lineTo(cx-hipHalf-18,shR[1]+210);
  ctx.quadraticCurveTo(shR[0]-34,shR[1]+18,shR[0],shR[1]-14);
  ctx.closePath();
  ctx.fillStyle=grad;
  ctx.fill();
  // Rounded deltoid shoulder caps so upper arms connect seamlessly
  circle(shL[0],shL[1]+2,27,'#1e3a5f');
  circle(shR[0],shR[1]+2,27,'#1e3a5f');
  // Subtle chest fold highlight
  ctx.strokeStyle='rgba(255,255,255,0.09)';
  ctx.lineWidth=4;
  ctx.beginPath();
  ctx.moveTo(cx-64,cy+155);
  ctx.quadraticCurveTo(cx,cy+195,cx+64,cy+155);
  ctx.stroke();
  // Crew neck collar rim
  ctx.beginPath();
  ctx.ellipse(cx,cy-12,56,28,0,0,Math.PI);
  ctx.strokeStyle='#0ea5e9';
  ctx.lineWidth=4;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx,cy-14,50,23,0,0,Math.PI);
  ctx.fillStyle='#dca688';
  ctx.fill();
}
function drawHead(cx,cy,face,now){
  // Neck with chin shadow
  line([cx,cy-115],[cx,cy+6],64,'#dfa688');
  ellipse(cx,cy-68,34,18,'rgba(125,75,52,0.22)');
  ctx.save();
  ctx.translate(cx,cy-176);
  const cue=clips[index] && clips[index].nmmOverride;
  const wave=Math.sin(2*Math.PI*Math.min(1,Math.max(0,(elapsed-transition)/((clips[index]&&clips[index].durationMs)||1))));
  if(cue && cue.headMovement==='nod')ctx.translate(0,8*wave);
  if(cue && cue.headMovement==='shake')ctx.translate(10*wave,0);
  ctx.rotate((face[2]-500)/1600);
  // Back hair silhouette
  ellipse(0,-14,96,112,'#1e293b');
  // Ears
  for(const side of [-1,1]){
    ellipse(side*84,6,14,22,'#e3ae90');
    ellipse(side*84,6,7,13,'rgba(138,85,62,0.25)');
  }
  // Face radial shading
  const skin=ctx.createRadialGradient(-18,-26,18,0,0,115);
  skin.addColorStop(0,'#fbe0cc');
  skin.addColorStop(0.65,'#ebb99a');
  skin.addColorStop(1,'#d99e7d');
  ctx.beginPath();ctx.ellipse(0,0,84,104,0,0,Math.PI*2);ctx.fillStyle=skin;ctx.fill();
  // Soft cheek warmth
  ellipse(-48,22,17,9,'rgba(244,114,128,0.16)');
  ellipse(48,22,17,9,'rgba(244,114,128,0.16)');
  // Natural sculpted 2-layer front hair
  ctx.fillStyle='#263447';
  ctx.beginPath();
  ctx.ellipse(0,-66,85,48,0,Math.PI*0.92,Math.PI*2.08);
  ctx.quadraticCurveTo(32,-48,-8,-62);
  ctx.quadraticCurveTo(-52,-42,-82,-54);
  ctx.fill();
  ctx.strokeStyle='#334155';ctx.lineWidth=4;ctx.beginPath();
  ctx.arc(-14,-82,42,Math.PI*1.12,Math.PI*1.78);ctx.stroke();
  // Expressive eyes with natural periodic blink (~every 3.6s)
  const blinkCycle=(now||0)%3600;
  const blinking=blinkCycle>3440;
  for(const side of [-1,1]){
    const ex=side*30,ey=-10;
    if(blinking){
      ctx.beginPath();
      ctx.moveTo(ex-11,ey+1);
      ctx.quadraticCurveTo(ex,ey+6,ex+11,ey+1);
      ctx.lineCap='round';ctx.strokeStyle='#263447';ctx.lineWidth=3.2;ctx.stroke();
    }else{
      ellipse(ex,ey,12,10,'#ffffff');
      circle(ex,ey,7.2,'#1e293b');
      circle(ex+2.4,ey-2.5,2.4,'#ffffff');
    }
    // Soft curved eyebrow reacting to NMM
    const lift=(face[0]-350)/42;
    const tilt=cue&&cue.eyebrows==='furrowed'?side*4:(cue&&cue.eyebrows==='raised'?-3:0);
    ctx.beginPath();
    ctx.moveTo(ex-15,ey-18-lift+tilt);
    ctx.quadraticCurveTo(ex,ey-24-lift,ex+15,ey-17-lift-tilt);
    ctx.lineCap='round';ctx.strokeStyle='#263447';ctx.lineWidth=4.5;ctx.stroke();
  }
  // Soft nose bridge
  ctx.strokeStyle='rgba(155,100,76,0.38)';ctx.lineWidth=3.2;ctx.beginPath();
  ctx.moveTo(0,-2);ctx.quadraticCurveTo(5,16,-2,20);ctx.stroke();
  // Friendly smile reacting to mouthOpen
  const open=Math.max(0,face[1]-50)/52;
  if(open>3){
    ellipse(0,45,17,2.5+open*0.8,'#7c3f38');
    ellipse(0,42.5,10,1.5,'rgba(255,255,255,0.72)');
  }else{
    ctx.beginPath();
    ctx.moveTo(-18,41);
    ctx.quadraticCurveTo(0,51,18,41);
    ctx.lineCap='round';ctx.strokeStyle='#8c4a42';ctx.lineWidth=4.2;ctx.stroke();
  }
  ctx.restore();
}
function drawArm(shoulder,elbow,wrist){
  const sleeveEnd=lerpPt(shoulder,elbow,0.42);
  // Warm forearm seamlessly meeting hand wrist
  const armSkin=ctx.createLinearGradient(sleeveEnd[0],sleeveEnd[1],wrist[0],wrist[1]);
  armSkin.addColorStop(0,'#e9b99b');
  armSkin.addColorStop(1,'#dfaa88');
  line(sleeveEnd,elbow,28,armSkin);
  line(elbow,wrist,24,armSkin);
  circle(elbow[0],elbow[1],13.5,'#e3ae90');
  // Clean tapered short sleeve covering shoulder cap (width 48 -> 40)
  const dx=sleeveEnd[0]-shoulder[0],dy=sleeveEnd[1]-shoulder[1];
  const len=Math.max(1,Math.hypot(dx,dy)),ux=-dy/len,uy=dx/len;
  const r0=24,r1=20;
  ctx.beginPath();
  ctx.moveTo(shoulder[0]-ux*r0,shoulder[1]-uy*r0);
  ctx.lineTo(shoulder[0]+ux*r0,shoulder[1]+uy*r0);
  ctx.lineTo(sleeveEnd[0]+ux*r1,sleeveEnd[1]+uy*r1);
  ctx.lineTo(sleeveEnd[0]-ux*r1,sleeveEnd[1]-uy*r1);
  ctx.closePath();
  ctx.fillStyle='#1e3a5f';
  ctx.fill();
  // Crisp Sky Blue sleeve cuff accent matching tapered width
  line([sleeveEnd[0]-ux*19,sleeveEnd[1]-uy*19],[sleeveEnd[0]+ux*19,sleeveEnd[1]+uy*19],4.5,'#0ea5e9');
}
function drawHand(hand,wrist){
  if(!hand){
    // Soft closed relaxed hand silhouette instead of a bare circle
    ellipse(wrist[0],wrist[1]+5,15,20,'#ecc0a3');
    ctx.beginPath();
    ctx.ellipse(wrist[0],wrist[1]+5,15,20,0,0,Math.PI*2);
    ctx.strokeStyle='#c69072';ctx.lineWidth=1.8;ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wrist[0]-7,wrist[1]-3);
    ctx.quadraticCurveTo(wrist[0]-15,wrist[1]+6,wrist[0]-8,wrist[1]+16);
    ctx.lineCap='round';ctx.strokeStyle='#c69072';ctx.lineWidth=2.4;ctx.stroke();
    return;
  }
  const w0=joint(hand,0);
  const m9=joint(hand,9);
  circle(w0[0],w0[1],12,'#e9b99b');
  // Smooth filled palm polygon [0,1,2,5,9,13,17]
  ctx.beginPath();
  [0,1,2,5,9,13,17].forEach((i,n)=>{const p=joint(hand,i);if(n)ctx.lineTo(...p);else ctx.moveTo(...p);});
  ctx.closePath();
  ctx.fillStyle='#ecc0a3';ctx.fill();
  ctx.strokeStyle='#c69072';ctx.lineWidth=1.8;ctx.stroke();
  // Inner palm depth crescent for depth separation
  const pc=lerpPt(w0,m9,0.52);
  const palmR=Math.max(7,Math.hypot(m9[0]-w0[0],m9[1]-w0[1])*0.34);
  ellipse(pc[0],pc[1],palmR,palmR*0.72,'rgba(165,105,76,0.16)');
  // Draw 4 main fingers first, then thumb last with stronger separation for fist signs
  const widths=[12.5,10.6,8.8];
  const ordered=[[fingers[1],'#c69072'],[fingers[2],'#c69072'],[fingers[3],'#c69072'],[fingers[4],'#c69072'],[fingers[0],'#b57b5c']];
  for(const [chain,outline] of ordered){
    for(let n=1;n<chain.length;n++){
      const a=joint(hand,chain[n-1]),b=joint(hand,chain[n]),w=widths[Math.min(n-1,2)];
      line(a,b,w+2.8,outline);
    }
    for(let n=1;n<chain.length;n++){
      const a=joint(hand,chain[n-1]),b=joint(hand,chain[n]),w=widths[Math.min(n-1,2)];
      line(a,b,w,'#f3cfb4');
    }
    // Articulated MCP/PIP/DIP joint creases & dorsal highlights for human-like hand clarity
    for(let n=1;n<chain.length-1;n++){
      const j=joint(hand,chain[n]),prev=joint(hand,chain[n-1]),next=joint(hand,chain[n+1]);
      const dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.max(1,Math.hypot(dx,dy));
      const nx=-dy/len*3.2,ny=dx/len*3.2;
      line([j[0]-nx,j[1]-ny],[j[0]+nx,j[1]+ny],1.6,'rgba(155,96,68,0.28)');
      circle(j[0],j[1]-1.2,2.1,'rgba(255,245,236,0.35)');
    }
    const tip=joint(hand,chain[chain.length-1]);
    circle(tip[0],tip[1],2.4,'rgba(255,255,255,0.28)');
  }
}
function updateTrail(side,wrist){
  const list=trails[side];
  const prev=list[list.length-1];
  if(!prev || Math.hypot(wrist[0]-prev[0],wrist[1]-prev[1])>=4){
    list.push([wrist[0],wrist[1]]);
    if(list.length>10)list.shift();
  }
}
function sideRgb(side){return side===0?'99,102,241':'14,165,233';}
function sideHex(side){return side===0?'#6366f1':'#0ea5e9';}
function drawMotionTrail(side){
  const list=trails[side];
  if(list.length<2)return;
  const start=list[0],end=list[list.length-1];
  if(Math.hypot(end[0]-start[0],end[1]-start[1])<18)return;
  const rgb=sideRgb(side);
  ctx.save();
  ctx.lineCap='round';
  const segs=list.length-1;
  for(let i=1;i<list.length;i++){
    const frac=i/segs;
    ctx.strokeStyle='rgba('+rgb+','+(0.12+0.66*frac).toFixed(2)+')';
    ctx.lineWidth=1.8+3.7*frac;
    ctx.beginPath();
    ctx.moveTo(list[i-1][0],list[i-1][1]);
    ctx.lineTo(list[i][0],list[i][1]);
    ctx.stroke();
  }
  const prev=list[list.length-2],ang=Math.atan2(end[1]-prev[1],end[0]-prev[0]);
  ctx.fillStyle='rgba('+rgb+',0.88)';
  ctx.beginPath();
  ctx.moveTo(end[0]+Math.cos(ang)*11,end[1]+Math.sin(ang)*11);
  ctx.lineTo(end[0]+Math.cos(ang+2.5)*11,end[1]+Math.sin(ang+2.5)*11);
  ctx.lineTo(end[0]+Math.cos(ang-2.5)*11,end[1]+Math.sin(ang-2.5)*11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function drawHandSkeleton(hand,side){
  if(!hand)return;
  const rgb=sideRgb(side),hex=sideHex(side);
  for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){
    for(let n=1;n<chain.length;n++){
      line(joint(hand,chain[n-1]),joint(hand,chain[n]),2.0,'rgba('+rgb+',0.78)');
    }
  }
  const tips=[4,8,12,16,20];
  for(let i=0;i<21;i++){
    const p=joint(hand,i);
    if(tips.includes(i)){
      circle(p[0],p[1],5.4,'rgba('+rgb+',0.28)');
      circle(p[0],p[1],2.8,'#ffffff',hex,1.5);
    }else{
      circle(p[0],p[1],i===0?3.5:2.2,'#ffffff',hex,1.2);
    }
  }
}
function draw(){
  const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,1.75);
  if(!width||!height)return;
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  }
  const now=typeof performance!=='undefined'?performance.now():Date.now();
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  const baseScale=Math.min(canvas.width/1000,canvas.height/1000);
  const scale=zoomMode?baseScale*1.35:baseScale;
  const focusY=zoomMode?460:500;
  ctx.setTransform(scale,0,0,scale,canvas.width/2-500*scale,canvas.height/2-focusY*scale);
  const [pose,left,right,face]=sample();
  const breath=Math.sin(now/1400)*2.5;
  const rawShL=joint(pose,0),rawShR=joint(pose,1);
  const shL=[rawShL[0],rawShL[1]+breath],shR=[rawShR[0],rawShR[1]+breath];
  const cx=(shL[0]+shR[0])/2,cy=(shL[1]+shR[1])/2;
  drawBackdrop(cx,cy);
  drawTorso(shL,shR);
  drawHead(cx,cy+breath*0.35,face,now);
  const wrL=left?joint(left,0):joint(pose,4);
  const wrR=right?joint(right,0):joint(pose,5);
  const actualWrists=[wrL,wrR];
  const shoulders=[shL,shR];
  for(let side=0;side<2;side++){
    const sh=shoulders[side],el=joint(pose,2+side),wr=actualWrists[side];
    drawArm(sh,el,wr);
    if(showSkeleton && playing)updateTrail(side,wr);
  }
  if(showSkeleton){
    drawMotionTrail(0);drawMotionTrail(1);
  }
  drawHand(left,wrL);
  drawHand(right,wrR);
  if(showSkeleton){
    drawHandSkeleton(left,0);drawHandSkeleton(right,1);
  }
}
function loop(now){
  tick=0;
  if(!playing)return;
  elapsed+=previous===null?0:Math.min(150,now-previous)*speed;previous=now;
  const span=transition+clips[index].durationMs+(index===clips.length-1?transition:0);
  if(elapsed>=span){
    elapsed-=span;index++;trails=[[],[]];
    if(index===clips.length){
      if(loopMode){
        index=0;elapsed=0;lastEmittedProgress=0;
        send('TOKEN_CHANGE');send('PROGRESS',{progress:0});
      }else{
        playing=false;draw();lastEmittedProgress=1;send('PROGRESS',{progress:1});send('SEQUENCE_COMPLETE');return;
      }
    }else{
      send('TOKEN_CHANGE');
    }
  }
  if(!lastProgressEmit || now-lastProgressEmit>=100){
    const p=computeProgress();
    if(Math.abs(p-lastEmittedProgress)>=0.015 || p===0 || p===1){
      lastProgressEmit=now;
      lastEmittedProgress=p;
      send('PROGRESS',{progress:p});
    }
  }
  draw();tick=requestAnimationFrame(loop);
}
function pause(){playing=false;cancelAnimationFrame(tick);tick=0;previous=null;}
function resume(){if(!playing && index<clips.length){playing=true;previous=null;tick=requestAnimationFrame(loop);}}
function seekToken(i){index=Math.min(Math.max(0,clips.length-1),Math.max(0,i));elapsed=0;previous=null;trails=[[],[]];draw();send('TOKEN_CHANGE');const p=computeProgress();lastEmittedProgress=p;send('PROGRESS',{progress:p});}
function seekProgress(ratio){
  if(!clips.length)return;
  const r=Math.max(0,Math.min(1,Number(ratio)||0));
  const total=totalSpanMs();
  let targetMs=Math.min(total-1,r*total);
  let i=0;
  for(;i<clips.length-1;i++){
    const span=transition+clips[i].durationMs;
    if(targetMs<span)break;
    targetMs-=span;
  }
  index=i;elapsed=Math.max(0,targetMs);previous=null;trails=[[],[]];
  draw();send('TOKEN_CHANGE');lastEmittedProgress=r;send('PROGRESS',{progress:r});
}
function setSpeed(value){if([0.25,0.5,0.75,1].includes(value))speed=value;}
function setSkeleton(enabled){showSkeleton=Boolean(enabled);if(!showSkeleton)trails=[[],[]];draw();}
function setLoop(enabled){loopMode=Boolean(enabled);}
function setZoom(enabled){zoomMode=Boolean(enabled);draw();}
function stabilizeClip(rawClip){
  const rawKf=Array.isArray(rawClip&&rawClip.keyframes)?rawClip.keyframes:[];
  const kf=rawKf.map((f)=>[f[0]?f[0].slice():rest[0].slice(),f[1]?f[1].slice():null,f[2]?f[2].slice():null,f[3]?f[3].slice():[350,60,500]]);
  const n=kf.length;
  if(!n)return Object.assign({},rawClip,{durationMs:1450,keyframes:kf});
  const countValid=(k)=>kf.reduce((c,f)=>c+(f[k]?1:0),0);
  let cntL=countValid(1),cntR=countValid(2);
  if(cntL<=2 && cntR>=6){for(let i=0;i<n;i++)kf[i][1]=null;cntL=0;}
  if(cntR<=2 && cntL>=6){for(let i=0;i<n;i++)kf[i][2]=null;cntR=0;}
  for(const k of [1,2]){
    let lastValid=-1;
    for(let i=0;i<n;i++){
      if(kf[i][k]){
        if(lastValid>=0 && i-lastValid>1 && i-lastValid<=6){
          const a=kf[lastValid][k],b=kf[i][k],span=i-lastValid;
          for(let j=lastValid+1;j<i;j++){
            const t=(j-lastValid)/span;
            kf[j][k]=a.map((v,idx)=>mix(v,b[idx],t));
          }
        }
        lastValid=i;
      }
    }
  }
  const restPose=rest[0];
  for(let i=0;i<n;i++){
    const p=kf[i][0];
    for(const [k,elX,wrX] of [[1,4,8],[2,6,10]]){
      if(kf[i][k]){
        p[wrX]=kf[i][k][0];p[wrX+1]=kf[i][k][1];
      }else if((k===1&&cntL===0)||(k===2&&cntR===0)){
        p[elX]=mix(p[elX],restPose[elX],0.8);
        p[elX+1]=mix(p[elX+1],restPose[elX+1],0.8);
        p[wrX]=mix(p[wrX],restPose[wrX],0.8);
        p[wrX+1]=mix(p[wrX+1],restPose[wrX+1],0.8);
      }
    }
  }
  const durationMs=Math.max(1650,Math.min(2800,Math.round((rawClip.durationMs||1400)*1.15)));
  return Object.assign({},rawClip,{durationMs,keyframes:kf});
}
function playSequence(payload){
  pause();clips=(payload.sequence||[]).map(stabilizeClip);setSpeed(payload.speed);
  if(typeof payload.showSkeleton==='boolean')showSkeleton=payload.showSkeleton;
  if(typeof payload.loop==='boolean')loopMode=payload.loop;
  if(typeof payload.zoom==='boolean')zoomMode=payload.zoom;
  trails=[[],[]];lastEmittedProgress=-1;
  if(!clips.length){draw();return;}
  seekToken(payload.startIndex||0);if(payload.playing)resume();
}
window.avatar={playSequence,seekToken,seekProgress,setSpeed,setSkeleton,setLoop,setZoom,pause,resume};
window.addEventListener('resize',draw);window.addEventListener('pagehide',pause);draw();
</script></body></html>`;
