import {vowels,seq,events,timings} from './music.js'
// An oscillator with a vowel-shaped harmonic spectrum, a short scoop and delayed vibrato.
export function sing(ctx,dest,e,start,s,level){
 if(!level)return
 const t=start+e.t, end=t+e.len, pad=e.v===6
 const osc=ctx.createOscillator(), gain=ctx.createGain()
 const hz=440*2**((e.n-69)/12)
 if(pad)osc.type='triangle'
 else{
   const peaks=vowels[s.vowel], size=[1,1.09,.95,.82,1.04,.91][e.v]
   const wave=new Float32Array(40)
   for(let k=1;k<wave.length;k++){
     const f=k*hz/size
     wave[k]=(.55/k+peaks.reduce((a,p,i)=>a+[1,.54,.22][i]*Math.exp(-(((f-p)/[175,225,300][i])**2)),0))/Math.sqrt(k)
   }
   osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(40),wave))
   const lfo=ctx.createOscillator(), depth=ctx.createGain()
   lfo.frequency.value=4.6+e.v*.21
   depth.gain.setValueAtTime(0,t)
   depth.gain.linearRampToValueAtTime(15,t+.24)
   lfo.connect(depth).connect(osc.detune)
   lfo.start(t);lfo.stop(end)
 }
 osc.frequency.setValueAtTime(hz*(pad?1:.972),t)
 osc.frequency.exponentialRampToValueAtTime(hz,t+.046)
 const amp=(pad?.055:e.v===0?.24:.146)*level
 gain.gain.setValueAtTime(0,t)
 gain.gain.linearRampToValueAtTime(amp,t+Math.min(e.len*.28,pad?.18:.034))
 gain.gain.linearRampToValueAtTime(amp*.83,end-Math.min(.085,e.len*.36))
 gain.gain.linearRampToValueAtTime(0,end)
 osc.connect(gain).connect(dest);osc.start(t);osc.stop(end)
}
export function bus(ctx,volume){
 const g=ctx.createGain(), c=ctx.createDynamicsCompressor()
 g.gain.value=volume
 c.threshold.value=-10;c.ratio.value=5
 g.connect(c).connect(ctx.destination)
 return g
}
export function download(data,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(data);a.download='Dumpster-Choir.'+name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export async function wav(s,parts,levels,volume){
 const rate=44100, duration=timings(s)[32]
 const ctx=new OfflineAudioContext(1,Math.ceil(rate*(parts.length*duration+.15)),rate)
 const g=bus(ctx,volume)
 parts.forEach((p,i)=>events(s,p).forEach(e=>sing(ctx,g,e,i*duration,s,levels[e.v])))
 const buf=(await ctx.startRendering()).getChannelData(0)
 const bytes=new ArrayBuffer(44+buf.length*2), view=new DataView(bytes)
 function str(i,t){[...t].forEach((c,k)=>view.setUint8(i+k,c.charCodeAt(0)))}
 function u(i,n){view.setUint32(i,n,true)}
 str(0,'RIFF');u(4,bytes.byteLength-8);str(8,'WAVEfmt ');u(16,16);u(20,65537)
 u(24,rate);u(28,2*rate);u(32,1048578);str(36,'data');u(40,buf.length*2)
 buf.forEach((v,i)=>view.setInt16(44+i*2,Math.min(1,Math.max(-1,v))*32767,true))
 download(new Blob([bytes],{type:'audio/wav'}),'wav')
}
export function midi(s,parts,levels){
 const word=n=>[n>>8&255,n&255]
 const variable=n=>{const a=[n&127];while(n>>=7)a.unshift(128|n&127);return a}
 const tempo=Math.round(60000000/s.bpm)
 const tracks=[],times=timings(s).map(t=>Math.round(t*s.bpm*8))
 for(const v of seq(7)){
   if(!levels[v]||(v===6&&!s.backing))continue
   const data=[0,255,81,3,tempo>>16,...word(tempo),0,192+v,v===6?0:52]
   const msgs=[]
   parts.forEach((p,b)=>events(s,p).filter(e=>e.v===v).forEach(e=>{
     msgs.push([b*7680+times[e.i],144+v,e.n,90],[b*7680+times[e.j],128+v,e.n,0])
   }))
   let last=0
   for(const [at,...msg] of msgs.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
     data.push(...variable(at-last),...msg);last=at
   }
   data.push(...variable(parts.length*7680-last),255,47,0)
   tracks.push([77,84,114,107,0,0,...word(data.length),...data])
 }
 if(!tracks.length)throw Error('Unmute a singer first.')
 download(new Blob([new Uint8Array([77,84,104,100,0,0,0,6,0,1,...word(tracks.length),1,224,...tracks.flat()])],{type:'audio/midi'}),'mid')
}
