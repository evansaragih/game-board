import { useEffect, useRef, useState, useCallback } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const GRAVITY      = 0.04;   // near-zero — ball floats horizontally
const BOUNCE_WALL  = 0.90;   // top/bottom wall bounce
const BALL_RADIUS  = 15;
const RACKET_RX    = 30;     // racket head X semi-axis
const RACKET_RY    = 34;     // racket head Y semi-axis
const HANDLE_LEN   = 58;
const HANDLE_W     = 13;
const MIN_HIT_SPD  = 7;
const MAX_BALL_SPD = 28;
const RESET_MS     = 2600;
const SMOOTH_POS   = 0.30;
const SMOOTH_ANG   = 0.22;
const MAX_LIVES    = 10;
const HIT_COOLDOWN = 130;
const MAX_SETS     = 3;
const HUD_H        = 115;    // pixels reserved for HUD at top

// ─────────────────────────────────────────────────────────────────────────────
// Colors — fun neon arcade style
// ─────────────────────────────────────────────────────────────────────────────
const C = {
  bg0: "#12005e", bg1: "#1a0070", bg2: "#0e0050",
  ball: "#ffe600", ballHi: "rgba(255,255,200,0.85)", ballGlow: "rgba(255,230,0,0.55)",
  net: "rgba(200,160,255,0.8)", netShadow: "rgba(180,140,255,0.5)",
  p1: "#00f0ff", p1Glow: "rgba(0,240,255,0.5)",
  p2: "#ff2d78", p2Glow: "rgba(255,45,120,0.5)",
  hudBg: "rgba(10,0,50,0.92)", hudBorder: "rgba(140,100,255,0.5)",
  liveFill1: "#00f0ff", liveFill2: "#ff2d78",
  liveEmpty: "rgba(120,80,200,0.25)",
  traj: "rgba(255,230,0,0.7)", landMark: "rgba(255,230,0,0.95)",
  scanline: "rgba(0,0,0,0.015)", vignette: "rgba(0,0,0,0.28)",
};

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
interface Ball { x:number; y:number; vx:number; vy:number; lastHitAt:number; }
interface BarPaddle {
  x:number; y:number; angle:number;
  targetX:number; targetY:number; targetAngle:number;
  prevX:number; prevY:number; active:boolean;
}
interface GameState {
  ball:Ball; p1:BarPaddle; p2:BarPaddle;
  lives:{ p1:number; p2:number };
  spawnVX:number; spawnVY:number;
  resetting:boolean; resetStart:number; lastLoser:1|2|null;
  running:boolean;
}
type Phase = "loading"|"running"|"set_over"|"final_round"|"match_over"|"error";
interface PlayerNames { p1:string; p2:string; }

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function loadScript(src:string):Promise<void> {
  return new Promise((res,rej)=>{
    if(document.querySelector(`script[src="${src}"]`)){res();return;}
    const el=document.createElement("script");
    el.src=src; el.crossOrigin="anonymous";
    el.onload=()=>res(); el.onerror=()=>rej(new Error(`Failed: ${src}`));
    document.head.appendChild(el);
  });
}
function makePaddle():BarPaddle {
  return{x:0,y:0,angle:0,targetX:0,targetY:0,targetAngle:0,prevX:0,prevY:0,active:false};
}
function genSpawn(_W:number,_H:number):{vx:number;vy:number} {
  // Ball travels mostly horizontal; small random vertical component
  const dir=Math.random()>0.5?1:-1;
  return{ vx:dir*(8+Math.random()*4), vy:(Math.random()-0.5)*5 };
}
function spawnCenter(W:number,H:number):{x:number;y:number} {
  return{ x:W/2, y:HUD_H+(H-HUD_H)/2 };
}
function predictPath(sx:number,sy:number,vx:number,vy:number,W:number,H:number) {
  const pts:{x:number;y:number}[]=[];
  let x=sx,y=sy,pvx=vx,pvy=vy,landing:{x:number;y:number}|null=null;
  for(let i=0;i<500;i++){
    pvy+=GRAVITY; x+=pvx; y+=pvy;
    // top/bottom bounce
    if(y-BALL_RADIUS<HUD_H){y=HUD_H+BALL_RADIUS;pvy=Math.abs(pvy)*BOUNCE_WALL;}
    if(y+BALL_RADIUS>H){y=H-BALL_RADIUS;pvy=-Math.abs(pvy)*BOUNCE_WALL;}
    // left/right = exit
    if(x-BALL_RADIUS<0){landing={x:BALL_RADIUS,y};break;}
    if(x+BALL_RADIUS>W){landing={x:W-BALL_RADIUS,y};break;}
    if(i%4===0)pts.push({x,y});
  }
  return{pts,landing};
}

// ─────────────────────────────────────────────────────────────────────────────
// Racket (ellipse) × ball collision
// ─────────────────────────────────────────────────────────────────────────────
function racketCollision(bx:number,by:number,px:number,py:number,angle:number) {
  const ex=RACKET_RX+BALL_RADIUS+4, ey=RACKET_RY+BALL_RADIUS+4;
  const cos=Math.cos(-angle), sin=Math.sin(-angle);
  const dx=bx-px, dy=by-py;
  const lx=cos*dx-sin*dy, ly=sin*dx+cos*dy;
  const ev=(lx/ex)**2+(ly/ey)**2;
  if(ev>=1)return{hit:false,nx:0,ny:0,depth:0};
  // gradient of ellipse equation → outward normal in local space
  const gnx=lx/(ex*ex), gny=ly/(ey*ey);
  const glen=Math.sqrt(gnx*gnx+gny*gny)||0.001;
  const nlx=gnx/glen, nly=gny/glen;
  const cf=Math.cos(angle), sf=Math.sin(angle);
  const depth=(1-Math.sqrt(ev))*Math.min(ex,ey)+2;
  return{hit:true,nx:cf*nlx-sf*nly,ny:sf*nlx+cf*nly,depth};
}

