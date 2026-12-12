import {roles as names,patterns,notes,scales,styles,vowels,seq,nearest,inScale,chord,rows,generate,guess,timings,events} from './music.js?v=3'
import {channel,bus,sing,download,wav,midi} from './sound.js?v=3'
import {stage,colors} from './stage.js?v=3'
const $=id=>document.getElementById(id), key='jf-dc-01-v1'
const options={key:notes,scale:Object.keys(scales),bpm:seq(201).map(i=>i+40),groove:['Straight','Lilt','Swing'],style:styles,vowel:Object.keys(vowels),pattern:Object.keys(patterns),chaos:seq(11).map(i=>i*10)}
const defaultPan=[0,-25,25,0,48,-48]
const defaults=()=>({pattern:'Vowel',enabled:Array(6).fill(true),pan:defaultPan.slice(),level:Array(6).fill(85)})
let s={...defaults(),key:9,scale:'Minor',bpm:96,groove:0,style:'Campfire',vowel:'Ah',count:6,chaos:30,
 lockLead:false,lockChords:false,backing:true,snap:false,chain:false,
 parts:seq(3).map(()=>({lead:Array(32).fill(0),chords:[0,5,2,6]}))}
s.parts.forEach(p=>generate(s,p,'roll'))
s.parts[0].lead=[69,-1,72,71,69,-1,64,0,65,-1,69,67,65,-1,64,0,64,-1,67,69,72,-1,71,0,67,-1,71,69,67,-1,-1,0]
function decode(raw){
 const rawSong=JSON.parse(raw)
 const a={...defaults(),...rawSong}
 const arr=(x,n,f)=>Array.isArray(x)&&x.length===n&&x.every(f)
 const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
 if(!index(a.count-1,6))throw Error()
 if(!rawSong.enabled)a.enabled=seq(6).map(i=>i<a.count)
 a.count=6
 if(!arr(a.enabled,6,x=>typeof x==='boolean')||!arr(a.level,6,x=>index(x,101))||
    !arr(a.pan,6,x=>Number.isInteger(x)&&Math.abs(x)<=100))throw Error()
 for(const k in options)if(['key','groove'].includes(k)?!index(a[k],options[k].length):!options[k].includes(a[k]))throw Error()
 for(const k of flags)if(typeof a[k]!=='boolean')throw Error()
 if(!arr(a.parts,3,p=>arr(p.lead,32,x=>x===-1||x===0||rows.includes(x))&&arr(p.chords,4,d=>index(d,7))))throw Error()
 return a
}
const flags=['lockLead','lockChords','backing','snap','chain']
try{if(localStorage.getItem(key))s=decode(localStorage.getItem(key))}catch{}
let part=0,solo=-1,guide=0,pass=0,muted=new Set(),history=[],future=[]
let ctx,master,loopBus,playing=false,beat=-1,timer,run=0
const paintStage=stage($('stage')), grid=$('grid'), pen=grid.getContext('2d')
const current=()=>s.parts[part], msg=t=>$('status').textContent=t
function snapshot(){history.push(JSON.stringify(s));if(history.length>80)history.shift();future=[]}
function edit(fn,keepTime=false){snapshot();fn();refresh(keepTime)}
function travel(from,to){if(from.length){to.push(JSON.stringify(s));s=decode(from.pop());refresh()}}
$('undo').onclick=()=>travel(history,future)
$('redo').onclick=()=>travel(future,history)
function button(parent,label,act,on){
 const b=document.createElement('button')
 b.textContent=label;b.onclick=act
 if(on!==undefined)b.setAttribute('aria-pressed',on)
 $(parent).append(b);return b
}
function menu(parent,label,items,index,act){
 const l=document.createElement('label'), select=document.createElement('select')
 l.textContent=label
 items.forEach(x=>select.add(new Option(x)))
 select.selectedIndex=index
 select.onchange=()=>act(select.selectedIndex)
 l.append(select);$(parent).append(l);return select
}
const menus={}
Object.keys(options).forEach((k,i)=>{
 menus[k]=menu('settings',['Key','Scale','BPM','Groove','Harmony','Vowel','Syllables','Chaos %'][i],options[k],0,
   j=>edit(()=>{s[k]=['key','groove'].includes(k)?j:options[k][j]},k==='chaos'))
})
for(const k of flags)$(k).onchange=()=>edit(()=>s[k]=$(k).checked,true)
function levels(round=pass){
 const levels=seq(7).map(v=>v===6?Number(s.backing&&solo<0):Number(s.enabled[v]&&!muted.has(v)&&(solo<0||solo===v))*s.level[v]/100)
 if($('fade').checked)levels[guide]*=Math.max(0,1-round/7)
 return levels
}
// Keep the controls mounted so a keyboard or touch player can toggle on the beat.
const strips=names.map((n,i)=>{
 const pair=document.createElement('div')
 pair.id='voice'+i;$('singers').append(pair)
 const b=button(pair.id,n,()=>edit(()=>{
   s.enabled[i]=!s.enabled[i]
   if(solo===i)solo=-1
   muted.delete(i)
   if(guide===i)$('fade').checked=false
 },true))
 b.setAttribute('aria-label',n)
 b.title='Turn '+n+' on or off'
 const readout=document.createElement('span')
 readout.setAttribute('aria-hidden','true');b.append(readout)
 const m=button(pair.id,'Mute',()=>{
   if(solo===i)solo=-1
   muted.has(i)?muted.delete(i):muted.add(i)
   mixChanged()
 })
 const soloButton=button(pair.id,'Solo',()=>{
   solo=solo===i?-1:i;muted.delete(i);$('fade').checked=false;mixChanged()
 })
 soloButton.setAttribute('aria-label','Solo '+n)
 const g=button('guide',n,()=>{
   guide=i;solo=-1;muted.clear();$('fade').checked=true;mixChanged(true)
 })
 g.setAttribute('aria-label','Rehearse '+n)
 return {b,m,g,readout,soloButton}
})
// The stage is a large touch target. The adjacent buttons provide keyboard access.
$('stage').onclick=e=>{
 const rect=$('stage').getBoundingClientRect()
 const i=Math.floor((e.clientX-rect.left)*6/rect.width)
 if(i>=0&&i<s.count)strips[i].b.onclick()
}
const controls=names.map((partName,i)=>{
 const strip=document.createElement('div')
 strip.textContent=partName.toUpperCase()
 $('mixer').append(strip)
 return ['level','pan'].map(k=>{
   const label=document.createElement('label'), slider=document.createElement('input'), value=document.createElement('output')
   label.textContent=k==='pan'?'Pan':'Level'
   slider.type='range';slider.min=k==='pan'?-100:0;slider.max=100
   slider.setAttribute('aria-label',partName+' '+k)
   label.append(value,slider);strip.append(label)
   slider.oninput=()=>{
     s[k][i]=Number(slider.value)
     mixChanged()
   }
   slider.onchange=persist
   return ()=>{
     const x=s[k][i]
     slider.value=x
     value.textContent=k==='level'?x+'%':x===0?'C':(x<0?'L':'R')+Math.abs(x)
   }
 })
})
$('flat').onclick=()=>edit(()=>{s.pan=Array(6).fill(0);s.level=Array(6).fill(85)},true)
function singers(){
 strips.forEach(({b,m,g,soloButton},i)=>{
   const off=muted.has(i)
   m.disabled=soloButton.disabled=g.disabled=!s.enabled[i]
   b.setAttribute('aria-pressed',s.enabled[i])
   m.setAttribute('aria-pressed',off)
   soloButton.setAttribute('aria-pressed',solo===i)
   m.title=(off?'Unmute ':'Mute ')+names[i]
   m.setAttribute('aria-label',m.title)
   g.setAttribute('aria-pressed',$('fade').checked&&guide===i)
   controls[i].forEach(update=>update())
 })
}
function mixChanged(restartGuide=false){
 if(playing){
   // Also adjust the next loop if it has already been queued.
   if(restartGuide){live.round=pass=0;if(next)next.round=1}
   for(const loop of [live,next]){
     if(!loop)continue
     const mix=levels(loop.round)
     loop.channels.forEach((channel,i)=>{
       if(i<6)channel.pan.setTargetAtTime(s.pan[i]/100,ctx.currentTime,.012)
       if(loop.mix[i]!==mix[i])channel.gain.setTargetAtTime(mix[i],ctx.currentTime,.008)
     })
     loop.mix=mix
   }
 }
 singers();draw();practice()
}
$('all').onclick=()=>{solo=-1;muted.clear();$('fade').checked=false;edit(()=>s.enabled.fill(true),true)}
$('fade').onchange=()=>{solo=-1;muted.clear();if(!s.enabled[guide])guide=s.enabled.indexOf(true);if(guide<0){guide=0;$('fade').checked=false}mixChanged(true)}
function section(){
 $('sections').replaceChildren()
 seq(3).forEach(i=>button('sections','ABC'[i],()=>{part=i;refresh()},part===i))
 $('copy').textContent='Copy to '+'BCA'[part]
 $('chords').replaceChildren()
 const labels=seq(7).map(d=>chord(s,d).name)
 current().chords.forEach((d,b)=>menu('chords','Bar '+(b+1),labels,d,j=>edit(()=>current().chords[b]=j)))
 $('hint').textContent=guess(current().lead)
 draw()
}
function persist(){
 try{localStorage.setItem(key,JSON.stringify(s))}catch{msg('Storage unavailable. Save a song file.')}
}
function refresh(keepTime=false){
 if(!s.enabled[solo])solo=-1
 if(!s.enabled[guide])$('fade').checked=false
 if(guide>=s.count)guide=0
 for(const k in menus)menus[k].selectedIndex=['key','groove'].includes(k)?s[k]:options[k].indexOf(s[k])
 flags.forEach(k=>$(k).checked=s[k])
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 $('roll').disabled=s.lockLead&&s.lockChords
 $('melody').disabled=$('mutate').disabled=s.lockLead
 $('changes').disabled=s.lockChords
 persist()
 if(keepTime){mixChanged();return}
 pass=0;beat=-1;singers();section();practice()
 if(playing)begin()
}
function practice(){
 $('practice').textContent=$('fade').checked?names[guide]+' · pass '+Math.min(8,pass+1)+'/8 · guide '+Math.round(Math.max(0,1-pass/7)*100)+'% · '+(pass>=7?'Your turn!':'Sing along.'):'Pick a singer and start the loop. Their guide fades over eight passes.'
}
for(const what of ['roll','melody','changes','mutate'])$(what).onclick=()=>{
 edit(()=>generate(s,current(),what));if(!playing)play()
}
$('clear').onclick=()=>edit(()=>current().lead.fill(0))
$('copy').onclick=()=>edit(()=>{s.parts[(part+1)%3]=structuredClone(current());msg('Copied section '+'ABC'[part]+' to '+'BCA'[part])})
let cursor=[0,69]
let performanceView=false
$('show').onclick=()=>{
 performanceView=!performanceView
 document.querySelector('main').classList.toggle('perform',performanceView)
 $('show').textContent=performanceView?'Edit':'Stage view'
 $('show').setAttribute('aria-pressed',performanceView)
 grid.setAttribute('aria-label',performanceView?'Choir MIDI overview':'Lead piano roll')
 draw()
}
function draw(){
 const rect=(x,y,w,h,c)=>{pen.fillStyle=c;pen.fillRect(x,y,w,h)}
 if(performanceView){
   const mix=levels()
   rect(0,0,960,350,'#080808')
   for(let j=0;j<32;j++)rect(j*30,0,1,350,j%8===0?'#999':'#303030')
   for(let j=0;j<6;j++)rect(0,58*j,960,1,'#414141')
   if(beat>=0)rect(beat*30,0,30,350,'#ffffff24')
   for(const e of events(s,current())){
     if(e.v===6||!s.enabled[e.v])continue
     const y=e.v*58+27+Math.max(-20,Math.min(20,([67,70,60,48,76,55][e.v]-e.n)*1.6))
     const lit=beat>=e.i&&beat<e.j
     rect(e.i*30+1,y,(e.j-e.i)*30-3,9,!mix[e.v]?'#444':lit?'white':colors[e.v])
   }
   return
 }
 rect(0,0,960,350,'#0c1014')
 for(const n of rows){
   const y=(79-n)*14
   rect(0,y,960,13,inScale(s,n)?'#2b3b40':'#171e25')
   pen.fillStyle='#ced7c9';pen.font='11px monospace'
   pen.fillText(notes[n%12]+(Math.floor(n/12)-1),4,y+11)
 }
 for(let i=0;i<32;i++){
   const x=32+i*29
   rect(x,0,1,350,i%8===0?'#f7cf8d':i%2?'#344148':'#526066')
   if(i===beat)rect(x,0,29,350,'#fff2b52b')
 }
 for(const e of events(s,current())){
   if(e.v!==0&&e.v!==solo)continue
   const x=33+29*e.i,y=(79-e.n)*14,w=29*(e.j-e.i)-2
   if(e.v===0)rect(x,y+1,w,11,inScale(s,e.n)?colors[0]:'#f383a3')
   else{pen.strokeStyle=colors[e.v];pen.lineWidth=2;pen.strokeRect(x,y+1,w,11)}
 }
 if(document.activeElement===grid){pen.strokeStyle='white';pen.strokeRect(33+29*cursor[0],(79-cursor[1])*14,26,12)}
}
function put(i,n,mode){
 const a=current().lead
 if(s.snap)n=nearest(rows.filter(x=>inScale(s,x)),n)
 if(mode==='sustain'&&i>0&&a[i-1])a[i]=-1
 else if(mode==='erase'||mode==='toggle'&&a[i]===n){
   a[i]=0;while(a[++i]===-1)a[i]=0
 }else a[i]=n
 draw()
}
let drag=null
function point(e){
 const r=grid.getBoundingClientRect()
 return [Math.max(0,Math.min(31,Math.floor(((e.clientX-r.left)*960/r.width-32)/29))),Math.max(55,Math.min(79,79-Math.floor((e.clientY-r.top)*25/r.height)))]
}
$('paintMode').onchange=()=>grid.classList.toggle('paint',$('paintMode').checked)
grid.onpointerdown=e=>{
 if(drag||performanceView)return
 grid.setPointerCapture(e.pointerId)
 drag=cursor=point(e);snapshot()
 if(e.pointerType==='mouse')put(...cursor,'toggle')
}
grid.onpointermove=e=>{
 if(!drag||!grid.hasPointerCapture(e.pointerId))return
 const [i,n]=point(e)
 if(i===cursor[0]&&n===cursor[1])return
 if(e.pointerType!=='mouse'&&!$('paintMode').checked)return
 if(e.pointerType!=='mouse'&&cursor===drag)put(...drag,'paint')
 for(let j=cursor[0];j!==i;){j+=Math.sign(i-j);put(j,n,e.shiftKey?'sustain':'paint')}
 cursor=[i,n];if(!e.shiftKey)put(i,n,'paint')
}
grid.onpointerup=e=>{
 if(!drag)return
 if(e.pointerType!=='mouse'&&cursor===drag)put(...cursor,'toggle')
 drag=null;refresh()
}
grid.onpointercancel=()=>{if(drag){s=decode(history.pop());drag=null;refresh()}}
grid.onkeydown=e=>{
 if(performanceView)return
 const [i,n]=cursor
 if(e.key===' '||e.key==='Delete')edit(()=>put(i,n,e.key===' '?'toggle':'erase'))
 else if(e.key.startsWith('Arrow'))cursor=[Math.min(31,Math.max(0,i+(e.key==='ArrowRight')-(e.key==='ArrowLeft'))),Math.min(79,Math.max(55,n+(e.key==='ArrowUp')-(e.key==='ArrowDown')))]
 else return
 e.preventDefault();draw()
}
grid.onfocus=grid.onblur=draw

