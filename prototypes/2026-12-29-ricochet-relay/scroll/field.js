// A fixed-size logical window for all displays. Only camera x translates.
export const W = 480, H = 540, R = 10, SPEED = 205, STAR = 16;
const CAP = 372, MIN_LINE = 19, STEP = 1 / 120;
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const unit = (x,y) => { const d=Math.hypot(x,y)||1; return [x/d,y/d]; };
export function closest(p,line) {
  const dx=line.b.x-line.a.x, dy=line.b.y-line.a.y;
  const t=clamp(((p.x-line.a.x)*dx+(p.y-line.a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return {x:line.a.x+dx*t,y:line.a.y+dy*t};
}
export class Run {
  constructor(){this.reset();}
  reset(){
    this.ball={x:122,y:270,vx:198,vy:53};
    this.camera=0; this.time=0; this.score=0; this.started=false; this.ended=false;
    this.line=null; this.gates=[]; this.stars=[{x:338,y:328,taken:false}];
    this.effects=[]; this.trail=[]; this.nextGate=650; this.gateCount=0;
    this.boostUntil=-1; this.nextBoost=0; this.charged=false; this.chargeAvailable=false;
    this.hitUntil=-1; this.accumulator=0; this.maxX=this.ball.x;
    this.seed=1241; this.reason='';
    this.strips=[];this.lastStripGate=-1;this.pendingAdvance=0;this.leadPenalty=0;this.leadHold=0;
    this.wallHits=0;this.wallPenaltyTotal=0;this.wallPenaltyPaid=0;
    this.event=()=>{};
    this.extend();
  }
  random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  extend(){
    // Every opening is a full-height passage, never a closed wall.
    // Fixed early passages teach the mechanic. Later choices are seeded.
    const early=[390,155,385,190,360,130,410,220];
    while(this.nextGate<this.camera+W+760){
      const i=this.gateCount++, previous=this.gates.at(-1)?.center ?? H/2;
      const low=125, high=H-125;
      let center=early[i];
      if(center===undefined){
        const delta=90+this.random()*130;
        center=clamp(previous+(previous>H/2?-1:1)*delta,low,high);
      }
      const half=Math.max(72,104-i*1.1);
      this.gates.push({id:i,x:this.nextGate,center,half,w:24});
      // A star in the passage pays for precise steering, without forcing it:
      // going through the rest of the wide opening is safe.
      this.stars.push({x:this.nextGate+52,y:center,taken:false});
      this.nextGate+=Math.max(410,510-i*2.3)+Math.round(this.random()*45);
    }
    // Only after a learning period, seed alternating wall strips well outside
    // the current view and between gates. Every other gap stays completely clean.
    if(this.time>=18)for(let j=0;j<this.gates.length-1;j++){
      const g=this.gates[j],next=this.gates[j+1];
      if(g.id<=this.lastStripGate||g.id%2!==0||g.x<this.camera+W+125)continue;
      this.lastStripGate=g.id;
      this.strips.push({anchor:(g.x+g.w+next.x)/2,half:52,amp:45,
        top:g.id%4===0,phase:g.id*.81,entered:null,active:false});
    }
    this.strips=this.strips.filter(s=>s.anchor+s.half+s.amp>this.camera-70);
    this.gates=this.gates.filter(g=>g.x+g.w>this.camera-60);
    this.stars=this.stars.filter(s=>!s.taken && s.x>this.camera-55);
  }
  get crawl(){return Math.min(120,48+this.time*.72);}
  stripX(s){return s.anchor+s.amp*Math.sin(this.time*1.36+s.phase);}
  updateStrips(){
    for(const s of this.strips){
      const x=this.stripX(s),b=this.ball;
      if(s.entered===null&&x-s.half<this.camera+W)s.entered=this.time;
      if(!s.active&&s.entered!==null&&this.time-s.entered>=1.2){
        const nearWall=s.top?b.y<R+12:b.y>H-R-12;
        // Never arm a strip underneath a ball that is already touching it.
        if(!(nearWall&&Math.abs(b.x-x)<s.half+R+5))s.active=true;
      }
    }
  }
  wallHit(top){
    const b=this.ball;
    const strip=this.strips.find(s=>s.top===top&&s.active&&Math.abs(b.x-this.stripX(s))<=s.half+R);
    if(!strip){this.event('wall',b.x-this.camera);return;}
    // One ordinary top/bottom bounce triggers one exact second of base pursuit.
    // This displacement is paid over half a second, and the camera stays monotonic.
    this.pendingAdvance+=this.crawl;this.wallPenaltyTotal+=this.crawl;this.wallHits++;
    this.leadHold=this.time+.95;
    this.addEffect('rail',b.x,top?R:H-R);this.event('hazard',b.x-this.camera);
  }
  start(){if(!this.ended)this.started=true;}
  place(a,b){
    if(this.ended)return false;
    const d=Math.hypot(b.x-a.x,b.y-a.y);
    if(d<MIN_LINE)return false;
    // Maximum length remains independent of screen size.
    if(d>145){const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,k=145/d;
      a={x:cx+(a.x-cx)*k,y:cy+(a.y-cy)*k};b={x:cx+(b.x-cx)*k,y:cy+(b.y-cy)*k};}
    this.line={a,b}; this.start(); this.event('draw',(a.x+b.x)*.5-this.camera);
    return true;
  }
  boost(){
    if(this.ended)return false;
    this.start();
    if(this.time<this.nextBoost)return false;
    const b=this.ball,[ux,uy]=unit(b.vx,b.vy);
    b.vx=ux*330;b.vy=uy*330;
    this.nextBoost=this.time+.72;this.boostUntil=this.time+.52;
    this.charged=false;this.chargeAvailable=true;
    this.addEffect('boost',b.x,b.y);this.event('boost',b.x-this.camera);
    return true;
  }
  addEffect(kind,x,y){this.effects.push({kind,x,y,t:0}); if(this.effects.length>24)this.effects.shift();}
  reflect(nx,ny,scale=1){
    const b=this.ball,d=b.vx*nx+b.vy*ny;
    if(d>=0)return false;
    b.vx=(b.vx-2*d*nx)*scale;b.vy=(b.vy-2*d*ny)*scale;return true;
  }
  lineCollision(old){
    if(!this.line)return;
    const b=this.ball,q=closest(b,this.line),dist=Math.hypot(b.x-q.x,b.y-q.y);
    if(dist>R+2.5)return;
    let [nx,ny]=unit(b.x-q.x,b.y-q.y);
    if(dist<.001){
      [nx,ny]=unit(-(this.line.b.y-this.line.a.y),this.line.b.x-this.line.a.x);
      if(nx*b.vx+ny*b.vy>0){nx=-nx;ny=-ny;}
    }
    if(!this.reflect(nx,ny))return;
    b.x=q.x+nx*(R+3);b.y=q.y+ny*(R+3);
    const charged=this.time<this.boostUntil&&this.chargeAvailable;
    if(charged){
      const [ux,uy]=unit(b.vx,b.vy);b.vx=ux*CAP;b.vy=uy*CAP;
      this.boostUntil=this.time+.55;this.charged=true;this.chargeAvailable=false;
    }
    this.addEffect(charged?'charge':'line',q.x,q.y);
    this.event('line',b.x-this.camera,charged?1.8:1);
    this.line=null;
  }
  gateCollision(old){
    const b=this.ball;
    for(const g of this.gates){
      if(b.x+R<g.x || b.x-R>g.x+g.w)continue;
      for(const [top,bottom] of [[0,g.center-g.half],[g.center+g.half,H]]){
        let qx=clamp(b.x,g.x,g.x+g.w),qy=clamp(b.y,top,bottom);
        let dx=b.x-qx,dy=b.y-qy,dist=Math.hypot(dx,dy);
        if(dist>=R)continue;
        // A ball can hit the face or bank around a gate tip.
        if(dist<.0001){
          const choices=[[Math.abs(old.x-g.x),-1,0,g.x,b.y],[Math.abs(old.x-(g.x+g.w)),1,0,g.x+g.w,b.y],
            [Math.abs(old.y-top),0,-1,b.x,top],[Math.abs(old.y-bottom),0,1,b.x,bottom]];
          choices.sort((a,b)=>a[0]-b[0]);[,dx,dy,qx,qy]=choices[0];dist=1;
        }
        const nx=dx/dist,ny=dy/dist;
        const bounced=this.reflect(nx,ny,.56);
        b.x=qx+nx*(R+.2);b.y=qy+ny*(R+.2);
        if(bounced){
          this.boostUntil=-1;this.charged=this.chargeAvailable=false;
          this.hitUntil=this.time+.36;
          this.addEffect('hazard',b.x,b.y);this.event('hazard',b.x-this.camera);
        }
      }
    }
  }
  advance(dt){
    if(!this.started||this.ended)return;
    this.accumulator+=Math.min(dt,.1);
    while(this.accumulator>=STEP&&!this.ended){this.step(STEP);this.accumulator-=STEP;}
  }
  step(dt){
    this.time+=dt; const b=this.ball;
    if(this.time>=this.boostUntil){
      this.charged=this.chargeAvailable=false;
      const speed=Math.hypot(b.vx,b.vy)||1;
      // Smooth transition after boost or collision; direction is never steered for the player.
      const target=SPEED+(speed-SPEED)*Math.exp(-dt*(speed>SPEED?5:2.1));
      b.vx*=target/speed;b.vy*=target/speed;
    }
    const old={x:b.x,y:b.y};
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.y<R){b.y=R;if(b.vy<0){b.vy=-b.vy;this.wallHit(true);}}
    if(b.y>H-R){b.y=H-R;if(b.vy>0){b.vy=-b.vy;this.wallHit(false);}}
    this.lineCollision(old);this.gateCollision(old);
    for(const s of this.stars){
      if(!s.taken&&Math.hypot(b.x-s.x,b.y-s.y)<R+STAR){s.taken=true;this.score++;this.addEffect('star',s.x,s.y);this.event('star',b.x-this.camera);}
    }
    // A steady minimum scroll, with forward catch-up to look well ahead of fast play.
    // The camera never goes backwards. Getting caught is the sole loss condition.
    const crawl=this.crawl,paid=Math.min(this.pendingAdvance,crawl*2*dt);
    this.pendingAdvance-=paid;this.wallPenaltyPaid+=paid;this.leadPenalty+=paid;
    if(this.pendingAdvance<=1e-7&&this.time>this.leadHold){
      this.leadPenalty=Math.max(0,this.leadPenalty-Math.max(0,b.x-old.x-crawl*dt));
    }
    this.camera=Math.max(this.camera+crawl*dt+paid,b.x-190+this.leadPenalty);
    this.maxX=Math.max(this.maxX,b.x);
    if(this.line&&Math.max(this.line.a.x,this.line.b.x)<this.camera-12)this.line=null;
    if(b.x-R<=this.camera+9){
      this.ended=true;this.reason='The edge caught you.';this.addEffect('hazard',b.x,b.y);this.event('finish',b.x-this.camera);
    }
    this.extend();this.updateStrips();
    this.effects=this.effects.filter(e=>(e.t+=dt)<.62);
    if(!this.trail.length||Math.hypot(this.trail.at(-1).x-b.x,this.trail.at(-1).y-b.y)>9){
      this.trail.push({x:b.x,y:b.y});if(this.trail.length>10)this.trail.shift();
    }
  }
  get distance(){return Math.floor(Math.max(0,this.maxX-122)/10);}
}

