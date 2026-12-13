import {playbackSong,playbackNote} from './transport.js?v=230'
import {diphthongs,vowels,seq,events,timings,roles,cast,diction} from './music.js?v=230'

const glottalCache=new WeakMap()
const noiseCache=new WeakMap()
const irCache=new WeakMap()

function glottalWave(ctx){
 if(glottalCache.has(ctx))return glottalCache.get(ctx)
 const n=48, real=new Float32Array(n), imag=new Float32Array(n)
 for(let k=1;k<n;k++){
   imag[k]=(k%2?1:0.84)/Math.pow(k,0.78)
 }
 const wave=ctx.createPeriodicWave(real,imag,{disableNormalization:false})
 glottalCache.set(ctx,wave)
 return wave
}

function noiseBuffer(ctx){
 if(noiseCache.has(ctx))return noiseCache.get(ctx)
 const len=Math.floor(ctx.sampleRate*0.8)
 const buf=ctx.createBuffer(1,len,ctx.sampleRate)
 const ch=buf.getChannelData(0)
 for(let i=0;i<len;i++)ch[i]=Math.random()*2-1
 noiseCache.set(ctx,buf)
 return buf
}

function impulseResponse(ctx,space){
 let map=irCache.get(ctx)
 if(!map){map=new Map();irCache.set(ctx,map)}
 if(map.has(space))return map.get(space)
 const cfg={
   'Alley':{dur:0.95,decay:2.7,damp:0.42,slap:0.055},
   'Cathedral':{dur:2.4,decay:1.85,damp:0.25,slap:0.095},
   'Tape Room':{dur:0.52,decay:3.8,damp:0.65,slap:0.028},
   'Dry':{dur:0.05,decay:8,damp:0.9,slap:0}
 }[space]||{dur:0.95,decay:2.7,damp:0.42,slap:0.055}
 const sr=ctx.sampleRate, len=Math.max(128,Math.floor(sr*cfg.dur))
 const buf=ctx.createBuffer(2,len,sr)
 for(let c=0;c<2;c++){
   const data=buf.getChannelData(c)
   let lp=0
   for(let i=0;i<len;i++){
     const t=i/len
     const env=Math.pow(1-t,cfg.decay)
     const raw=(Math.random()*2-1)*env
     lp=lp*cfg.damp+raw*(1-cfg.damp)
     data[i]=lp*0.55
   }
   if(cfg.slap){
     const tap=Math.min(len-1,Math.floor((cfg.slap+(c?0.011:0))*sr))
     data[tap]+=0.48
     const tap2=Math.min(len-1,Math.floor((cfg.slap*1.9+(c?0:0.014))*sr))
     data[tap2]+=0.24
   }
 }
 map.set(space,buf)
 return buf
}

// Keep the small-signal slope close to unity, even on quiet solo voices.
// An odd table size puts digital silence exactly on the centre sample.
function makeDistortionCurve(){
 return Float32Array.from({length:4097},(_,i)=>Math.tanh((i/2048-1)*13)/11.8)
}

export function channel(ctx,dest,pan=0){
 const gain=ctx.createGain(), stereo=ctx.createStereoPanner()
 stereo.pan.value=pan/100
 gain.connect(stereo).connect(dest)
 return {gain:gain.gain,pan:stereo.pan,input:gain,disconnect:()=>stereo.disconnect()}
}

export function fadeDisconnect(node,ctx){
 if(!node)return
 try{
   const now=ctx.currentTime
   if(node.gain){
     node.gain.cancelScheduledValues(now)
     node.gain.setValueAtTime(node.gain.value,now)
     node.gain.linearRampToValueAtTime(0,now+0.018)
     setTimeout(()=>{try{node.disconnect()}catch{}},30)
   }else node.disconnect()
 }catch{try{node.disconnect()}catch{}}
}


const sibilants={Shoo:[4100,2.2,0.055,0.09],Zip:[5800,3.4,0.032,0.08],Zap:[5200,3.0,0.034,0.085],Zoo:[4800,3.2,0.042,0.07]}
const plosives={Ba:[680,0.016,0.12],Bop:[720,0.018,0.14],Bom:[520,0.022,0.14],Bee:[880,0.016,0.11],Doo:[1350,0.015,0.11],Dum:[1050,0.018,0.13],Dah:[1250,0.016,0.11]}