// ─────────────────────────────────────────────────────────────────────────────
// Canvas drawing
// ─────────────────────────────────────────────────────────────────────────────
function drawBg(ctx:CanvasRenderingContext2D,W:number,H:number,ballX:number){
  const fieldH=H-HUD_H;

  // ── Base fill ──
  ctx.fillStyle="#1a0070"; ctx.fillRect(0,0,W,HUD_H);
  const floor=ctx.createLinearGradient(0,HUD_H,0,H);
  floor.addColorStop(0,"#2e1fa0"); floor.addColorStop(0.5,"#251888"); floor.addColorStop(1,"#1c1070");
  ctx.fillStyle=floor; ctx.fillRect(0,HUD_H,W,fieldH);

  // ── P1 left tint (cyan) ──
  const p1t=ctx.createLinearGradient(0,0,W*0.45,0);
  p1t.addColorStop(0,"rgba(0,240,255,0.16)"); p1t.addColorStop(1,"transparent");
  ctx.fillStyle=p1t; ctx.fillRect(0,HUD_H,W/2,fieldH);

  // ── P2 right tint (pink) ──
  const p2t=ctx.createLinearGradient(W,0,W*0.55,0);
  p2t.addColorStop(0,"rgba(255,45,120,0.16)"); p2t.addColorStop(1,"transparent");
  ctx.fillStyle=p2t; ctx.fillRect(W/2,HUD_H,W/2,fieldH);

  // ── Danger zone glow: left wall (P1 defense) ──
  const leftDanger=Math.max(0,1-ballX/(W*0.28));
  if(leftDanger>0){
    const lg=ctx.createLinearGradient(0,0,W*0.28,0);
    lg.addColorStop(0,`rgba(0,240,255,${leftDanger*0.3})`); lg.addColorStop(1,"transparent");
    ctx.fillStyle=lg; ctx.fillRect(0,HUD_H,W*0.28,fieldH);
    ctx.fillStyle=`rgba(0,240,255,${leftDanger*0.7})`;
    ctx.fillRect(0,HUD_H,4,fieldH);
  }
  // ── Danger zone glow: right wall (P2 defense) ──
  const rightDanger=Math.max(0,1-(W-ballX)/(W*0.28));
  if(rightDanger>0){
    const rg=ctx.createLinearGradient(W,0,W*0.72,0);
    rg.addColorStop(0,`rgba(255,45,120,${rightDanger*0.3})`); rg.addColorStop(1,"transparent");
    ctx.fillStyle=rg; ctx.fillRect(W*0.72,HUD_H,W*0.28,fieldH);
    ctx.fillStyle=`rgba(255,45,120,${rightDanger*0.7})`;
    ctx.fillRect(W-4,HUD_H,4,fieldH);
  }

  // ── Boundary lines: top and bottom of play field ──
  ctx.save();
  ctx.strokeStyle="rgba(255,255,255,0.55)"; ctx.lineWidth=2.5;
  ctx.shadowColor="rgba(255,255,255,0.35)"; ctx.shadowBlur=6;
  ctx.beginPath(); ctx.moveTo(0,HUD_H+2); ctx.lineTo(W,HUD_H+2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,H-2); ctx.lineTo(W,H-2); ctx.stroke();
  ctx.shadowBlur=0;

  // ── Center dashed vertical reference ──
  ctx.strokeStyle="rgba(255,255,255,0.15)"; ctx.lineWidth=1.5;
  ctx.setLineDash([18,10]);
  ctx.beginPath(); ctx.moveTo(W/2,HUD_H); ctx.lineTo(W/2,H); ctx.stroke();
  ctx.setLineDash([]);

  // ── Left/right OUT markers (small bracket on each wall) ──
  const bH=32;
  [[6,HUD_H+20],[6,H-20-bH]].forEach(([x,y])=>{
    ctx.strokeStyle=`rgba(0,240,255,${0.3+leftDanger*0.5})`; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(x+bH,y); ctx.lineTo(x,y); ctx.lineTo(x,y+bH); ctx.stroke();
  });
  [[W-6,HUD_H+20],[W-6,H-20-bH]].forEach(([x,y])=>{
    ctx.strokeStyle=`rgba(255,45,120,${0.3+rightDanger*0.5})`; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(x-bH,y); ctx.lineTo(x,y); ctx.lineTo(x,y+bH); ctx.stroke();
  });
  ctx.restore();

  // ── Subtle star specks ──
  ctx.globalAlpha=0.3;
  for(let i=0;i<50;i++){
    const sx=((i*137+17)%W), sy=HUD_H+((i*71+31)%fieldH);
    ctx.fillStyle=i%3===0?"#00f0ff":i%3===1?"#ff2d78":"#fff";
    ctx.fillRect(sx,sy,i%7===0?2:1,i%7===0?2:1);
  }
  ctx.globalAlpha=1;
}

function rrect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}

function drawRacket(ctx:CanvasRenderingContext2D,p:BarPaddle,color:string,_glow:string,label:string){
  if(!p.active)return;
  const RX=RACKET_RX, RY=RACKET_RY;

  ctx.save();
  ctx.translate(p.x,p.y);
  ctx.rotate(p.angle);

  // ── Outer glow halo ──
  ctx.save();
  const haloG=ctx.createRadialGradient(0,0,RY*0.5,0,0,RY+28);
  haloG.addColorStop(0,color+"55"); haloG.addColorStop(1,"transparent");
  ctx.fillStyle=haloG; ctx.shadowColor=color; ctx.shadowBlur=30;
  ctx.beginPath(); ctx.ellipse(0,0,RX+28,RY+28,0,0,Math.PI*2); ctx.fill();
  ctx.restore();

  // ── Handle shaft ──
  ctx.save();
  const hg=ctx.createLinearGradient(-HANDLE_W/2,0,HANDLE_W/2,0);
  hg.addColorStop(0,"#3d1200"); hg.addColorStop(0.45,"#8b3500"); hg.addColorStop(0.55,"#a04010"); hg.addColorStop(1,"#3d1200");
  ctx.fillStyle=hg; ctx.shadowColor="rgba(0,0,0,.6)"; ctx.shadowBlur=4;
  rrect(ctx,-HANDLE_W/2,RY-3,HANDLE_W,HANDLE_LEN,5); ctx.fill();

  // Grip wrap stripes
  ctx.strokeStyle=color; ctx.lineWidth=2; ctx.globalAlpha=0.5;
  for(let y=RY+8;y<RY+HANDLE_LEN-4;y+=7){
    ctx.beginPath(); ctx.moveTo(-HANDLE_W/2+2,y); ctx.lineTo(HANDLE_W/2-2,y); ctx.stroke();
  }
  ctx.globalAlpha=1;

  // End cap
  ctx.shadowColor=color; ctx.shadowBlur=8;
  const capG=ctx.createLinearGradient(0,RY+HANDLE_LEN-2,0,RY+HANDLE_LEN+10);
  capG.addColorStop(0,color+"cc"); capG.addColorStop(1,color+"44");
  ctx.fillStyle=capG; rrect(ctx,-HANDLE_W/2-2,RY+HANDLE_LEN-2,HANDLE_W+4,12,6); ctx.fill();
  ctx.restore();

  // ── Throat ──
  ctx.save();
  ctx.fillStyle="#5a1e00";
  ctx.beginPath();
  ctx.moveTo(-7,RY-3); ctx.quadraticCurveTo(-11,RY-16,-5,RY-26);
  ctx.lineTo(5,RY-26); ctx.quadraticCurveTo(11,RY-16,7,RY-3); ctx.closePath(); ctx.fill();
  ctx.restore();

  // ── Frame ring ──
  ctx.save();
  ctx.shadowColor=color; ctx.shadowBlur=20;
  ctx.strokeStyle="#6a1500"; ctx.lineWidth=11;
  ctx.beginPath(); ctx.ellipse(0,0,RX,RY,0,0,Math.PI*2); ctx.stroke();
  ctx.shadowBlur=0;
  ctx.strokeStyle="#c03500"; ctx.lineWidth=5;
  ctx.beginPath(); ctx.ellipse(0,0,RX,RY,0,0,Math.PI*2); ctx.stroke();
  ctx.strokeStyle="rgba(255,130,70,0.55)"; ctx.lineWidth=2;
  ctx.beginPath(); ctx.ellipse(0,0,RX-4,RY-4,0,0,Math.PI*2); ctx.stroke();
  ctx.restore();

  // ── String bed ──
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0,0,RX-5,RY-5,0,0,Math.PI*2); ctx.clip();
  ctx.fillStyle="rgba(255,220,190,0.12)"; ctx.fillRect(-RX,-RY,RX*2,RY*2);
  ctx.strokeStyle="rgba(255,200,160,0.52)"; ctx.lineWidth=1;
  const step=7;
  for(let x=-RX+3;x<=RX-3;x+=step){ ctx.beginPath(); ctx.moveTo(x,-RY); ctx.lineTo(x,RY); ctx.stroke(); }
  for(let y=-RY+3;y<=RY-3;y+=step){ ctx.beginPath(); ctx.moveTo(-RX,y); ctx.lineTo(RX,y); ctx.stroke(); }
  ctx.restore();

  ctx.restore(); // pop translate+rotate

  // Label above racket head
  ctx.font="bold 12px 'Special Elite',monospace"; ctx.fillStyle=color; ctx.textAlign="center";
  ctx.shadowColor=color; ctx.shadowBlur=10;
  ctx.fillText(label,p.x,p.y-RY-20); ctx.shadowBlur=0;
}

