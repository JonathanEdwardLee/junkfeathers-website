import {stage,colors} from './stage.js?v=100'
import {events,timings,chord,notes} from './music.js?v=100'
import {bus,channel,sing} from './sound.js?v=100'

const $=id=>document.getElementById(id)
export function scene(canvas,s,mix){
 const strip=document.createElement('canvas')
 strip.width=480;strip.height=114
 const paint=stage(strip,160),g=canvas.getContext('2d')
 g.imageSmoothingEnabled=false
 g.textAlign='center'
 function title(text,y,size,color='#fff'){
   g.fillStyle=color;g.font='bold '+size+'px monospace';g.fillText(text,360,y,650)
 }
 return ({letter,part,list},time,t,duration)=>{
   const active=[]
   for(const e of list)if(t>=e.t&&t<e.t+e.len)active[e.v]=e
   paint(active,s.enabled,mix,time,t,s.vowel,t*s.bpm/60,false)
   g.fillStyle='#090910';g.fillRect(0,0,720,1280)
   title('J U N K F E A T H E R S   T E C H',85,20,colors[0])
   title('DUMPSTER CHOIR',150,64)
   for(let row=0;row<2;row++)g.drawImage(strip,row*240,0,240,114,0,184+row*350,720,342)
   const bar=Math.min(3,Math.floor(t*4/duration))
   title(letter+'  /  '+chord(s,part.chords[bar]).name+'   ·   '+notes[s.key]+' '+s.scale+'   ·   '+s.bpm+' BPM',943,30)
   for(let i=0;i<16;i++){
     g.fillStyle=i%4?'#242432':'#424251';g.fillRect(40+i*40,970,2,150)
   }
   for(const e of list)if(e.v<6){
     g.fillStyle=colors[e.v]
     const y=975+e.v*24+Math.min(14,Math.max(0,(84-e.n)/3))
     g.fillRect(40+640*e.t/duration,y,640*e.len/duration-2,8)
   }
   g.fillStyle='white';g.fillRect(40+t*640/duration,970,3,150)
   title('junkfeathers.com/dumpster-choir',1180,25,'#c8c8d8')
 }
}

export function record(ctx,s,order,mix,volume){
 const dialog=$('film'),canvas=$('portrait'),video=$('preview'),link=$('clip'),status=$('report')
 const duration=timings(s)[32],total=duration*order.length
 const chunks=[],parts=[...order].map(letter=>{
   const part=s.parts['ABC'.indexOf(letter)]
   return {letter,part,list:events(s,part).filter(e=>mix[e.v])}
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
   const draw=scene(canvas,s,mix)
   draw(parts[0],0,0,duration)
   const mimeType=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
   if(!mimeType)throw Error()
   const audio=ctx.createMediaStreamDestination()
   stream=canvas.captureStream(30)
   stream.addTrack(audio.stream.getAudioTracks()[0])
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:3500000})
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
     $('finish').textContent='Done'
   }
   output=ctx.createGain()
   output.connect(bus(ctx,volume,audio))
   const inputs=mix.map((_,v)=>channel(ctx,output,s.pan[v]).input)
   function schedule(i){
     for(const e of parts[i].list)sing(ctx,inputs[e.v],e,start+i*duration,s,mix[e.v])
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
 }catch{fail('Video capture unavailable. Try another browser or export WAV.')}
}