// Dynamic 3-band formant vocal synthesizer with 8 selectable vocal personalities,
// diphthong morphs, real consonant transients, vibrato, and ensemble humanization.
export function sing(ctx,dest,e,start,s,level){
 if(!level)return
 const pad=e.v===6
 const persona=pad?'Classic':(s.personalities?.[e.v]||'Classic')
 const humanize=pad||persona==='Robot'||persona==='Chip'?0:(((e.v*7+(e.i||0)*3)%9)*0.0014)
 const t=start+e.t+humanize, end=Math.max(t+0.04,start+e.t+e.len)
 const dur=end-t
 const osc=ctx.createOscillator(), gain=ctx.createGain()
 const hz=440*2**((e.n-69)/12)
 const clipped=['Zip','Zap'].includes(e.syllable)
 const hum=['Bom','Dum'].includes(e.syllable)

 if(pad){
   osc.type=s.timbre==='Soft sine'?'sine':'triangle'
   const lp=ctx.createBiquadFilter()
   lp.type='lowpass';lp.frequency.value=s.timbre==='Pluck'?2400:1350
   osc.connect(lp).connect(gain)
 }else if(persona==='Chip'){
   // Bright retro square-wave chiptune voice
   osc.type='square'
   const lp=ctx.createBiquadFilter()
   lp.type='lowpass';lp.frequency.value=2600
   osc.connect(lp).connect(gain)
 }else{
   if(persona==='Robot')osc.type='sawtooth'
   else if(persona==='Ghost')osc.type='triangle'
   else osc.setPeriodicWave(glottalWave(ctx))

   let size=[1.0,1.07,0.93,0.78,1.16,0.86][e.v]
   if(persona==='Monster')size*=0.68
   else if(persona==='Ghost')size*=1.14
   else if(persona==='Opera')size*=1.04

   const targetV=vowels[e.vowel||s.vowel]||vowels.Ah
   const morph=diphthongs[e.syllable]
   const startV=morph?vowels[morph[0]]:targetV
   const endV=morph?vowels[morph[1]]:targetV
   const morphDur=morph?Math.min(dur*0.55,morph[2]*(persona==='Human-ish'?1.2:1)):0

   const qs=persona==='Robot'?[13,16,18]:persona==='Opera'?[8,10,14]:persona==='Ghost'?[4.5,6,8]:[6.5,8.5,11.5]
   const weights=persona==='Opera'?[1.0,0.65,0.44]:persona==='Crooner'?[1.0,0.42,0.14]:[1.0,0.58,0.24]
   for(let f=0;f<3;f++){
     const bp=ctx.createBiquadFilter(), fg=ctx.createGain()
     bp.type='bandpass';bp.Q.value=qs[f]
     const f0=Math.min(7500,startV[f]*size)
     const f1=Math.min(7500,endV[f]*size)
     bp.frequency.setValueAtTime(f0,t)
     if(morphDur>0)bp.frequency.exponentialRampToValueAtTime(f1,t+morphDur)
     if(hum){
       const mm=Math.min(7500,vowels.Mm[f]*size)
       bp.frequency.setValueAtTime(f1,t+dur*0.42)
       bp.frequency.exponentialRampToValueAtTime(mm,Math.min(end,t+dur*0.72))
     }
     fg.gain.value=weights[f]
     osc.connect(bp).connect(fg).connect(gain)
   }

   // Chest-voice / sub-growl body
   const body=ctx.createBiquadFilter(), bodyG=ctx.createGain()
   body.type='lowpass';body.frequency.value=Math.max(220,hz*(persona==='Crooner'?1.8:1.5))
   bodyG.gain.value=[0.22,0.18,0.26,0.42,0.14,0.34][e.v]*(persona==='Monster'?1.7:persona==='Crooner'?1.35:1)
   osc.connect(body).connect(bodyG).connect(gain)

   // Monster sub-octave growl
   if(persona==='Monster'){
     const sub=ctx.createOscillator(), subG=ctx.createGain()
     sub.type='sawtooth';sub.frequency.value=hz*0.5
     const subLp=ctx.createBiquadFilter();subLp.type='lowpass';subLp.frequency.value=320
     subG.gain.value=0.35
     sub.connect(subLp).connect(subG).connect(gain)
     sub.start(t);sub.stop(end+0.02)
   }

   // Ghost / Human-ish airy breath noise layer
   if(persona==='Ghost'||persona==='Human-ish'){
     const br=ctx.createBufferSource(), bf=ctx.createBiquadFilter(), bg=ctx.createGain()
     br.buffer=noiseBuffer(ctx);br.loop=true
     bf.type='bandpass';bf.frequency.value=persona==='Ghost'?2200:2900;bf.Q.value=2.4
     bg.gain.value=persona==='Ghost'?0.18:0.06
     br.connect(bf).connect(bg).connect(gain)
     br.start(t);br.stop(end+0.02)
   }

   // Personality-tailored vibrato
   if(persona!=='Robot'){
     const lfo=ctx.createOscillator(), depth=ctx.createGain()
     lfo.frequency.value=persona==='Opera'?5.9:persona==='Crooner'?5.2:persona==='Monster'?3.4:4.7+e.v*0.24
     const baseDepth=[13,17,11,6,21,9][e.v]
     const vibDepth=persona==='Opera'?baseDepth*2.1:persona==='Crooner'?baseDepth*1.6:persona==='Ghost'?baseDepth*1.4:persona==='Human-ish'?baseDepth*1.1:baseDepth
     depth.gain.setValueAtTime(0,t)
     depth.gain.setValueAtTime(0,t+Math.min(.11,dur*.2))
     depth.gain.linearRampToValueAtTime(vibDepth*Math.min(1,dur/.35),t+Math.min(.35,dur*.65))
     depth.gain.linearRampToValueAtTime(vibDepth*.35,end)
     lfo.connect(depth).connect(osc.detune)
     lfo.start(t);lfo.stop(end+0.02)
   }

   // Consonant transient bursts
   const sib=sibilants[e.syllable]
   const plo=plosives[e.syllable]
   if(sib||plo){
     const ns=ctx.createBufferSource(), nf=ctx.createBiquadFilter(), ng=ctx.createGain()
     ns.buffer=noiseBuffer(ctx)
     if(sib){
       nf.type='bandpass';nf.frequency.value=sib[0];nf.Q.value=sib[1]
       ng.gain.setValueAtTime(0.0001,t)
       ng.gain.linearRampToValueAtTime(sib[3]*level,t+0.008)
       ng.gain.exponentialRampToValueAtTime(0.0001,t+sib[2])
       ns.connect(nf).connect(ng).connect(dest)
       ns.start(t);ns.stop(t+sib[2]+0.01)
     }else if(plo){
       nf.type='bandpass';nf.frequency.value=plo[0];nf.Q.value=1.8
       ng.gain.setValueAtTime(plo[2]*level,t)
       ng.gain.exponentialRampToValueAtTime(0.0001,t+plo[1])
       ns.connect(nf).connect(ng).connect(dest)
       ns.start(t);ns.stop(t+plo[1]+0.01)
     }
   }
 }

 const onset=persona==='Robot'||persona==='Chip'?1:({Zip:1.07,Zap:1.10,Zoo:0.86,Bee:0.96,Dah:0.94,Wee:0.79,Ya:0.83,Bom:1.06,Dum:1.04,Wah:0.75,La:0.92,Doo:0.96,Ba:0.94,Shoo:0.89,Bop:0.95})[e.syllable]
 osc.frequency.setValueAtTime(hz*(pad?1:onset||0.975),t)
 osc.frequency.exponentialRampToValueAtTime(hz,t+(['Wah','Wee','Ya','Zoo'].includes(e.syllable)?0.095:persona==='Crooner'?0.07:0.04))

 // Plucked notes decay early, so give them a stronger attack and a longer body.
 const padGain=s.timbre==='Pluck' ? 0.116:s.timbre==='Soft sine' ? 0.045:.055
 const voiceGain=persona==='Chip' ? 0.071:(e.v===0 ? 0.34:.22)*(persona==='Monster' ? 0.83:persona==='Opera'?1.28:1)
 const expressive=!pad&&persona!=='Chip'&&persona!=='Robot'
 const stress=expressive?(e.phraseStart||e.i%8===0?1.06:e.i%2 ? 0.94:1):1
 const balance=[1,1.38,1.23,1,1.52,1.08]
 const amp=(pad?padGain:voiceGain*balance[e.v])*level*stress
 const baseAtt=({Zip:0.008,Zap:0.007,Zoo:0.058,Bee:0.011,Dah:0.014,Wee:0.056,Ya:0.042,Bom:0.012,Dum:0.01,Doo:0.013,Ba:0.009,La:0.028,Wah:0.082,Shoo:0.062,Bop:0.011})[e.syllable]||0.032
 const attack=persona==='Ghost'||persona==='Opera'?baseAtt*1.9:persona==='Chip'?0.006:baseAtt
 gain.gain.setValueAtTime(0.0001,t)
 gain.gain.linearRampToValueAtTime(amp,t+Math.min(dur*0.32,pad?(s.timbre==='Pluck'?0.006:0.16):attack))
 const release=clipped?t+Math.min(0.24,dur*0.75):expressive&&e.phraseEnd?end-Math.min(.045,dur*.09):end
 if(expressive&&!hum&&dur>.44){
   // Lean into long vowels, then ease back before the next consonant.
   gain.gain.linearRampToValueAtTime(amp*.88,t+dur*.34)
   gain.gain.linearRampToValueAtTime(amp*(persona==='Opera'?1.14:1.04),t+dur*.59)
 }
 if(hum){
   gain.gain.linearRampToValueAtTime(amp*0.44,t+dur*0.52)
   osc.frequency.exponentialRampToValueAtTime(hz*0.978,end)
 }
 if(pad&&s.timbre==='Pluck')gain.gain.exponentialRampToValueAtTime(amp*0.055,t+dur*0.92)
 else gain.gain.linearRampToValueAtTime(amp*(hum?0.32:0.85),Math.max(t+0.01,release-Math.min(0.08,(release-t)*0.34)))
 gain.gain.linearRampToValueAtTime(0.0001,release)
 gain.connect(dest);osc.start(t);osc.stop(end+0.02)
 return gain
}

