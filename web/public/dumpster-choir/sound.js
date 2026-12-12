import {vowels,seq,events,timings,roles} from './music.js?v=110'
export function channel(ctx,dest,pan=0){
 const gain=ctx.createGain(), stereo=ctx.createStereoPanner()
 stereo.pan.value=pan/100
 gain.connect(stereo).connect(dest)
 return {gain:gain.gain,pan:stereo.pan,input:gain,disconnect:()=>stereo.disconnect()}
}
// An oscillator with a vowel-shaped harmonic spectrum, a short scoop and delayed vibrato.
export function sing(ctx,dest,e,start,s,level){
 if(!level)return
 const t=start+e.t, end=t+e.len, pad=e.v===6
 const osc=ctx.createOscillator(), gain=ctx.createGain()
 const hz=440*2**((e.n-69)/12)
 if(pad)osc.type=s.timbre==='Soft sine'?'sine':'triangle'
 else{
   const peaks=vowels[e.vowel||s.vowel], size=[1,.98,.93,.77,1.14,.87][e.v]
   const warmth=[.53,.69,.45,.79,.38,.62][e.v]
   const wave=new Float32Array(40)
   for(let k=1;k<wave.length;k++){
     const f=k*hz/size
     wave[k]=(.55/k+peaks.reduce((a,p,i)=>a+[1,.54,.22][i]*Math.exp(-(((f-p)/[175,225,300][i])**2)),0))/k**warmth
   }
   osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(40),wave))
   const lfo=ctx.createOscillator(), depth=ctx.createGain()
   lfo.frequency.value=4.6+e.v*.21
   depth.gain.setValueAtTime(0,t)
   depth.gain.linearRampToValueAtTime([14,19,11,6,23,9][e.v],t+.24)
   lfo.connect(depth).connect(osc.detune)
   lfo.start(t);lfo.stop(end)
 }
 // Popped consonants, glides and closed-mouth endings share the
 // note clock with the stage, WAV render and video recorder.
 const clipped=['Zip','Zap'].includes(e.syllable)
 const hum=['Bom','Dum'].includes(e.syllable)
 const onset=({Zip:1.08,Zap:1.12,Zoo:.84,Bee:.96,Dah:.93,Wee:.76,Ya:.81,Bom:1.07,Dum:1.04,Wah:.72,La:.91,Doo:.96,Ba:.94,Shoo:.87,Bop:.94})[e.syllable]
 osc.frequency.setValueAtTime(hz*(pad?1:onset||.972),t)
 osc.frequency.exponentialRampToValueAtTime(hz,t+(['Wah','Wee','Ya','Zoo'].includes(e.syllable)?.107:.046))
 const amp=(pad?.055:e.v===0?.24:.146)*level
 const attack=({Zip:.008,Zap:.007,Zoo:.066,Bee:.011,Dah:.015,Wee:.064,Ya:.048,Bom:.012,Dum:.01,Doo:.014,Ba:.009,La:.032,Wah:.095,Shoo:.075,Bop:.011})[e.syllable]||.034
 gain.gain.setValueAtTime(0,t)
 gain.gain.linearRampToValueAtTime(amp,t+Math.min(e.len*.28,pad?(s.timbre==='Pluck'?.006:.18):attack))
 const release=clipped?t+Math.min(.25,e.len*.75):end
 if(hum){
   gain.gain.linearRampToValueAtTime(amp*.42,t+e.len*.55)
   osc.frequency.exponentialRampToValueAtTime(hz*.975,end)
 }
 if(pad&&s.timbre==='Pluck')gain.gain.exponentialRampToValueAtTime(amp*.025,t+e.len*.85)
 else gain.gain.linearRampToValueAtTime(amp*(hum?.31:.83),release-Math.min(.085,(release-t)*.36))
 gain.gain.linearRampToValueAtTime(0,release)
 osc.connect(gain).connect(dest);osc.start(t);osc.stop(end)
 return gain
}
export function bus(ctx,volume,recording){
 const g=ctx.createGain(), c=ctx.createDynamicsCompressor()
 g.gain.value=volume
 c.threshold.value=-10;c.ratio.value=5
 g.connect(c).connect(ctx.destination)
 if(recording)c.connect(recording)
 return g
}
export function download(data,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(data);a.download='Dumpster-Choir.'+name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export async function wav(s,parts,levels,volume){
 const rate=44100, duration=timings(s)[32]
 const ctx=new OfflineAudioContext(2,Math.ceil(rate*(parts.length*duration+.15)),rate)
 const g=bus(ctx,volume)
 const inputs=seq(7).map(v=>channel(ctx,g,s.pan[v]).input)
 parts.forEach((p,i)=>events(s,p).forEach(e=>sing(ctx,inputs[e.v],e,i*duration,s,levels[e.v])))
 const result=await ctx.startRendering(),buf=result.getChannelData(0),right=result.getChannelData(1)
 const bytes=new ArrayBuffer(44+buf.length*4), view=new DataView(bytes)
 function str(i,t){[...t].forEach((c,k)=>view.setUint8(i+k,c.charCodeAt(0)))}
 function u(i,n){view.setUint32(i,n,true)}
 str(0,'RIFF');u(4,bytes.byteLength-8);str(8,'WAVEfmt ');u(16,16);u(20,131073)
 u(24,rate);u(28,4*rate);u(32,1048580);str(36,'data');u(40,buf.length*4)
 const pcm=v=>Math.min(1,Math.max(-1,v))*32767
 buf.forEach((v,i)=>{
   view.setInt16(44+i*4,pcm(v),true)
   view.setInt16(46+i*4,pcm(right[i]),true)
 })
 download(new Blob([bytes],{type:'audio/wav'}),'wav')
}
export function midi(s,parts,levels){
 const word=n=>[n>>8&255,n&255]
 const variable=n=>{const a=[n&127];while(n>>=7)a.unshift(128|n&127);return a}
 const tempo=Math.round(60000000/s.bpm)
 const tracks=[],times=timings(s).map(t=>Math.round(t*s.bpm*8))
 for(const v of seq(7)){
   if(!levels[v]||(v===6&&!s.backing))continue
   const name=roles[v]||'Chords'
   const data=[0,255,3,name.length,...new TextEncoder().encode(name),0,255,81,3,tempo>>16,...word(tempo),0,192+v,v===6?0:52,0,176+v,10,Math.round(63.5*(1+(s.pan[v]||0)/100)),0,176+v,7,Math.round(110*levels[v])]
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