const volume=()=>Number($('volume').value)/100
$('volume').oninput=()=>{if(master)master.gain.setTargetAtTime(volume(),ctx.currentTime,.015)}
function schedule(sectionIndex,at,round){
 // Run all parts on one timeline, including silent ones. A sustained vowel
 // can then come back mid-note without another attack or a new playhead.
 const list=events({...s,count:6,backing:true},s.parts[sectionIndex])
 const mix=levels(round)
 const channels=mix.map((level,i)=>{
   const strip=channel(ctx,loopBus,s.pan[i])
   strip.gain.value=level
   return strip
 })
 list.forEach(e=>sing(ctx,channels[e.v].input,e,at,s,1))
 return {sectionIndex,at,round,list,channels,mix,clock:timings(s)}
}
let next,live
function begin(){
 clearInterval(timer)
 if(loopBus)loopBus.disconnect()
 loopBus=ctx.createGain();loopBus.connect(master)
 const length=timings(s)[32]
 live=schedule(part,ctx.currentTime+.035,0);next=null;pass=0;beat=-1
 timer=setInterval(()=>{
   const now=ctx.currentTime, end=live.at+length
   if(!next&&now>end-.18)next=schedule(s.chain?(live.sectionIndex+1)%3:live.sectionIndex,Math.max(now,end),live.round+1)
   if(next&&now>=next.at){
     live.channels.forEach(channel=>channel.disconnect())
     live=next;next=null;part=live.sectionIndex;pass=live.round;section();practice()
   }
 },35)
 $('play').textContent='■ Stop';msg('Playing · '+names[0]+' on lead')
}
async function play(){
 const id=++run
 try{
   ctx??=new AudioContext()
   master??=bus(ctx,volume())
   await ctx.resume()
   if(run!==id)return
   playing=true;begin()
 }catch{stop();msg('Audio unavailable. Try another browser.')}
}
function stop(){
 run++;playing=false;clearInterval(timer);loopBus?.disconnect();beat=-1;pass=0
 $('scroll').scrollLeft=0
 $('play').textContent='▶ Play';msg('Stopped');draw();practice()
}
$('play').onclick=()=>playing?stop():play()
$('stop').onclick=()=>{stop();part=0;section()}
const reduced=matchMedia("(prefers-reduced-motion: reduce)")
let lastFrame=-100
function frame(time){
 requestAnimationFrame(frame)
 if(time-lastFrame<(playing?25:65))return
 lastFrame=time
 const active=[],mix=levels()
 let t=0
 if(playing){
   t=ctx.currentTime-live.at
   const i=Math.max(0,Math.min(31,live.clock.findLastIndex(x=>x<=t)))
   if(i!==beat){
     if(!performanceView&&!drag&&$('scroll').clientWidth<grid.clientWidth){
       const left=(32+29*i)*grid.clientWidth/960
       const scroller=$('scroll')
       if(left<scroller.scrollLeft||left+grid.clientWidth*29/960>scroller.scrollLeft+scroller.clientWidth){
         scroller.scrollLeft=Math.max(0,left-32)
       }
     }
     beat=i;draw();msg('Section '+'ABC'[part]+' · bar '+(1+(i>>3))+' · '+chord(s,current().chords[i>>3]).name+' · '+s.bpm+' BPM')}
   for(const e of live.list)if(e.t<=t&&t<e.t+e.len)active[e.v]=e
 }
 strips.forEach(({readout},v)=>{
   const n=active[v]?.n
   const label=!s.enabled[v]?'Zzz':muted.has(v)?'MUTE':solo>=0&&solo!==v?'·':!mix[v]?($('fade').checked&&guide===v?'YOU':'0'):n?notes[n%12]+(Math.floor(n/12)-1):'·'
   if(readout.textContent!==label)readout.textContent=label
 })
 paintStage(active,s.enabled,mix,time/1000,t,s.vowel,playing?t*s.bpm/60:null,reduced.matches)
}
$('save').onclick=()=>download(new Blob([JSON.stringify(s)],{type:'application/json'}),'json')
$('open').onclick=()=>$('file').click()
$('file').onchange=async()=>{
 try{
   const f=$('file').files[0];if(!f||f.size>50000)throw Error()
   const song=decode(await f.text());edit(()=>{s=song;part=0;solo=-1;muted.clear()})
 }catch{msg('Choose a valid Dumpster Choir song file.')}
 $('file').value=''
}
for(const type of ['midi','wav'])$(type).onclick=async()=>{
 const parts=s.chain?s.parts:[current()]
 try{
   $(type).disabled=true
   if(!levels().some(Boolean))throw Error()
   if(type==='midi')midi(s,parts,levels())
   else await wav(s,parts,levels(),volume())
   msg('Export ready')
 }catch{msg('Check your mix or try a different browser.')}
 finally{$(type).disabled=false}
}
refresh();requestAnimationFrame(frame)