export function auditionNote(ctx,dest,v,n,s){
 const voice=diction(s,v,0)
 const ch=channel(ctx,dest,s.pan?.[v]||0)
 const t=ctx.currentTime+0.01
 sing(ctx,ch.input,{v,n,t:0,len:0.24,...voice},t,s,0.85)
 setTimeout(()=>ch.disconnect(),420)
}

export function bus(ctx,volume,recording,space='Alley',initialFx=null,initialBpm=96){
 const g=ctx.createGain()
 const dry=ctx.createGain(), wet=ctx.createGain()
 wet.gain.value=0
 const conv=ctx.createConvolver()
 const c=ctx.createDynamicsCompressor()
 g.gain.value=volume
 c.threshold.value=-11;c.ratio.value=4.5;c.attack.value=0.006;c.release.value=0.14

 // O-FX live & export-consistent effect chain
 const fxIn=ctx.createGain()
 const lofiHp=ctx.createBiquadFilter(), lofiLp=ctx.createBiquadFilter(), lofiDrive=ctx.createWaveShaper()
 lofiHp.type='highpass';lofiHp.frequency.value=20
 lofiLp.type='lowpass';lofiLp.frequency.value=20000
 lofiDrive.curve=makeDistortionCurve()
 const clean=ctx.createGain(),dirty=ctx.createGain(),returnTrim=ctx.createGain()
 dirty.gain.value=0

 // Tape Slow: modulated delay creates authentic tape pitch sag & flutter
 const tapeDelay=ctx.createDelay(0.2), tapeDepth=ctx.createGain(), tapeLfo=ctx.createOscillator()
 tapeDelay.delayTime.value=0.012
 tapeLfo.type='sine';tapeLfo.frequency.value=1.35
 tapeDepth.gain.value=0
 tapeLfo.connect(tapeDepth).connect(tapeDelay.delayTime)
 tapeLfo.start()

 // Alley Echo: tempo-synced dotted-eighth delay with adjustable feedback
 const echoDelay=ctx.createDelay(1.5), echoFb=ctx.createGain(), echoWet=ctx.createGain()
 echoDelay.delayTime.value=0.35;echoFb.gain.value=0.48;echoWet.gain.value=0

 // Stutter: rhythmic 16th-note chopper + micro repeat slap
 const stutterGate=ctx.createGain(), stutterDelay=ctx.createDelay(0.5), stutterWet=ctx.createGain()
 stutterGate.gain.value=1;stutterDelay.delayTime.value=0.12;stutterWet.gain.value=0
 let stutterLfo=null, stutterDepth=null

 const wetMap={'Alley':0.24,'Cathedral':0.38,'Tape Room':0.17,'Dry':0}
 function setSpace(name='Alley'){
   const w=wetMap[name]??0.24
   if(w>0)conv.buffer=impulseResponse(ctx,name)
   wet.gain.setTargetAtTime(w,ctx.currentTime,0.02)
   dry.gain.setTargetAtTime(1-w*0.25,ctx.currentTime,0.02)
 }
 setSpace(space)

 g.connect(dry).connect(fxIn)
 g.connect(conv).connect(wet).connect(fxIn)
 // A smooth crossfade avoids instant gain jumps when tapping the pad.
 fxIn.connect(lofiHp)
 lofiHp.connect(clean).connect(lofiLp)
 lofiHp.connect(lofiDrive).connect(dirty).connect(lofiLp)
 lofiLp.connect(tapeDelay)
 tapeDelay.connect(stutterGate)
 // Parallel Alley Echo
 tapeDelay.connect(echoDelay)
 echoDelay.connect(echoFb).connect(echoDelay)
 echoDelay.connect(echoWet).connect(stutterGate)
 // Parallel Stutter micro-repeat
 stutterGate.connect(stutterDelay).connect(stutterWet).connect(returnTrim)
 stutterGate.connect(returnTrim).connect(c).connect(ctx.destination)
 if(recording)c.connect(recording)


 g.setSpace=setSpace
 g.setFx=(fx={},bpm=96)=>{
   const now=ctx.currentTime
   const isLofi=!!fx.lofi, isSlow=!!fx.slow, isEcho=!!fx.echo, isStutter=!!fx.stutter
   const amt=Math.max(0.2,Math.min(1,(fx.intensity??75)/100))
   lofiHp.frequency.setTargetAtTime(isLofi?90+amt*125:20,now,0.02)
   lofiLp.frequency.setTargetAtTime(isSlow?1050:isLofi?3400-amt*1400:20000,now,0.025)
   const blend=isLofi ? 0.35+.65*amt:0
   clean.gain.setTargetAtTime(1-blend,now,.012)
   dirty.gain.setTargetAtTime(blend,now,.012)
   const echoMix=isEcho ? 0.23+amt*.32:0
   const feedback=.3+amt*.32
   // Compensate for energy from the repeat and its geometric feedback tail.
   const trim=1/Math.sqrt(1+echoMix**2/(1-feedback**2))
   returnTrim.gain.setTargetAtTime(trim*(isStutter?1.21:1)*(isSlow ? 0.91:1),now,.014)
   tapeDepth.gain.setTargetAtTime(isSlow?0.0045*amt:0,now,0.03)
   echoDelay.delayTime.setTargetAtTime(Math.min(1.4,(60/bpm)*0.75),now,0.02)
   echoFb.gain.setTargetAtTime(feedback,now,0.02)
   echoWet.gain.setTargetAtTime(echoMix,now,0.02)
   stutterDelay.delayTime.setTargetAtTime(Math.min(0.45,(60/bpm)*0.25),now,0.02)
   stutterWet.gain.setTargetAtTime(isStutter?0.42:0,now,0.02)
   if(isStutter&&!stutterLfo){
     stutterLfo=ctx.createOscillator()
     stutterDepth=ctx.createGain()
     stutterLfo.type='square'
     stutterLfo.frequency.value=(bpm/60)*4
     stutterDepth.gain.value=0.48
     stutterGate.gain.setValueAtTime(0.52,now)
     stutterLfo.connect(stutterDepth).connect(stutterGate.gain)
     stutterLfo.start(now)
   }else if(!isStutter&&stutterLfo){
     try{stutterLfo.stop();stutterLfo.disconnect();stutterDepth.disconnect()}catch{}
     stutterLfo=stutterDepth=null
     stutterGate.gain.setTargetAtTime(1,now,0.015)
   }else if(isStutter&&stutterLfo){
     stutterLfo.frequency.setTargetAtTime((bpm/60)*4,now,0.02)
   }
 }
 if(initialFx)g.setFx(initialFx,initialBpm)
 return g
}