function drawBall(ctx:CanvasRenderingContext2D,b:Ball,alpha=1){
  ctx.save(); ctx.globalAlpha=alpha;
  const halo=ctx.createRadialGradient(b.x,b.y,0,b.x,b.y,BALL_RADIUS*3.5);
  halo.addColorStop(0,C.ballGlow); halo.addColorStop(1,"transparent");
  ctx.fillStyle=halo; ctx.beginPath(); ctx.arc(b.x,b.y,BALL_RADIUS*3.5,0,Math.PI*2); ctx.fill();
  const sp=ctx.createRadialGradient(b.x-BALL_RADIUS*.3,b.y-BALL_RADIUS*.35,BALL_RADIUS*.08,b.x,b.y,BALL_RADIUS);
  sp.addColorStop(0,"#fff8a0"); sp.addColorStop(.5,C.ball); sp.addColorStop(1,"#cc9900");
  ctx.save(); ctx.shadowColor="rgba(255,230,0,.7)"; ctx.shadowBlur=18;
  ctx.fillStyle=sp; ctx.beginPath(); ctx.arc(b.x,b.y,BALL_RADIUS,0,Math.PI*2); ctx.fill(); ctx.restore();
  ctx.fillStyle=C.ballHi; ctx.beginPath();
  ctx.arc(b.x-BALL_RADIUS*.3,b.y-BALL_RADIUS*.35,BALL_RADIUS*.38,0,Math.PI*2); ctx.fill();
  ctx.restore();
}

