// A single four-bar performance. No editor, listeners on the song store or autoplay.
import {stage} from './stage.js?v=230'
import {events,timings,starters} from './music.js?v=230'
import {buildFromStarter} from './storage.js?v=230'

const canvas=document.getElementById('choir-demo')
const button=document.getElementById('choir-listen')
if(canvas&&button){
  const draw=stage(canvas), song=buildFromStarter(starters[0])
  const notes=events(song,song.parts[0]),mix=[...song.level,song.bed].map(n=>n/100)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const duration=timings(song)[32]
  let audio,frame
  function rest(){
    draw([],song.enabled,mix,0,0,song.vowel,null,true)
    button.textContent='▶ Hear the choir'
    button.setAttribute('aria-pressed','false')
  }
  function stop(){
    cancelAnimationFrame(frame)
    audio?.close().catch(()=>{})
    audio=null
    rest()
  }
  rest()
  button.hidden=false
  button.onclick=async()=>{
    if(audio){stop();return}
    try{
      const ctx=audio=new AudioContext()
      button.textContent='■ Stop preview'
      button.setAttribute('aria-pressed','true')
      const [,{channel,bus,sing}]=await Promise.all([ctx.resume(),import('./sound.js?v=230')])
      if(audio!==ctx)return
      const master=bus(ctx,.64,null,song.space)
      const inputs=mix.map((level,i)=>channel(ctx,master,song.pan[i]||0).input)
      const start=ctx.currentTime+.06
      for(const e of notes)sing(ctx,inputs[e.v],e,start,song,mix[e.v])
      master.gain.setTargetAtTime(0,start+duration,.08)
      function animate(){
        if(ctx!==audio)return
        const t=ctx.currentTime-start
        if(t>duration+.36){stop();return}
        const active=[]
        for(const e of notes)if(e.v<6&&e.t<=t&&t<e.t+e.len)active[e.v]=e
        draw(active,song.enabled,mix,t,t,song.vowel,Math.max(0,t*song.bpm/60),reduced.matches)
        frame=requestAnimationFrame(animate)
      }
      animate()
    }catch{
      stop()
      button.textContent='Retry preview'
    }
  }
  window.addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio)stop()})
}