export function download(data,name,prefix='Dumpster-Choir'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(data);a.download=prefix+'.'+name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

function encodeWavBuffer(result,rate){
 const buf=result.getChannelData(0),right=result.getChannelData(1)
 const bytes=new ArrayBuffer(44+buf.length*4), view=new DataView(bytes)
 const str=(i,t)=>[...t].forEach((c,k)=>view.setUint8(i+k,c.charCodeAt(0)))
 const u=(i,n)=>view.setUint32(i,n,true)
 str(0,'RIFF');u(4,bytes.byteLength-8);str(8,'WAVEfmt ');u(16,16);u(20,131073)
 u(24,rate);u(28,4*rate);u(32,1048580);str(36,'data');u(40,buf.length*4)
 const pcm=v=>Math.min(1,Math.max(-1,v))*32767
 buf.forEach((v,i)=>{
   view.setInt16(44+i*4,pcm(v),true)
   view.setInt16(46+i*4,pcm(right[i]),true)
 })
 return new Blob([bytes],{type:'audio/wav'})
}

export async function wav(s,parts,levels,volume,fx=null){
 const rate=44100
 const effSong=playbackSong(s,fx)
 const duration=timings(effSong)[32]
 const tail=s.space==='Cathedral'?2.2:s.space==='Dry'?0.2:1.0
 const ctx=new OfflineAudioContext(2,Math.ceil(rate*(parts.length*duration+tail)),rate)
 const g=bus(ctx,volume,null,s.space||'Alley',fx,effSong.bpm)
 const inputs=seq(7).map(v=>channel(ctx,g,s.pan[v]).input)
 parts.forEach((p,i)=>events(effSong,p).forEach(e=>{
   const ev=playbackNote(e,fx)
   sing(ctx,inputs[e.v],ev,i*duration,effSong,levels[e.v])
 }))
 const result=await ctx.startRendering()
 const slug=(s.title||'Dumpster-Choir').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'Dumpster-Choir'
 download(encodeWavBuffer(result,rate),'wav',slug)
}

export async function wavStems(s,parts,levels,volume,fx=null){
 s=playbackSong(s,fx)
 const rate=44100
 const duration=timings(s)[32]
 const tail=s.space==='Cathedral'?2.2:s.space==='Dry'?0.2:1.0
 const slug=(s.title||'Dumpster-Choir').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'Dumpster-Choir'
 let exported=0
 for(let v=0;v<7;v++){
   if(!levels[v]||(v===6&&!s.backing))continue
   const ctx=new OfflineAudioContext(2,Math.ceil(rate*(parts.length*duration+tail)),rate)
   const g=bus(ctx,volume,null,s.space||'Alley',fx,s.bpm)
   const input=channel(ctx,g,s.pan[v]||0).input
   parts.forEach((p,i)=>events(s,p).filter(e=>e.v===v).forEach(e=>sing(ctx,input,playbackNote(e,fx),i*duration,s,levels[v])))
   const result=await ctx.startRendering()
   const label=v<6?`${String(v+1).padStart(2,'0')}-${cast[v]}-${roles[v]}`:'07-Chords'
   download(encodeWavBuffer(result,rate),'wav',`${slug}_${label}`)
   exported++
   await new Promise(r=>setTimeout(r,180))
 }
 return exported
}

export function midi(s,parts,levels){
 const word=n=>[n>>8&255,n&255]
 const variable=n=>{const a=[n&127];while(n>>=7)a.unshift(128|n&127);return a}
 const tempo=Math.round(60000000/s.bpm)
 const tracks=[],times=timings(s).map(t=>Math.round(t*s.bpm*8))
 for(const v of seq(7)){
   if(!levels[v]||(v===6&&!s.backing))continue
   const name=v<6?`${cast[v]} (${roles[v]})`:'Chords'
   const data=[0,255,3,name.length,...new TextEncoder().encode(name),0,255,81,3,tempo>>16,...word(tempo),0,192+v,v===6?0:52,0,176+v,10,Math.round(63.5*(1+(s.pan[v]||0)/100)),0,176+v,7,Math.min(127,Math.round(110*levels[v]))]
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
 const slug=(s.title||'Dumpster-Choir').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'Dumpster-Choir'
 download(new Blob([new Uint8Array([77,84,104,100,0,0,0,6,0,1,...word(tracks.length),1,224,...tracks.flat()])],{type:'audio/midi'}),'mid',slug)
}
