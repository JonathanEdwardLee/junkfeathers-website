import {notes,scales,styles,vowels,seq,nearest,inScale,chord,rows,generate,guess,timings,events} from './music.js'
import {bus,sing,download,wav,midi} from './sound.js'
import {stage,names,colors} from './stage.js?v=2'
const $=id=>document.getElementById(id), key='jf-dc-01-v1'
const options={key:notes,scale:Object.keys(scales),bpm:seq(201).map(i=>i+40),groove:['Straight','Lilt','Swing'],style:styles,vowel:Object.keys(vowels),count:[1,2,3,4,5,6],chaos:seq(11).map(i=>i*10)}
let s={key:9,scale:'Minor',bpm:96,groove:0,style:'Campfire',vowel:'Ah',count:6,chaos:30,
 lockLead:false,lockChords:false,backing:true,snap:false,chain:false,
 parts:seq(3).map(()=>({lead:Array(32).fill(0),chords:[0,5,2,6]}))}
s.parts.forEach(p=>generate(s,p,'roll'))
s.parts[0].lead=[69,-1,72,71,69,-1,64,0,65,-1,69,67,65,-1,64,0,64,-1,67,69,72,-1,71,0,67,-1,71,69,67,-1,-1,0]
function decode(raw){
 const a=JSON.parse(raw)
 const arr=(x,n,f)=>Array.isArray(x)&&x.length===n&&x.every(f)
 const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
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
 menus[k]=menu('settings',['Key','Scale','BPM','Groove','Harmony','Vowel','Voices','Chaos %'][i],options[k],0,
   j=>edit(()=>{s[k]=['key','groove'].includes(k)?j:options[k][j]},k==='count'||k==='chaos'))
})
for(const k of flags)$(k).onchange=()=>edit(()=>s[k]=$(k).checked,true)
function levels(round=pass){
 const levels=seq(7).map(v=>v===6?Number(s.backing&&solo<0):Number(v<s.count&&!muted.has(v)&&(solo<0||solo===v)))
 if($('fade').checked)levels[guide]*=Math.max(0,1-round/7)
 return levels
}
// Keep the controls mounted so a keyboard or touch player can toggle on the beat.
const strips=names.map((n,i)=>{
 const pair=document.createElement('div')
 pair.id='voice'+i;$('singers').append(pair)
 const b=button(pair.id,n,()=>{
   solo=solo===i?-1:i;muted.delete(i);$('fade').checked=false;mixChanged()
 })
 b.style.borderBottom='3px solid '+colors[i]
 b.title='Solo '+n+' · tap again for ensemble'
 const readout=document.createElement('span')
 readout.setAttribute('aria-hidden','true');b.append(readout)
 const m=button(pair.id,'−',()=>{
   if(solo===i)solo=-1
   muted.has(i)?muted.delete(i):muted.add(i)
   mixChanged()
 })
 const g=button('guide',n,()=>{
   guide=i;solo=-1;muted.clear();$('fade').checked=true;mixChanged(true)
 })
 return {b,m,g,readout}
})
// The stage is a large touch target. The adjacent buttons provide keyboard access.
$('stage').onclick=e=>{
 const rect=$('stage').getBoundingClientRect()
 const i=Math.floor((e.clientX-rect.left)*6/rect.width)
 if(i>=0&&i<s.count)strips[i].m.onclick()
}
function singers(){
 strips.forEach(({b,m,g},i)=>{
   const off=muted.has(i)
   b.disabled=m.disabled=g.hidden=i>=s.count
   b.setAttribute('aria-pressed',solo===i)
   m.textContent=off?'+':'−'
   m.title=(off?'Unmute ':'Mute ')+names[i]
   m.setAttribute('aria-label',m.title)
   g.setAttribute('aria-pressed',$('fade').checked&&guide===i)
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
       if(loop.mix[i]!==mix[i])channel.gain.setTargetAtTime(mix[i],ctx.currentTime,.008)
     })
     loop.mix=mix
   }
 }
 singers();draw();practice()
}
$('all').onclick=()=>{solo=-1;muted.clear();$('fade').checked=false;mixChanged()}
$('fade').onchange=()=>{solo=-1;muted.clear();mixChanged(true)}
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
function refresh(keepTime=false){
 if(solo>=s.count)solo=-1
 if(guide>=s.count)guide=0
 for(const k in menus)menus[k].selectedIndex=['key','groove'].includes(k)?s[k]:options[k].indexOf(s[k])
 flags.forEach(k=>$(k).checked=s[k])
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 $('roll').disabled=s.lockLead&&s.lockChords
 $('melody').disabled=$('mutate').disabled=s.lockLead
 $('changes').disabled=s.lockChords
 try{localStorage.setItem(key,JSON.stringify(s))}catch{msg('Storage unavailable. Save a song file.')}
 if(keepTime){mixChanged();return}
 pass=0;beat=-1;singers();section();practice()
 if(playing)begin()
}
function practice(){
 $('practice').textContent=$('fade').checked?names[guide]+' · pass '+Math.min(8,pass+1)+'/8 · guide '+Math.round(levels()[guide]*100)+'% · '+(pass>=7?'Your turn!':'Sing along.'):'Pick a singer and start the loop. Their guide fades over eight passes.'
}
for(const what of ['roll','melody','changes','mutate'])$(what).onclick=()=>{
 edit(()=>generate(s,current(),what));if(!playing)play()
}
$('clear').onclick=()=>edit(()=>current().lead.fill(0))
$('copy').onclick=()=>edit(()=>{s.parts[(part+1)%3]=structuredClone(current());msg('Copied section '+'ABC'[part]+' to '+'BCA'[part])})
let cursor=[0,69]
function draw(){
 const rect=(x,y,w,h,c)=>{pen.fillStyle=c;pen.fillRect(x,y,w,h)}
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
 if(drag)return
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
 const channels=mix.map(level=>{
   const channel=ctx.createGain()
   channel.gain.value=level
   channel.connect(loopBus)
   return channel
 })
 list.forEach(e=>sing(ctx,channels[e.v],e,at,s,1))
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
   if(i!==beat){beat=i;draw();msg('Section '+'ABC'[part]+' · bar '+(1+(i>>3))+' · '+chord(s,current().chords[i>>3]).name+' · '+s.bpm+' BPM')}
   for(const e of live.list)if(e.t<=t&&t<e.t+e.len)active[e.v]=e
 }
 strips.forEach(({readout},v)=>{
   const n=active[v]?.n
   const label=v>=s.count?'—':muted.has(v)?'OFF':solo>=0&&solo!==v?'·':!mix[v]?'YOU':n?notes[n%12]+(Math.floor(n/12)-1):'·'
   if(readout.textContent!==label)readout.textContent=label
 })
 paintStage(active,s.count,mix,time/1000,t,s.vowel,playing?t*s.bpm/60:null,reduced.matches)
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