function drawSpawnIndicator(ctx:CanvasRenderingContext2D,W:number,H:number,gs:GameState,now:number){
  const ctr=spawnCenter(W,H);
  const{pts,landing}=predictPath(ctr.x,ctr.y,gs.spawnVX,gs.spawnVY,W,H);
  const blink=0.5+0.4*Math.sin((now/280)*Math.PI*2);
  ctx.save();
  for(let i=0;i<pts.length;i+=2){
    const a=(1-i/pts.length)*blink*.8;
    ctx.globalAlpha=a; ctx.fillStyle=C.traj;
    const r=3.5-2.5*(i/pts.length);
    ctx.beginPath(); ctx.arc(pts[i].x,pts[i].y,Math.max(1,r),0,Math.PI*2); ctx.fill();
  }
  ctx.restore();
  // Arrow showing initial direction
  const ang=Math.atan2(gs.spawnVY,gs.spawnVX);
  const ax=ctr.x+Math.cos(ang)*60, ay=ctr.y+Math.sin(ang)*60;
  ctx.save(); ctx.globalAlpha=.8+.18*Math.sin((now/200)*Math.PI*2);
  ctx.strokeStyle="rgba(255,230,0,.9)"; ctx.lineWidth=2.5; ctx.setLineDash([6,4]);
  ctx.beginPath(); ctx.moveTo(ctr.x,ctr.y); ctx.lineTo(ax,ay); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle="rgba(255,230,0,.9)";
  ctx.save(); ctx.translate(ax,ay); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(-6,-6); ctx.lineTo(-6,6); ctx.closePath(); ctx.fill();
  ctx.restore(); ctx.restore();
  // Landing marker on left/right wall
  if(landing){
    const p=.6+.35*Math.sin((now/350)*Math.PI*2);
    const isLeft=landing.x<=BALL_RADIUS+2;
    const wallX=isLeft?20:W-20;
    const col=isLeft?"rgba(0,240,255,.9)":"rgba(255,45,120,.9)";
    ctx.save(); ctx.globalAlpha=p;
    ctx.strokeStyle=col; ctx.lineWidth=3; ctx.shadowColor=col; ctx.shadowBlur=12;
    ctx.beginPath(); ctx.arc(wallX,landing.y,18+6*p,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle=col; ctx.beginPath(); ctx.arc(wallX,landing.y,6,0,Math.PI*2); ctx.fill();
    ctx.font="bold 11px 'Special Elite',monospace"; ctx.fillStyle=col;
    ctx.textAlign=isLeft?"left":"right";
    ctx.shadowBlur=0;
    ctx.fillText(isLeft?"→ OUT":"OUT ←",isLeft?wallX+26:wallX-26,landing.y+4);
    ctx.restore();
  }
}

function drawHUD(
  ctx:CanvasRenderingContext2D, W:number,
  lives:{p1:number;p2:number},
  sets:{p1:number;p2:number},
  setNum:number,
  names:PlayerNames,
){
  const nx=W/2, hudH=115;
  // HUD background — solid dark strip so text is always readable
  ctx.fillStyle="rgba(8,0,40,0.96)"; ctx.fillRect(0,0,W,hudH);
  // Bottom border of HUD — bright so it clearly separates from court
  ctx.strokeStyle="rgba(160,120,255,0.8)"; ctx.lineWidth=2;
  ctx.shadowColor="rgba(160,120,255,0.6)"; ctx.shadowBlur=8;
  ctx.beginPath(); ctx.moveTo(0,hudH); ctx.lineTo(W,hudH); ctx.stroke();
  ctx.shadowBlur=0;
  // Center divider
  ctx.fillStyle="rgba(160,120,255,0.35)"; ctx.fillRect(nx-1,8,2,hudH-16);

  // Player labels
  ctx.font="bold 13px 'Special Elite',monospace";
  ctx.textAlign="center";
  ctx.fillStyle=C.p1; ctx.shadowColor=C.p1; ctx.shadowBlur=10;
  ctx.fillText(names.p1.toUpperCase(),nx/2,26);
  ctx.fillStyle=C.p2; ctx.shadowColor=C.p2; ctx.shadowBlur=10;
  ctx.fillText(names.p2.toUpperCase(),nx+nx/2,26);
  ctx.shadowBlur=0;

  // Lives count
  ctx.font="bold 20px 'Playfair Display',Georgia,serif";
  ctx.fillStyle="#fff"; ctx.textAlign="center";
  ctx.fillText(`♥ × ${lives.p1}`,nx/2,52);
  ctx.fillText(`♥ × ${lives.p2}`,nx+nx/2,52);

  // Lives dots
  const dotR=5, gap=13, totalW=(MAX_LIVES-1)*gap, dotsY=82;
  const p1sx=nx/2-totalW/2;
  for(let i=0;i<MAX_LIVES;i++){
    const alive=i<lives.p1;
    ctx.save();
    if(alive){ctx.shadowColor=C.liveFill1;ctx.shadowBlur=9;ctx.fillStyle=C.liveFill1;}
    else{ctx.fillStyle=C.liveEmpty;}
    ctx.beginPath(); ctx.arc(p1sx+i*gap,dotsY,dotR,0,Math.PI*2); ctx.fill();
    if(alive){ctx.globalAlpha=.4;ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(p1sx+i*gap-2,dotsY-2,dotR*.38,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  const p2sx=nx+nx/2-totalW/2;
  for(let i=0;i<MAX_LIVES;i++){
    const alive=i<lives.p2;
    ctx.save();
    if(alive){ctx.shadowColor=C.liveFill2;ctx.shadowBlur=9;ctx.fillStyle=C.liveFill2;}
    else{ctx.fillStyle=C.liveEmpty;}
    ctx.beginPath(); ctx.arc(p2sx+i*gap,dotsY,dotR,0,Math.PI*2); ctx.fill();
    if(alive){ctx.globalAlpha=.4;ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(p2sx+i*gap-2,dotsY-2,dotR*.38,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }

  // Center: set info
  ctx.save();
  ctx.font="bold 11px 'Special Elite',monospace";
  ctx.fillStyle="rgba(180,160,255,.8)"; ctx.textAlign="center";
  ctx.fillText(`SET ${setNum} OF ${MAX_SETS}`,nx,22);
  const sdotR=6, sdotGap=18;
  const p1WinX=nx-sdotGap-sdotR, p2WinX=nx+sdotGap+sdotR;
  for(let s=0;s<2;s++){
    ctx.fillStyle=s<sets.p1?"#00f0ff":"rgba(80,60,160,.2)";
    ctx.shadowColor=s<sets.p1?"#00f0ff":"transparent"; ctx.shadowBlur=s<sets.p1?10:0;
    ctx.beginPath(); ctx.arc(p1WinX-s*sdotGap,44,sdotR,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=s<sets.p2?"#ff2d78":"rgba(80,60,160,.2)";
    ctx.shadowColor=s<sets.p2?"#ff2d78":"transparent"; ctx.shadowBlur=s<sets.p2?10:0;
    ctx.beginPath(); ctx.arc(p2WinX+s*sdotGap,44,sdotR,0,Math.PI*2); ctx.fill();
  }
  ctx.shadowBlur=0;
  ctx.font="bold 12px 'Playfair Display',Georgia,serif";
  ctx.fillStyle="rgba(180,160,255,.55)"; ctx.textAlign="center";
  ctx.fillText("VS",nx,76);
  ctx.restore();
}

function drawCountdown(ctx:CanvasRenderingContext2D,W:number,H:number,remaining:number,loser:1|2|null,names:PlayerNames){
  if(loser!==null){
    const name=loser===1?names.p1:names.p2;
    const col=loser===1?"rgba(255,45,120,.85)":"rgba(0,240,255,.85)";
    ctx.save(); ctx.font="bold 28px 'Playfair Display',Georgia,serif";
    ctx.fillStyle=col; ctx.textAlign="center";
    ctx.shadowColor=col; ctx.shadowBlur=18;
    ctx.fillText(`— ${name} loses a life! —`,W/2,H/2-68); ctx.restore();
  }
  if(remaining>0){
    ctx.save(); ctx.font="bold 140px 'Playfair Display',Georgia,serif";
    ctx.fillStyle="rgba(255,230,0,.15)"; ctx.textAlign="center";
    ctx.shadowColor="rgba(255,230,0,.4)"; ctx.shadowBlur=40;
    ctx.fillText(String(remaining),W/2,H/2+65); ctx.restore();
  }
}

function drawCRT(ctx:CanvasRenderingContext2D,W:number,H:number){
  for(let y=0;y<H;y+=4){ctx.fillStyle=C.scanline;ctx.fillRect(0,y,W,2);}
  const v=ctx.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.88);
  v.addColorStop(0,"transparent"); v.addColorStop(1,C.vignette);
  ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
}

// ─────────────────────────────────────────────────────────────────────────────
// Overlay React components
// ─────────────────────────────────────────────────────────────────────────────
function SetOverOverlay({
  setWinner, sets, setNum, onContinue, names
}:{setWinner:1|2; sets:{p1:number;p2:number}; setNum:number; onContinue:()=>void; names:PlayerNames}){
  const winColor=setWinner===1?C.p1:C.p2;
  const winName=setWinner===1?names.p1:names.p2;
  const nextSet=setNum+1;
  const isFinal=sets.p1===1&&sets.p2===1;
  const isMatchOver=sets.p1>=2||sets.p2>=2;
  return(
    <div style={{...fullOverlay,background:"rgba(6,4,18,.92)"}}>
      <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}} @keyframes confetti{0%{opacity:0;transform:scale(0) rotate(0deg)}50%{opacity:1}100%{opacity:0;transform:scale(1.5) rotate(360deg)}}`}</style>
      {/* Confetti dots */}
      {[...Array(12)].map((_,i)=>(
        <div key={i} style={{
          position:"absolute",
          left:`${10+i*7}%`,top:`${15+((i*37)%50)}%`,
          width:8,height:8,borderRadius:"50%",
          background:i%2===0?C.p1:i%3===0?C.p2:"#ffe600",
          animation:`confetti ${1.5+(i%4)*0.4}s ease ${(i*0.12)}s infinite`,
          pointerEvents:"none",
        }}/>
      ))}
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:20,animation:"fadeUp .5s ease both",position:"relative",zIndex:2}}>
        <p style={{...mono,color:"rgba(180,160,255,.7)",letterSpacing:"0.5em",fontSize:12,margin:0}}>
          SET {setNum} COMPLETE
        </p>
        <div style={{fontSize:48}}>🏆</div>
        <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:"clamp(40px,7vw,72px)",fontWeight:900,fontStyle:"italic",
          color:winColor,textShadow:`0 0 40px ${winColor}, 0 0 80px ${winColor}55`,lineHeight:1.1,margin:0}}>
          {winName}
        </div>
        <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:26,color:"#fff",fontWeight:700}}>
          wins Set {setNum}!
        </div>
        <div style={{display:"flex",gap:32,alignItems:"center",margin:"12px 0"}}>
          <SetScore player={names.p1} wins={sets.p1} color={C.p1}/>
          <span style={{...mono,color:"rgba(180,160,255,.5)",fontSize:16}}>SETS WON</span>
          <SetScore player={names.p2} wins={sets.p2} color={C.p2} reverse/>
        </div>
        {isFinal?(
          <div style={{...mono,color:"rgba(255,230,0,.9)",fontSize:14,letterSpacing:"0.25em",
            padding:"12px 28px",border:"1px solid rgba(255,230,0,.4)",borderRadius:8,
            background:"rgba(255,230,0,.06)",boxShadow:"0 0 30px rgba(255,230,0,.15)"}}>
            ⚡ IT'S TIED — FINAL ROUND INCOMING ⚡
          </div>
        ):(
          <div style={{...mono,color:"rgba(180,160,255,.6)",fontSize:13,letterSpacing:"0.15em"}}>
            {isMatchOver ? "Match decided!" : `Set ${nextSet} begins next`}
          </div>
        )}
        <button onClick={onContinue} style={{
          ...funBtn,
          borderColor:isFinal?"rgba(255,230,0,.7)":winColor,
          color:isFinal?"rgba(255,230,0,.9)":winColor,
          border:`2px solid ${isFinal?"rgba(255,230,0,.7)":winColor}`,
          background:isFinal?"rgba(255,230,0,.07)":"rgba(0,240,255,.06)",
          boxShadow:isFinal?`0 0 30px rgba(255,230,0,.2)`:`0 0 30px ${winColor}33`,
          marginTop:8,fontSize:15,
        }}>
          {isFinal?"⚡ Proceed to Final Round":"Continue →"}
        </button>
      </div>
    </div>
  );
}

function SetScore({player,wins,color,reverse=false}:{player:string;wins:number;color:string;reverse?:boolean}){
  const dots=[0,1].map(i=>(
    <div key={i} style={{width:14,height:14,borderRadius:"50%",
      background:i<wins?color:"rgba(80,60,160,.2)",
      boxShadow:i<wins?`0 0 12px ${color}`:"none",
      border:`1px solid ${color}33`}}/>
  ));
  return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
      <span style={{...mono,color:"rgba(200,180,255,.6)",fontSize:11}}>{player}</span>
      <div style={{display:"flex",gap:6,flexDirection:reverse?"row-reverse":"row"}}>{dots}</div>
      <span style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:700,color,fontSize:22,textShadow:`0 0 16px ${color}`}}>{wins}</span>
    </div>
  );
}

function FinalRoundScreen({onBegin,names}:{onBegin:()=>void;names:PlayerNames}){
  return(
    <div style={{...fullOverlay,background:"#060412",overflow:"hidden"}}>
      <style>{`
        @keyframes pulseGlow{0%,100%{opacity:.35;transform:scale(1)}50%{opacity:.85;transform:scale(1.15)}}
        @keyframes flicker{0%,100%{opacity:1}92%{opacity:.96}93%{opacity:.35}94%{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideIn{from{opacity:0;transform:translateX(-30px)}to{opacity:1;transform:translateX(0)}}
        @keyframes slideInR{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:translateX(0)}}
        @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
      `}</style>

      <div style={{position:"absolute",left:"8%",top:"18%",width:380,height:380,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(255,45,120,.16) 0%,transparent 70%)",
        animation:"pulseGlow 3s ease-in-out infinite"}}/>
      <div style={{position:"absolute",right:"8%",top:"18%",width:380,height:380,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(0,240,255,.16) 0%,transparent 70%)",
        animation:"pulseGlow 3s ease-in-out infinite .8s"}}/>
      <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",
        width:600,height:600,borderRadius:"50%",
        background:"radial-gradient(circle,rgba(255,230,0,.06) 0%,transparent 65%)",
        animation:"pulseGlow 4s ease-in-out infinite .4s"}}/>

      {[0.3,0.7].map((t,i)=>(
        <div key={i} style={{position:"absolute",top:`${t*100}%`,left:0,right:0,height:1,
          background:"linear-gradient(90deg,transparent,rgba(100,80,200,.3),transparent)"}}/>
      ))}

      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:0,position:"relative",zIndex:10}}>
        <p style={{...mono,color:"rgba(180,160,255,.7)",letterSpacing:"0.7em",fontSize:11,
          margin:"0 0 20px",animation:"slideUp .6s ease .2s both"}}>
          ✦ THE SETS ARE TIED ✦
        </p>

        <div style={{position:"relative",textAlign:"center",animation:"flicker 5s infinite 1s",marginBottom:0}}>
          <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:900,fontStyle:"italic",
            fontSize:"clamp(64px,10vw,110px)",lineHeight:1,color:"#fff",letterSpacing:"-0.02em",
            textShadow:"0 0 50px rgba(255,230,0,.7), 0 0 100px rgba(255,230,0,.4), 0 4px 0 rgba(0,0,0,.8)"}}>
            FINAL
          </div>
          <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:900,fontStyle:"italic",
            fontSize:"clamp(64px,10vw,110px)",lineHeight:1,
            color:"transparent",letterSpacing:"-0.02em",
            WebkitTextStroke:"2px rgba(255,230,0,.8)",
            textShadow:"0 0 60px rgba(255,230,0,.5)"}}>
            ROUND
          </div>
        </div>

        <p style={{...mono,color:"rgba(180,160,255,.6)",letterSpacing:"0.4em",fontSize:12,
          margin:"18px 0 36px",animation:"slideUp .6s ease .4s both"}}>
          SET 3 · THE DECIDING BATTLE
        </p>

        <div style={{width:"min(560px,85vw)",height:1,
          background:"linear-gradient(90deg,transparent,rgba(100,80,200,.5),transparent)",marginBottom:36}}/>

        <div style={{display:"flex",alignItems:"center",gap:"clamp(20px,4vw,60px)",marginBottom:36}}>
          <PlayerBadge name={names.p1} color={C.p1} delay=".5s" dir="left"/>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
            <div style={{...mono,color:"rgba(255,230,0,.85)",fontSize:32,fontWeight:700,
              textShadow:"0 0 30px rgba(255,230,0,.7)",animation:"pulse 1.5s ease-in-out infinite"}}>
              VS
            </div>
            <div style={{...mono,color:"rgba(180,160,255,.4)",fontSize:10,letterSpacing:"0.2em"}}>SETS 1 — 1</div>
          </div>
          <PlayerBadge name={names.p2} color={C.p2} delay=".6s" dir="right"/>
        </div>

        <button
          onClick={onBegin}
          style={{
            ...funBtn,
            padding:"18px 52px", fontSize:16, letterSpacing:"0.4em",
            background:"rgba(255,230,0,.07)",
            color:"rgba(255,230,0,.95)",
            border:"2px solid rgba(255,230,0,.7)",
            boxShadow:"0 0 40px rgba(255,230,0,.18), inset 0 0 20px rgba(255,230,0,.04)",
            animation:"slideUp .6s ease .8s both",
          }}
          onMouseEnter={e=>{
            (e.currentTarget as HTMLButtonElement).style.background="rgba(255,230,0,.16)";
            (e.currentTarget as HTMLButtonElement).style.boxShadow="0 0 60px rgba(255,230,0,.35)";
          }}
          onMouseLeave={e=>{
            (e.currentTarget as HTMLButtonElement).style.background="rgba(255,230,0,.07)";
            (e.currentTarget as HTMLButtonElement).style.boxShadow="0 0 40px rgba(255,230,0,.18), inset 0 0 20px rgba(255,230,0,.04)";
          }}
        >
          ⚡ BEGIN FINAL ROUND ⚡
        </button>

        <p style={{...mono,color:"rgba(180,160,255,.3)",fontSize:10,letterSpacing:"0.2em",
          marginTop:20,animation:"slideUp .6s ease 1s both"}}>
          WINNER TAKES THE MATCH
        </p>
      </div>

      <div style={{position:"absolute",inset:0,pointerEvents:"none",
        backgroundImage:"repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,0,0,0.02) 3px,rgba(0,0,0,0.02) 4px)",
        zIndex:20}}/>
    </div>
  );
}

function PlayerBadge({name,color,delay,dir}:{name:string;color:string;delay:string;dir:string}){
  const isLeft=dir==="left";
  return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:10,
      animation:`${isLeft?"slideIn":"slideInR"} .6s ease ${delay} both`}}>
      <div style={{width:64,height:64,borderRadius:"50%",border:`2px solid ${color}`,
        boxShadow:`0 0 24px ${color}`,display:"flex",alignItems:"center",justifyContent:"center",
        background:`${color}18`}}>
        <span style={{fontSize:28}}>{isLeft?"🤚":"🖐"}</span>
      </div>
      <span style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:700,color,fontSize:18,
        textShadow:`0 0 20px ${color}`,textAlign:"center",maxWidth:120}}>{name}</span>
    </div>
  );
}

function MatchOverOverlay({
  winner, sets, names, onRestart, onMenu
}:{winner:1|2; sets:{p1:number;p2:number}; names:PlayerNames; onRestart:()=>void; onMenu:()=>void}){
  const wc=winner===1?C.p1:C.p2;
  const winName=winner===1?names.p1:names.p2;
  return(
    <div style={{...fullOverlay,background:"rgba(4,2,14,.93)"}}>
      <style>{`@keyframes champIn{from{opacity:0;transform:scale(.65)}to{opacity:1;transform:scale(1)}} @keyframes spin{to{transform:rotate(360deg)}}`}</style>
      {/* Radial glow behind winner name */}
      <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",
        width:500,height:500,borderRadius:"50%",
        background:`radial-gradient(circle,${wc}22 0%,transparent 65%)`,
        pointerEvents:"none"}}/>
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:18,
        animation:"champIn .7s cubic-bezier(.17,.67,.35,1.4) both",position:"relative",zIndex:2}}>
        <p style={{...mono,color:"rgba(180,160,255,.6)",letterSpacing:"0.6em",fontSize:11,margin:0}}>
          MATCH COMPLETE
        </p>
        <div style={{fontSize:60}}>🏆</div>
        <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:900,fontStyle:"italic",
          fontSize:"clamp(40px,7vw,84px)",color:wc,
          textShadow:`0 0 40px ${wc}, 0 0 80px ${wc}55`,lineHeight:1}}>
          {winName}
        </div>
        <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:700,fontSize:26,color:"#fff"}}>
          Wins the Match!
        </div>
        <div style={{display:"flex",gap:40,margin:"8px 0"}}>
          <SetScore player={names.p1} wins={sets.p1} color={C.p1}/>
          <SetScore player={names.p2} wins={sets.p2} color={C.p2} reverse/>
        </div>
        <div style={{display:"flex",gap:14,marginTop:8}}>
          <button onClick={onRestart} style={{
            ...funBtn,fontSize:14,
            color:wc,border:`2px solid ${wc}`,background:`${wc}10`,
            boxShadow:`0 0 20px ${wc}33`,
          }}>↺ Rematch</button>
          <button onClick={onMenu} style={{
            ...funBtn,fontSize:14,
            color:"rgba(180,160,255,.7)",
            border:"2px solid rgba(100,80,200,.4)",
            background:"rgba(100,80,200,.08)",
          }}>← Menu</button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export function BadmintonGame({onBack,playerNames}:{onBack:()=>void;playerNames:PlayerNames}){
  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const videoRef    = useRef<HTMLVideoElement>(null);
  const gsRef       = useRef<GameState>({
    ball:{x:0,y:0,vx:0,vy:0,lastHitAt:0},
    p1:makePaddle(), p2:makePaddle(),
    lives:{p1:MAX_LIVES,p2:MAX_LIVES},
    spawnVX:6, spawnVY:-7,
    resetting:false, resetStart:0, lastLoser:null,
    running:true,
  });
  const setsRef     = useRef<{p1:number;p2:number}>({p1:0,p2:0});
  const setNumRef   = useRef<number>(1);
  const setEndedRef = useRef<boolean>(false);
  const phyActiveRef= useRef<boolean>(false);
  const landRef     = useRef<any>(null);
  const rafRef      = useRef<number>(0);
  // Keep a stable ref to playerNames for the game loop
  const namesRef    = useRef<PlayerNames>(playerNames);
  namesRef.current  = playerNames;

  const [phase, setPhase]       = useState<Phase>("loading");
  const [setWinner, setSetWinner] = useState<1|2|null>(null);
  const [matchWinner, setMatchWinner] = useState<1|2|null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const beginSet = useCallback(()=>{
    const canvas=canvasRef.current!;
    const gs=gsRef.current;
    setEndedRef.current=false;
    phyActiveRef.current=true;
    gs.lives={p1:MAX_LIVES,p2:MAX_LIVES};
    const sv=genSpawn(canvas.width,canvas.height);
    gs.spawnVX=sv.vx; gs.spawnVY=sv.vy;
    const ctr=spawnCenter(canvas.width,canvas.height);
    gs.ball={x:ctr.x,y:ctr.y,vx:0,vy:0,lastHitAt:0};
    gs.resetting=true; gs.resetStart=Date.now(); gs.lastLoser=null;
    setPhase("running");
    setSetWinner(null);
  },[]);

  // When a set ends: if one player already has 2 set wins → match over (no Set 3).
  // If tied 1-1 → Final Round (Set 3). Otherwise → next set.
  const handleSetContinue = useCallback(()=>{
    const s=setsRef.current;
    if(s.p1>=2||s.p2>=2){
      const mw:1|2=s.p1>=2?1:2;
      setMatchWinner(mw);
      phyActiveRef.current=false;
      setPhase("match_over");
    } else if(s.p1===1&&s.p2===1){
      setNumRef.current=3;
      setPhase("final_round");
    } else {
      setNumRef.current=2;
      beginSet();
    }
  },[beginSet]);

  const handleBeginFinalRound = useCallback(()=>{ beginSet(); },[beginSet]);

  const handleRematch = useCallback(()=>{
    setsRef.current={p1:0,p2:0};
    setNumRef.current=1;
    setMatchWinner(null);
    beginSet();
  },[beginSet]);

  useEffect(()=>{
    const canvas=canvasRef.current!;
    const video=videoRef.current!;
    const gs=gsRef.current;
    // React StrictMode runs effects twice in dev: first cleanup sets running=false,
    // so we must reset it here so the second (real) invocation can actually loop.
    gs.running=true;

    const resize=()=>{
      canvas.width=window.innerWidth; canvas.height=window.innerHeight;
      if(!gs.resetting){
        const sv=genSpawn(canvas.width,canvas.height);
        const ctr=spawnCenter(canvas.width,canvas.height);
        Object.assign(gs.ball,{x:ctr.x,y:ctr.y,vx:sv.vx,vy:sv.vy,lastHitAt:0});
      } else {
        const ctr=spawnCenter(canvas.width,canvas.height);
        gs.ball.x=ctr.x; gs.ball.y=ctr.y;
      }
    };
    resize();
    window.addEventListener("resize",resize);

    const loop=()=>{
      if(!gs.running)return;
      const ctx=canvas.getContext("2d")!;
      const W=canvas.width, H=canvas.height, nx=W/2, now=Date.now();
      const names=namesRef.current;

      if(landRef.current){
        const res=landRef.current;
        let r1x:number|null=null,r1y:number|null=null,r1a:number|null=null;
        let r2x:number|null=null,r2y:number|null=null,r2a:number|null=null;
        if(res.multiHandLandmarks?.length){
          for(let i=0;i<res.multiHandLandmarks.length;i++){
            const lm=res.multiHandLandmarks[i];
            const tip=lm[8], wrist=lm[0];
            const tx=(1-tip.x)*W, ty=tip.y*H;
            const wx=(1-wrist.x)*W, wy=wrist.y*H;
            const ba=Math.atan2(ty-wy,tx-wx)+Math.PI/2;
            if(tx<nx){r1x=tx;r1y=ty;r1a=ba;}
            else{r2x=tx;r2y=ty;r2a=ba;}
          }
        }
        gs.p1.prevX=gs.p1.x; gs.p1.prevY=gs.p1.y;
        if(r1x!==null){gs.p1.targetX=r1x!;gs.p1.targetY=r1y!;gs.p1.targetAngle=r1a!;gs.p1.active=true;}
        else gs.p1.active=false;
        gs.p2.prevX=gs.p2.x; gs.p2.prevY=gs.p2.y;
        if(r2x!==null){gs.p2.targetX=r2x!;gs.p2.targetY=r2y!;gs.p2.targetAngle=r2a!;gs.p2.active=true;}
        else gs.p2.active=false;
      } else {
        gs.p1.prevX=gs.p1.x; gs.p1.prevY=gs.p1.y;
        gs.p2.prevX=gs.p2.x; gs.p2.prevY=gs.p2.y;
      }

      if(gs.p1.active){
        gs.p1.x+=(gs.p1.targetX-gs.p1.x)*SMOOTH_POS;
        gs.p1.y+=(gs.p1.targetY-gs.p1.y)*SMOOTH_POS;
        let da=gs.p1.targetAngle-gs.p1.angle;
        while(da>Math.PI)da-=2*Math.PI; while(da<-Math.PI)da+=2*Math.PI;
        gs.p1.angle+=da*SMOOTH_ANG;
      }
      if(gs.p2.active){
        gs.p2.x+=(gs.p2.targetX-gs.p2.x)*SMOOTH_POS;
        gs.p2.y+=(gs.p2.targetY-gs.p2.y)*SMOOTH_POS;
        let da=gs.p2.targetAngle-gs.p2.angle;
        while(da>Math.PI)da-=2*Math.PI; while(da<-Math.PI)da+=2*Math.PI;
        gs.p2.angle+=da*SMOOTH_ANG;
      }

      if(gs.resetting){
        if(now-gs.resetStart>=RESET_MS){
          const ctr=spawnCenter(W,H);
          gs.ball.x=ctr.x; gs.ball.y=ctr.y;
          gs.ball.vx=gs.spawnVX; gs.ball.vy=gs.spawnVY; gs.ball.lastHitAt=0;
          gs.resetting=false; gs.lastLoser=null;
        }
      }

      if(phyActiveRef.current && !gs.resetting && !setEndedRef.current){
        const b=gs.ball;
        b.vy+=GRAVITY; b.x+=b.vx; b.y+=b.vy;

        // Top/bottom = bounce walls
        if(b.y-BALL_RADIUS<HUD_H){b.y=HUD_H+BALL_RADIUS;b.vy=Math.abs(b.vy)*BOUNCE_WALL;}
        if(b.y+BALL_RADIUS>H){b.y=H-BALL_RADIUS;b.vy=-Math.abs(b.vy)*BOUNCE_WALL;}

        const tryHit=(p:BarPaddle)=>{
          if(!p.active)return;
          const col=racketCollision(b.x,b.y,p.x,p.y,p.angle);
          if(!col.hit||now-b.lastHitAt<HIT_COOLDOWN)return;
          const fvx=(p.x-p.prevX)*2, fvy=(p.y-p.prevY)*2;
          const fs=Math.sqrt(fvx*fvx+fvy*fvy);
          const bs=Math.max(fs,MIN_HIT_SPD);
          b.vx=col.nx*bs+fvx*.55; b.vy=col.ny*bs+fvy*.55;
          const spd=Math.sqrt(b.vx*b.vx+b.vy*b.vy);
          if(spd>MAX_BALL_SPD){b.vx=b.vx/spd*MAX_BALL_SPD;b.vy=b.vy/spd*MAX_BALL_SPD;}
          b.x+=col.nx*col.depth; b.y+=col.ny*col.depth;
          b.lastHitAt=now;
        };
        tryHit(gs.p1); tryHit(gs.p2);

        // Left/right = OUT (left→P1 loses, right→P2 loses)
        let outLoser:1|2|null=null;
        if(b.x-BALL_RADIUS<0) outLoser=1;
        else if(b.x+BALL_RADIUS>W) outLoser=2;

        if(outLoser!==null){
          if(outLoser===1)gs.lives.p1=Math.max(0,gs.lives.p1-1);
          else gs.lives.p2=Math.max(0,gs.lives.p2-1);

          if((gs.lives.p1<=0||gs.lives.p2<=0)&&!setEndedRef.current){
            setEndedRef.current=true;
            phyActiveRef.current=false;
            const sw:1|2=gs.lives.p1>0?1:2;
            const ns={...setsRef.current};
            if(sw===1)ns.p1++; else ns.p2++;
            setsRef.current=ns;
            b.vx=0; b.vy=0; b.x=outLoser===1?-200:W+200;
            setTimeout(()=>{ setSetWinner(sw); setPhase("set_over"); },400);
          } else if(!setEndedRef.current&&!gs.resetting){
            const sv=genSpawn(W,H);
            gs.spawnVX=sv.vx; gs.spawnVY=sv.vy;
            gs.resetting=true; gs.resetStart=now; gs.lastLoser=outLoser;
            const ctr=spawnCenter(W,H);
            b.x=ctr.x; b.y=ctr.y; b.vx=0; b.vy=0;
          }
        }
      }

      drawBg(ctx,W,H,gs.ball.x);
      drawRacket(ctx,gs.p1,C.p1,C.p1Glow,names.p1);
      drawRacket(ctx,gs.p2,C.p2,C.p2Glow,names.p2);
      if(gs.resetting){
        const pulse=.35+.25*Math.sin((now/300)*Math.PI*2);
        drawBall(ctx,gs.ball,pulse);
        drawSpawnIndicator(ctx,W,H,gs,now);
      } else if(!setEndedRef.current){
        drawBall(ctx,gs.ball,1);
      }
      drawHUD(ctx,W,gs.lives,setsRef.current,setNumRef.current,names);
      if(gs.resetting){
        const rem=Math.ceil((RESET_MS-(now-gs.resetStart))/1000);
        drawCountdown(ctx,W,H,rem,gs.lastLoser,names);
      }
      drawCRT(ctx,W,H);

      rafRef.current=requestAnimationFrame(loop);
    };

    let handsInst:any=null, cameraInst:any=null;
    const initMP=async()=>{
      try{
        setPhase("loading");
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js");
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils@0.3.1675466862/camera_utils.js");
        const HC=(window as any).Hands, CC=(window as any).Camera;
        if(!HC||!CC)throw new Error("MediaPipe failed to load.");
        handsInst=new HC({locateFile:(f:string)=>`https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${f}`});
        handsInst.setOptions({maxNumHands:2,modelComplexity:1,minDetectionConfidence:.65,minTrackingConfidence:.5});
        handsInst.onResults((r:any)=>{landRef.current=r;});
        cameraInst=new CC(video,{onFrame:async()=>{if(handsInst)await handsInst.send({image:video});},width:640,height:480});
        await cameraInst.start();
        gs.p1.x=canvas.width*.25; gs.p1.y=canvas.height*.5;
        gs.p1.targetX=gs.p1.x; gs.p1.targetY=gs.p1.y;
        gs.p2.x=canvas.width*.75; gs.p2.y=canvas.height*.5;
        gs.p2.targetX=gs.p2.x; gs.p2.targetY=gs.p2.y;
        phyActiveRef.current=true;
        const sv=genSpawn(canvas.width,canvas.height);
        gs.spawnVX=sv.vx; gs.spawnVY=sv.vy;
        const ctr=spawnCenter(canvas.width,canvas.height);
        gs.ball={x:ctr.x,y:ctr.y,vx:0,vy:0,lastHitAt:0};
        gs.resetting=true; gs.resetStart=Date.now();
        setPhase("running");
        rafRef.current=requestAnimationFrame(loop);
      }catch(err:any){
        setErrorMsg(err?.message||"Camera error. Allow access and refresh.");
        setPhase("error");
      }
    };
    initMP();

    return()=>{
      gs.running=false;
      cancelAnimationFrame(rafRef.current);
      try{cameraInst?.stop?.();}catch{}
      try{handsInst?.close?.();}catch{}
      window.removeEventListener("resize",resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  return(
    <div style={{position:"relative",width:"100vw",height:"100vh",overflow:"hidden",background:"#060412"}}>
      <video ref={videoRef} autoPlay playsInline muted
        style={{position:"absolute",width:1,height:1,opacity:0,pointerEvents:"none"}}/>
      <canvas ref={canvasRef} style={{display:"block",width:"100%",height:"100%"}}/>

      {phase==="loading"&&(
        <div style={fullOverlay}>
          <div style={{position:"absolute",inset:0,backgroundImage:
            "repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,0,0,0.02) 3px,rgba(0,0,0,0.02) 4px)",
            pointerEvents:"none"}}/>
          <Spinner/>
          <p style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:26,fontWeight:700,margin:0,color:"#fff"}}>
            Loading Hand Tracking…
          </p>
          <p style={{...mono,fontSize:12,color:"rgba(0,240,255,.7)",margin:0,letterSpacing:"0.2em"}}>
            ALLOW CAMERA ACCESS WHEN PROMPTED
          </p>
        </div>
      )}

      {phase==="error"&&(
        <div style={fullOverlay}>
          <div style={{fontSize:60}}>⚠️</div>
          <p style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:26,fontWeight:700,margin:0,color:"#fff"}}>Camera Error</p>
          <p style={{...mono,fontSize:13,color:"rgba(255,45,120,.8)",maxWidth:480,lineHeight:1.8,textAlign:"center"}}>{errorMsg}</p>
          <button onClick={onBack} style={{...funBtn,color:C.p1,border:`2px solid ${C.p1}`,background:`${C.p1}10`}}>← Back to Menu</button>
        </div>
      )}

      {phase==="set_over"&&setWinner!==null&&(
        <SetOverOverlay
          setWinner={setWinner}
          sets={setsRef.current}
          setNum={setNumRef.current}
          onContinue={handleSetContinue}
          names={playerNames}
        />
      )}

      {phase==="final_round"&&(
        <FinalRoundScreen onBegin={handleBeginFinalRound} names={playerNames}/>
      )}

      {phase==="match_over"&&matchWinner!==null&&(
        <MatchOverOverlay
          winner={matchWinner}
          sets={setsRef.current}
          names={playerNames}
          onRestart={handleRematch}
          onMenu={onBack}
        />
      )}

      {phase==="running"&&(
        <button onClick={onBack} style={{
          position:"absolute",top:122,left:12,
          ...mono,fontSize:11,letterSpacing:"0.15em",
          color:"rgba(180,160,255,.6)",background:"rgba(6,4,18,.7)",
          border:"1px solid rgba(100,80,200,.3)",borderRadius:6,
          padding:"5px 12px",cursor:"pointer",zIndex:50,
        }}>
          ← MENU
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared styles
// ─────────────────────────────────────────────────────────────────────────────
const fullOverlay:React.CSSProperties={
  position:"absolute",inset:0,
  background:"rgba(6,4,18,.9)",
  display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
  gap:20,
};
const mono:React.CSSProperties={
  fontFamily:"'Special Elite','Courier New',monospace",
  color:"rgba(180,160,255,.8)",
};
const funBtn:React.CSSProperties={
  fontFamily:"'Special Elite','Courier New',monospace",
  fontSize:14,letterSpacing:"0.22em",
  color:"rgba(180,160,255,.8)",background:"transparent",
  border:"2px solid rgba(100,80,200,.5)",borderRadius:8,
  padding:"12px 32px",cursor:"pointer",
  textTransform:"uppercase" as const,
  transition:"all .22s ease",
};
function Spinner(){
  return(
    <div style={{width:48,height:48,border:"3px solid rgba(0,240,255,.15)",
      borderTop:"3px solid #00f0ff",borderRadius:"50%",animation:"spin 1s linear infinite",
      boxShadow:"0 0 20px rgba(0,240,255,.3)"}}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
