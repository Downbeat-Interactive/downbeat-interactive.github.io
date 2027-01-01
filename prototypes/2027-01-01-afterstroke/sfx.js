// One-shot sounds: a damped impact and a band of breaking noise.
// Audio is created by the first gesture and stays independent of combat.
let ctx, bus, noise, enabled=true;
export function unlock() {
  try {
    if(!enabled || !window.AudioContext) return;
    if(!ctx) {
      ctx=new AudioContext();
      bus=ctx.createGain();
      bus.gain.value=.46;
      bus.connect(ctx.destination);
      noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.4),ctx.sampleRate);
      const pcm=noise.getChannelData(0);
      for(let i=0;i<pcm.length;i++) pcm[i]=2*Math.random()-1;
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  } catch { enabled=false; }
}
export function toggle() {
  enabled=!enabled;
  if(bus)bus.gain.value=enabled ? .46 : 0;
  return enabled;
}
export function sound(type,hits=0) {
  if(!ctx || !enabled) return;
  const now=ctx.currentTime;
  const layer=(freq,end,length,volume,delay=0,grit=false)=>{
    const t=now+delay;
    let source,filter;
    if(grit) {
      source=ctx.createBufferSource();source.buffer=noise;
      filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=.86;
      source.connect(filter);
    } else {
      source=filter=ctx.createOscillator();source.type='triangle';
    }
    filter.frequency.setValueAtTime(freq,t);
    filter.frequency.exponentialRampToValueAtTime(end,t+length);
    const out=ctx.createGain();
    out.gain.setValueAtTime(.0001,t);
    out.gain.linearRampToValueAtTime(volume,t+.004);
    out.gain.exponentialRampToValueAtTime(.0001,t+length);
    filter.connect(out).connect(bus);
    source.start(t);source.stop(t+length+.01);
  };
  if(type==='plant') {
    layer(790,192,.09,.32);layer(3100,860,.075,.32,0,true);
  } else if(type==='cut') {
    layer(5600,480,.225,hits ? .82 : .48,0,true);
    if(hits) {
      layer(220,44,.21,.64,.018);
      for(let i=0;i<Math.min(4,hits);i++) {
        layer(3400+Math.random()*900,683,.10,.44,.02+i*.022,true);
        layer(1460+i*428,630,.16,.14,.026+i*.022);
      }
    }
  } else if(type==='hurt') {
    layer(179,37,.36,.65);layer(1390,70,.27,.93,0,true);
  } else if(type==='short') layer(260,145,.08,.19);
  else if(type==='choose') {
    layer(2000,410,.17,.34,0,true);layer(410,1070,.23,.23);
  }
}
