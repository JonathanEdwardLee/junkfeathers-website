import {playbackSong,playbackNote} from './transport.js?v=230'
import {verticalStage,colors} from './stage.js?v=230'
import {events,timings,chordForBar,notes} from './music.js?v=230'
import {bus,channel,sing} from './sound.js?v=230'

const $=id=>document.getElementById(id)
export function scene(canvas,s,mix,fx=null){
 const strip=document.createElement('canvas')
 strip.width=240;strip.height=240
 const paint=verticalStage(strip),g=canvas.getContext('2d')
 g.imageSmoothingEnabled=false
 g.textAlign='center'
 function title(text,y,size,color='#fff'){
   g.fillStyle=color;g.font='bold '+size+'px monospace';g.fillText(text,360,y,660)
 }
 const activeFx=fx?['lofi','echo','slow','stutter'].filter(k=>fx[k]).map(k=>k.toUpperCase()):[]
 return ({letter,part,list},time,t,duration)=>{
   const active=[]
   for(const e of list)if(t>=e.t&&t<e.t+e.len)active[e.v]=e
   paint(active,s.enabled,mix,time,t,s.vowel,t*s.bpm/60,false)
   g.fillStyle='#000000';g.fillRect(0,0,720,1280)
   g.strokeStyle='#ffffff';g.lineWidth=4;g.strokeRect(18,18,684,1244)
   title('JUNKFEATHERS TECH // DC-01',68,20,'#9a9a9a')
   title((s.title||'DUMPSTER CHOIR').toUpperCase(),122,46,'#ffffff')
   g.strokeStyle='#ffffff';g.lineWidth=3;g.strokeRect(24,148,672,672)
   g.drawImage(strip,0,0,240,240,24,148,672,672)
   const bar=Math.min(3,Math.floor(t*4/duration))
   const ch=chordForBar(s,part,bar)
   title(letter+' / '+ch.name+' ('+ch.roman+')  ·  '+notes[s.key]+' '+s.scale.toUpperCase()+'  ·  '+s.bpm+' BPM',874,26,'#ffffff')
   g.fillStyle='#080808';g.fillRect(36,906,648,186)
   g.strokeStyle='#333333';g.lineWidth=2;g.strokeRect(36,906,648,186)
   for(let i=0;i<16;i++){
     g.fillStyle=i%4?'#1c1c1c':'#3a3a3a';g.fillRect(40+i*40,908,2,182)
   }
   for(const e of list)if(e.v<6){
     g.fillStyle=colors[e.v]
     const y=916+e.v*28+Math.min(16,Math.max(0,(84-e.n)/3))
     g.fillRect(40+640*e.t/duration,y,Math.max(4,640*e.len/duration-2),10)
   }
   g.fillStyle='#ffffff';g.fillRect(40+t*640/duration,908,3,182)
   const meta=(s.style||'CAMPFIRE').toUpperCase()+' · '+(s.space||'ALLEY').toUpperCase()+(activeFx.length?' · O-FX: '+activeFx.join('+'):'')
   title(meta,1144,20,'#a0a0a0')
   title('junkfeathers.com/dumpster-choir',1212,24,colors[0])
 }
}

export function record(ctx,s,order,mix,volume,fx=null){
 const dialog=$('film'),canvas=$('portrait'),video=$('preview'),link=$('clip'),status=$('report')
 const effSong=playbackSong(s,fx)
 const duration=timings(effSong)[32],total=duration*order.length
 const chunks=[],parts=[...order].map(letter=>{
   const part=effSong.parts['ABC'.indexOf(letter)]
   const list=events(effSong,part).filter(e=>mix[e.v]).map(e=>playbackNote(e,fx))
   return {letter,part,list}
 })
 let stream,recorder,frame,output,url,aborted=false
 function release(){
   cancelAnimationFrame(frame)
   document.removeEventListener('visibilitychange',visibility)
   output?.disconnect()
   if(recorder?.state==='recording')recorder.stop()
   stream?.getTracks().forEach(track=>track.stop())
 }
 function fail(message){
   aborted=true;release();canvas.hidden=true
   status.textContent=message;$('finish').textContent='Done'
 }
 function visibility(){
   if(document.hidden)fail('Recording interrupted. Stay on this tab while recording.')
 }
 dialog.onclose=()=>{
   aborted=true;release();video.pause();video.removeAttribute('src');video.load()
   if(url)URL.revokeObjectURL(url)
 }
 $('finish').onclick=()=>dialog.close()
 $('finish').textContent='Cancel'
 video.hidden=link.hidden=true;canvas.hidden=false
 dialog.showModal()
 if(!parts.some(p=>p.list.length))return fail('Add a note or turn on chord backing first.')
 try{
   const draw=scene(canvas,effSong,mix,fx)
   draw(parts[0],0,0,duration)
   const mimeType=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
   if(!mimeType)throw Error()
   const audio=ctx.createMediaStreamDestination()
   stream=canvas.captureStream(30)
   stream.addTrack(audio.stream.getAudioTracks()[0])
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:3800000})
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   recorder.onerror=()=>fail('Video encoding failed. Try another browser.')
   recorder.onstop=()=>{
     if(aborted)return
     if(!chunks.length)return fail('No frames captured. Try another browser.')
     const ext=mimeType.includes('mp4')?'mp4':'webm'
     url=URL.createObjectURL(new Blob(chunks,{type:mimeType}))
     canvas.hidden=true;video.hidden=link.hidden=false
     video.src=link.href=url;link.download='Dumpster-Choir.'+ext
     link.textContent='Save '+ext.toUpperCase()
     status.textContent='Preview your clip before saving.'
     document.dispatchEvent(new CustomEvent('jf:analytics-intent',{detail:{eventName:'choir_export',format:ext}}))
     $('finish').textContent='Done'
   }
   output=ctx.createGain()
   output.connect(bus(ctx,volume,audio,effSong.space||'Alley',fx,effSong.bpm))
   const inputs=mix.map((_,v)=>channel(ctx,output,effSong.pan[v]).input)
   function schedule(i){
     for(const e of parts[i].list)sing(ctx,inputs[e.v],e,start+i*duration,effSong,mix[e.v])
   }
   document.addEventListener('visibilitychange',visibility)
   recorder.start()
   const start=ctx.currentTime+.12
   schedule(0)
   let next=1
   function tick(){
     const time=Math.max(0,ctx.currentTime-start)
     if(time>=total+.15){release();return}
     if(next<parts.length&&time>=next*duration-.4)schedule(next++)
     const i=Math.min(parts.length-1,Math.floor(time/duration))
     draw(parts[i],time,Math.min(duration,time-i*duration),duration)
     const label='Recording · '+Math.ceil(Math.max(0,total-time))+'s left · Keep this tab open'
     if(status.textContent!==label)status.textContent=label
     frame=requestAnimationFrame(tick)
   }
   tick()
 }catch{fail('Video capture unavailable. Try another browser or WAV.')}
}
