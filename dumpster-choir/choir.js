import {apply,clip,group,shift,spans,valid} from './roll.js?v=120'
import {score,reroll,roles as names,patterns,diction,voiceChoices,notes,scales,styles,vowels,seq,nearest,inScale,chord,rows,generate,surprise,guess,timings,events} from './music.js?v=110'
import {channel,bus,sing,download,wav,midi} from './sound.js?v=110'
import {stage,colors} from './stage.js?v=110'
const $=id=>document.getElementById(id), key='jf-dc-01-v1'
const options={key:notes,scale:Object.keys(scales),bpm:seq(201).map(i=>i+40),groove:['Straight','Lilt','Swing'],style:styles,vowel:Object.keys(vowels),pattern:Object.keys(patterns),chaos:seq(11).map(i=>i*10)}
const defaultPan=[0,-25,25,0,48,-48]
const defaults=()=>({timbre:'Warm pad',voices:Array(6).fill('Follow choir'),order:'',bed:85,pattern:'Vowel',enabled:Array(6).fill(true),pan:defaultPan.slice(),level:Array(6).fill(85)})
let s={...defaults(),enabled:seq(6).map(i=>i===0),pattern:'Doo ba doo wah',key:9,scale:'Minor',bpm:96,groove:0,style:'Campfire',vowel:'Ah',count:6,chaos:30,
 lockLead:false,lockChords:false,backing:false,snap:false,
 parts:seq(3).map(()=>({lead:Array(32).fill(0),chords:[0,5,2,6]}))}
s.parts.forEach(p=>p.manual=Array(6).fill(null))
s.parts.forEach(p=>generate(s,p,'roll'))
s.parts[0].chords=[0,5,2,6]
s.parts[0].lead=[69,-1,72,71,69,-1,64,0,65,-1,69,67,65,-1,64,0,64,-1,67,69,72,-1,71,0,67,-1,71,69,67,-1,-1,0]
function decode(raw){
 const rawSong=JSON.parse(raw)
 const a={...defaults(),...rawSong}
 const arr=(x,n,f)=>Array.isArray(x)&&x.length===n&&x.every(f)
 const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
 if(rawSong.order===undefined&&rawSong.chain===true)a.order='ABC'
 delete a.chain
 if(typeof a.order!=='string'||!/^[ABC]{0,12}$/.test(a.order)||!index(a.bed,101))throw Error()
 if(!index(a.count-1,6))throw Error()
 if(!rawSong.enabled)a.enabled=seq(6).map(i=>i<a.count)
 a.count=6
 if(!['Warm pad','Soft sine','Pluck'].includes(a.timbre))throw Error()
 if(!arr(a.voices,6,x=>voiceChoices.includes(x)))throw Error()
 if(!arr(a.enabled,6,x=>typeof x==='boolean')||!arr(a.level,6,x=>index(x,101))||
    !arr(a.pan,6,x=>Number.isInteger(x)&&Math.abs(x)<=100))throw Error()
 for(const k in options)if(['key','groove'].includes(k)?!index(a[k],options[k].length):!options[k].includes(a[k]))throw Error()
 for(const k of flags)if(typeof a[k]!=='boolean')throw Error()
 if(!arr(a.parts,3,p=>arr(p.lead,32,x=>x===-1||x===0||rows.includes(x))&&arr(p.chords,4,d=>index(d,7))))throw Error()
 for(const p of a.parts){
   p.manual??=Array(6).fill(null)
   if(!arr(p.manual,6,line=>line===null||arr(line,32,n=>Number.isInteger(n)&&(n===0||n===-1||n>=36&&n<=90))))throw Error()
 }
 return a
}
const flags=['lockLead','lockChords','backing','snap']
try{if(localStorage.getItem(key))s=decode(localStorage.getItem(key))}catch{}
let target=0,drawer='',hold=false
const letter=()=>'ABC'[part],orderNow=()=>hold?'':s.order
let part=0,solo=-1,guide=0,pass=0,muted=new Set(),history=[],future=[]
let ctx,master,loopBus,playing=false,beat=-1,timer,run=0
const paintStage=stage($('stage')), grid=$('grid'), pen=grid.getContext('2d')
const current=()=>s.parts[part], msg=t=>$('status').textContent=t
function checkpoint(){
 return {song:JSON.stringify(s),target,hold,part,solo,guide,muted:[...muted],fade:$('fade').checked}
}
function snapshot(){history.push(checkpoint());if(history.length>80)history.shift();future=[]}
function edit(fn,keepTime=false){snapshot();fn();refresh(keepTime)}
function travel(from,to){
 if(!from.length)return
 to.push(checkpoint())
 const state=from.pop()
 s=decode(state.song);target=state.target;
 if(target&&drawer!=='edit'){
   drawer='edit'
   panels.forEach(k=>{$(k).hidden=k!==drawer;$('open'+k).setAttribute('aria-expanded',String(k===drawer))})
 }
 hold=state.hold;part=state.part;solo=state.solo;guide=state.guide
 muted=new Set(state.muted);$('fade').checked=state.fade
 refresh()
}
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
 menus[k]=menu(['style','key','bpm'].includes(k)?'quick'+k:i<2?'settings':i<4?'rhythm':'voices',['Key','Scale','BPM','Groove','Harmony','Vowel','Syllables','Roll chaos %'][i],options[k],0,
   j=>edit(()=>{s[k]=['key','groove'].includes(k)?j:options[k][j];if(k==='vowel')s.pattern='Vowel'},k==='chaos'))
})
for(const k of flags)$(k).onchange=()=>edit(()=>s[k]=$(k).checked,true)
function levels(round=pass){
 const levels=seq(7).map(v=>v===6?Number(s.backing&&solo<0)*s.bed/100:Number(s.enabled[v]&&!muted.has(v)&&(solo<0||solo===v))*s.level[v]/100)
 if($('fade').checked)levels[guide]*=Math.max(0,1-round/7)
 return levels
}
// Keep the controls mounted so a keyboard or touch player can toggle on the beat.
let selected=0
function openMix(i){
 selected=i
 $('partTitle').textContent=names[i].toUpperCase()+' / SETTINGS'
 $('partTitle').style.setProperty('--part',colors[i])
 controls.forEach((strip,k)=>strip.hidden=k!==i)
 updateHint()
 $('channel').showModal()
}
$('closeMix').onclick=()=>$('channel').close()
function updateHint(){
 const i=selected
 $('wake').textContent=s.enabled[i]?'Sleep':'Wake'
 const state=!s.enabled[i]?'Asleep':muted.has(i)?'Muted':solo>=0&&solo!==i?'Another part is soloed':!s.level[i]?'Level is zero':'Awake'
 $('mixHint').textContent=state+' · Choir sings '+(s.pattern==='Vowel'?s.vowel:s.pattern)
}
$('wake').onclick=()=>strips[selected].b.onclick()
let sample,previewId=0
function endSample(){previewId++;sample?.disconnect();sample=null}
$('channel').onclose=endSample
$('audition').onclick=async()=>{
 endSample()
 const id=previewId,v=selected
 try{
   ctx??=new AudioContext()
   master??=bus(ctx,volume())
   await ctx.resume()
   if(id!==previewId)return
   if(!volume()){$('mixHint').textContent='Turn up the master volume to preview.';return}
   sample=channel(ctx,master,s.pan[v])
   const start=ctx.currentTime+.03
   for(let i=0;i<6;i++){
     const n=[65,69,60,45,76,53][v]+[0,4,7,4,2,0][i]
     sing(ctx,sample.input,{v,n,t:i*.29,len:.28,...diction(s,v,i)},start,s,.8)
   }
 }catch{$('mixHint').textContent='Audio unavailable in this browser.'}
}
const strips=names.map((n,i)=>{
 const pair=document.createElement('div')
 pair.style.setProperty('--part',colors[i]);pair.id='voice'+i;$('singers').append(pair)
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
 const m=button(pair.id,'M',()=>{
   if(solo===i)solo=-1
   muted.has(i)?muted.delete(i):muted.add(i)
   mixChanged()
 })
 const soloButton=button(pair.id,'S',()=>{
   solo=solo===i?-1:i;muted.delete(i);$('fade').checked=false;mixChanged()
 })
 soloButton.setAttribute('aria-label','Solo '+n)
 soloButton.title='Solo '+n
 const gear=button(pair.id,'⚙︎',()=>openMix(i))
 gear.title=n+' settings'
 gear.setAttribute('aria-label',gear.title)
 gear.setAttribute('aria-haspopup','dialog')
 const g=button('guide',n,()=>{
   guide=i;solo=-1;muted.clear();$('fade').checked=true;mixChanged(true)
 })
 g.setAttribute('aria-label','Rehearse '+n)
 return {b,m,g,readout,soloButton,gear}
})
// The stage is a large touch target. The adjacent buttons provide keyboard access.
$('stage').onclick=e=>{
 const rect=$('stage').getBoundingClientRect()
 const i=Math.floor((e.clientX-rect.left)*6/rect.width)
 if(i>=0&&i<s.count)strips[i].b.onclick()
}
const updates=names.map((partName,i)=>{
 const strip=document.createElement('div')
 strip.id='mix'+i
 $('mixer').append(strip)
 const choice=menu(strip.id,partName+' voice',voiceChoices,0,j=>{
   endSample()
   edit(()=>s.voices[i]=voiceChoices[j],true)
   retune(i)
 })
 const sliders=['level','pan'].map(k=>{
   const label=document.createElement('label'), slider=document.createElement('input'), value=document.createElement('output')
   label.textContent=k==='pan'?'Pan':'Level'
   slider.type='range';slider.min=k==='pan'?-100:0;slider.max=100
   slider.setAttribute('aria-label',partName+' '+k)
   label.append(value,slider);strip.append(label)
   let moving=false
   slider.oninput=()=>{
     if(!moving){snapshot();moving=true;$('undo').disabled=false;$('redo').disabled=true}
     s[k][i]=Number(slider.value)
     mixChanged()
   }
   slider.onchange=()=>{moving=false;persist()}
   return ()=>{
     const x=s[k][i]
     slider.value=x
     value.textContent=k==='level'?x+'%':x===0?'C':(x<0?'L':'R')+Math.abs(x)
   }
 })
 return [...sliders,()=>choice.selectedIndex=voiceChoices.indexOf(s.voices[i])]
})
const controls=names.map((_,i)=>$('mix'+i))
$('flat').onclick=()=>{
 endSample()
 edit(()=>{s.pan[selected]=0;s.level[selected]=85;s.voices[selected]='Follow choir'},true)
 retune(selected)
}
let adjustingBed=false
$('bed').oninput=()=>{
 if(!adjustingBed){snapshot();adjustingBed=true;$('undo').disabled=false;$('redo').disabled=true}
 s.bed=Number($('bed').value);mixChanged()
}
$('bed').onchange=()=>{adjustingBed=false;persist()}
function singers(){
 updateHint()
 strips.forEach(({b,m,g,soloButton,gear},i)=>{
   gear.classList.toggle('custom',s.voices[i]!=='Follow choir')
   gear.title=names[i]+' settings · '+s.voices[i]
   const off=muted.has(i)
   m.disabled=soloButton.disabled=g.disabled=!s.enabled[i]
   b.setAttribute('aria-pressed',s.enabled[i])
   m.setAttribute('aria-pressed',off)
   soloButton.setAttribute('aria-pressed',solo===i)
   m.title=(off?'Unmute ':'Mute ')+names[i]
   m.setAttribute('aria-label',m.title)
   g.setAttribute('aria-pressed',$('fade').checked&&guide===i)
   updates[i].forEach(update=>update())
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
$('all').onclick=()=>edit(()=>{solo=-1;muted.clear();$('fade').checked=false;s.enabled.fill(true)},true)
$('fade').onchange=()=>{solo=-1;muted.clear();if(!s.enabled[guide])guide=s.enabled.indexOf(true);if(guide<0){guide=0;$('fade').checked=false}mixChanged(true)}
// The order contains section references. Repeated letters share one score.
$('demo').onclick=()=>{
 const same=s.pattern==='Doo ba doo wah'&&s.voices[0]==='Follow choir'
 edit(()=>{
   solo=-1;muted.clear();$('fade').checked=false
   s.enabled=seq(6).map(i=>i===0);s.pattern='Doo ba doo wah';s.backing=false
   s.voices[0]='Follow choir';s.level[0]=85;s.pan[0]=0
 },same)
}
const presets=['','AB','ABC','AABA','ABABCB']
let draft=''
function setOrder(order){
 const resume=playing
 if(resume)stop()
 edit(()=>{hold=false;s.order=order;if(order)part='ABC'.indexOf(order[0])})
 if(resume)play()
}
function syncOrder(){
 $('order').value=presets.includes(orderNow())?orderNow():'custom'
}
function previewOrder(){
 $('sequence').textContent=draft||'—'
 $('apply').disabled=$('remove').disabled=!draft
 addButtons.forEach(b=>b.disabled=draft.length>=12)
}
const addButtons=[...'ABC'].map(letter=>button('add','+ '+letter,()=>{if(draft.length<12)draft+=letter;previewOrder()}))
$('arrange').onclick=()=>{
 draft=s.order||'ABC'[part]
 previewOrder();$('song').showModal()
}
$('order').onchange=()=>{
 const value=$('order').value
 if(value==='custom'){syncOrder();$('arrange').onclick()}
 else setOrder(value)
}
$('remove').onclick=()=>{draft=draft.slice(0,-1);previewOrder()}
$('empty').onclick=()=>{draft='';previewOrder()}
$('discard').onclick=()=>$('song').close()
$('apply').onclick=()=>{if(draft)setOrder(draft);$('song').close()}
function indicators(){
 const active=names.filter((_,i)=>s.enabled[i])
 const singing=levels().slice(0,6).some(Boolean)
 const vocal=s.pattern==='Vowel'?s.vowel:s.pattern
 const order=orderNow()||'Loop '+ 'ABC'[part]
 const pos=playing&&live&&live.position>=0&&orderNow()?' '+(live.position+1)+'/'+s.order.length:''
 const backing=!s.backing?'OFF':solo>=0?'SOLO CUT':s.bed+'%'
 const text=[notes[s.key]+' '+s.scale,s.bpm+' BPM',options.groove[s.groove],order+pos,
   active.length+'V '+s.style,vocal,'CHD '+backing]
 const custom=names.flatMap((name,v)=>s.enabled[v]&&s.voices[v]!=='Follow choir'?[name+' '+s.voices[v]]:[])
 if(custom.length)text.push(...custom)
 if(solo>=0)text.push('Solo '+names[solo])
 if(muted.size)text.push('M '+[...muted].map(i=>names[i]).join('/'))
 if($('fade').checked)text.push('Guide '+names[guide])
 if(s.snap)text.push('Snap')
 if(s.lockLead||s.lockChords)text.push('Lock '+[s.lockLead?'lead':'',s.lockChords?'chords':''].join(' ').trim())
 $('dataText').textContent=text.join('  ·  ')
 $('songData').textContent=s.bpm+' BPM / '+options.groove[s.groove]
 $('vocalData').textContent=active.length+' ON / '+vocal
 $('backData').textContent=notes[s.key]+' '+s.scale+' / '+backing
 $('bed').value=s.bed;$('bedValue').textContent=s.bed+'%'
 $('choirLight').classList.toggle('lit',singing)
 $('backLight').classList.toggle('lit',s.backing&&solo<0&&s.bed>0)
 $('practiceLight').classList.toggle('lit',$('fade').checked)
}
function section(){
 resetSelection()
 $('sections').replaceChildren()
 seq(3).forEach(i=>button('sections','ABC'[i],()=>{part=i;hold=!!s.order;refresh()},part===i))
 updateEditor()
 $('copy').textContent='Copy '+letter()+' → '+'BCA'[part]
 $('chords').replaceChildren()
 const labels=seq(7).map(d=>chord(s,d).name)
 current().chords.forEach((d,b)=>menu('chords','Bar '+(b+1),labels,d,j=>edit(()=>current().chords[b]=j)))
 $('hint').textContent=guess(current().lead)
 draw()
}
let stored=false,backup
try{
 const previous=localStorage.getItem(key+'-backup')
 if(previous)backup=decode(previous)
}catch{}
function persist(){
 try{localStorage.setItem(key,JSON.stringify(s));stored=true}
 catch{stored=false;msg('Storage unavailable. Save a song file.')}
}
const feels={
 Campfire:'Close chords follow the lead',Grunge:'Parallel scale harmonies',
 Cathedral:'Sustained chords under the melody','Doo-wop':'Backbeat replies over held bass',
 Haunted:'High sustained harmonies',Echo:'Staggered copies of the lead',Pulse:'Offbeat chord stabs',
 'Answer back':'The choir answers the first two beats of each bar',Staircase:'Voices enter from low to high',
 Stomp:'Bass and baritone trade hits under the backbeat'
}
$('surprise').onclick=()=>{
 backup=structuredClone(s)
 try{localStorage.setItem(key+'-backup',JSON.stringify(backup))}catch{}
 edit(()=>{
   surprise(s);for(const p of s.parts)p.manual.fill(null);hold=false;target=0;part=0;solo=-1;muted.clear();$('fade').checked=false
 })
 if(!playing)play()
}
function refresh(keepTime=false){
 resetSelection()
 updateEditor()
 if(!playing&&!levels().some(Boolean))msg('Wake or unmute a singer to hear the choir.')
 else if($('status').textContent==='Wake or unmute a singer to hear the choir.')msg('Press Play to hear your mix.')
 $('feel').textContent=s.style+' · '+feels[s.style]
 syncOrder()
 if(!s.enabled[solo])solo=-1
 if(!s.enabled[guide])$('fade').checked=false
 if(guide>=s.count)guide=0
 for(const k in menus)menus[k].selectedIndex=['key','groove'].includes(k)?s[k]:options[k].indexOf(s[k])
 flags.forEach(k=>$(k).checked=s[k])
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 $('roll').disabled=all()||(drawer==='edit'?target===0&&s.lockLead:s.lockLead&&s.lockChords)
 $('melody').disabled=$('mutate').disabled=target===0&&s.lockLead
 $('changes').disabled=s.lockChords
 persist()
 if(keepTime){mixChanged();return}
 pass=0;beat=-1;singers();section();practice()
 if(playing)begin()
}
function practice(){
 indicators()
 $('practice').textContent=$('fade').checked?names[guide]+' · pass '+Math.min(8,pass+1)+'/8 · guide '+Math.round(Math.max(0,1-pass/7)*100)+'% · '+(pass>=7?'Your turn!':'Sing along.'):'Pick a singer and start the loop. Their guide fades over eight passes.'
}
for(const what of ['roll','changes'])$(what).onclick=()=>{
 if(what==='roll'&&drawer==='edit'&&!all())return $('melody').onclick()
 edit(()=>{hold=!!s.order;generate(s,current(),what)});if(!playing)play()
}

$('copy').onclick=()=>edit(()=>{s.parts[(part+1)%3]=structuredClone(current());msg('Copied section '+'ABC'[part]+' to '+'BCA'[part])})
let cursor=[0,69]
let performanceView=false
$('show').onclick=()=>{
 resetSelection();performanceView=!performanceView
 document.querySelector('main').classList.toggle('perform',performanceView)
 $('show').textContent=performanceView?'Edit':'Stage view'
 $('show').setAttribute('aria-pressed',performanceView)
 grid.setAttribute('aria-label',performanceView?'Choir MIDI overview':'Lead piano roll')
 draw()
}
let topNote=79,rowCount=25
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
     rect(e.i*30+1,y,(e.j-e.i)*30-3,9,colors[e.v]+(mix[e.v]?'ff':'66'))
     if(lit&&mix[e.v])rect(e.i*30+1,y,(e.j-e.i)*30-3,2,'white')
   }
   return
 }
 const mix=levels()
 const lines=events(s,current()).filter(e=>e.v<6&&s.enabled[e.v])
 // Include bass and soprano pitches outside the paintable lead register.
 if(!drag){
   topNote=Math.max(paintRange().at(-1),...lines.map(e=>e.n))
   rowCount=topNote-Math.min(paintRange()[0],...lines.map(e=>e.n))+1
 }
 const step=350/rowCount
 rect(0,0,960,350,'#0c1014')
 for(let r=0;r<rowCount;r++){
   const n=topNote-r,y=r*step
   rect(0,y,960,step-.65,$('shade').checked&&inScale(s,n)?(colors[target]||'#ffffff')+(n%12===s.key?'55':'26'):'#111319')
   if(step>=11||n%12===0||n%12===7){
     pen.fillStyle='#ced7c9';pen.font='11px monospace'
     pen.fillText(notes[n%12]+(Math.floor(n/12)-1),4,y+Math.min(step,11))
   }
 }
 for(let i=0;i<32;i++){
   const x=32+i*29
   rect(x,0,1,350,i%8===0?'#aaa':i%2?'#344148':'#526066')
   if(i===beat)rect(x,0,29,350,'#ffffff33')
 }
 // Split unisons into stripes so a second singer never hides the first.
 for(const e of lines){
   const matching=lines.filter(o=>o.n===e.n&&o.i<e.j&&o.j>e.i)
   for(let i=e.i;i<e.j;i++){
     const stack=matching.filter(o=>o.i<=i&&i<o.j)
     const h=(step-1)/stack.length
     const y=(topNote-e.n)*step+stack.indexOf(e)*h
     const x=32+i*29
     rect(x+Number(i===e.i),y,29-Number(i===e.i)-Number(i===e.j-1),h,colors[e.v]+(!mix[e.v]?'45':drawer==='edit'&&!all()&&e.v!==target?'83':'ff'))
     if(beat===i&&mix[e.v])rect(x+1,y,27,1,'white')
   }
 }
 highlight(rect,step)
 if(document.activeElement===grid&&!selection){pen.strokeStyle='white';pen.strokeRect(33+29*cursor[0],(topNote-cursor[1])*step,26,step-1)}
}
let drag=null,selection=null,clipboard=null,at=0,hover=null
const all=()=>target===6
const voices=()=>all()?seq(6):[target]
const popup=$('rollMenu')
const barButtons=Array.from($('bars').children).slice(1)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const titleFor=()=>all()?'All':names[target]
function resetSelection(){
 selection=drag=hover=null
 popup.hidePopover?.()
}
function pin(){
 if(!hold&&s.order){hold=true;syncOrder();updateEditor();beginIfPlaying();indicators()}
}
function beginIfPlaying(){if(playing)begin()}
function commit(remove,insert){
 const before=score(s,current())
 const after=apply(before,remove,insert)
 const touched=new Set([...(remove?.voices||[]),...(insert?.voices||[])])
 edit(()=>{
   hold=!!s.order
   for(const v of touched){
     if(v)current().manual[v]=after[v]
     else current().lead=after[v]
   }
 })
 selection=insert
 if(insert)at=insert.i
 draw()
}
function command(id){
 popup.hidePopover()
 grid.focus({preventScroll:true})
 const sel=selection
 if(id==='pasteNotes'){
   if(!clipboard)return
   const paste=shift(clipboard,at)
   if(!valid(paste)){msg('Choose an earlier position so the notes fit.');return}
   commit(null,paste)
 }else if(sel){
   if(['cutNotes','copyNotes'].includes(id)){
     clipboard=structuredClone(sel)
     msg('Copied · choose a destination bar or right-click the grid.')
   }
   if(['cutNotes','eraseNotes'].includes(id))commit(sel,null)
   if(id==='doubleNotes'||id==='fillNotes'){
     const length=sel.j-sel.i
     if(sel.j+length>32){msg('No room left in this section.');return}
     let copies=shift(sel,sel.j)
     if(id==='fillNotes')while(copies.j+length<=32){
       copies.notes.push(...shift(sel,copies.j).notes)
       copies.j+=length
     }
     commit(null,copies)
   }
 }
}
const actions=['cutNotes','copyNotes','pasteNotes','doubleNotes','fillNotes','eraseNotes']
for(const id of actions)$(id).onclick=()=>command(id)
function menuAt(x,y){
 const sel=selection
 const label=sel?.range&&sel.i%8===0&&sel.j===sel.i+8?'Bar '+(1+sel.i/8):sel?sel.notes.length+' notes':'Step '+(at+1)
 $('region').textContent=titleFor()+' · '+letter()+' / '+label
 for(const id of actions)$(id).disabled=!sel
 $('pasteNotes').disabled=!clipboard||at+clipboard.j-clipboard.i>32
 $('pasteNotes').textContent='Paste '+(clipboard?.voices.length===6?'all':clipboard?.voices.map(v=>names[v]).join('/')||'')+' at '+(at%8?'step '+(at+1):'bar '+(at/8+1))
 $('doubleNotes').disabled=$('fillNotes').disabled=!sel||2*sel.j-sel.i>32
 if(!popup.matches(':popover-open'))popup.showPopover()
 popup.style.left=clamp(x,4,innerWidth-popup.offsetWidth-5)+'px'
 popup.style.top=clamp(y,4,innerHeight-popup.offsetHeight-5)+'px'
}
barButtons.forEach((b,k)=>{
 b.title='Select bar '+(k+1)+' with rests. Click for copy, repeat or delete.'
 b.setAttribute('aria-label','Bar '+(k+1)+' notes')
 b.onclick=b.oncontextmenu=e=>{
   e.preventDefault()
   pin()
   at=k*8;cursor=[at,cursor[1]]
   selection=clip(score(s,current()),voices(),at,at+8)
   draw()
   const r=b.getBoundingClientRect()
   menuAt(e.clientX||r.left,e.clientY||r.bottom)
 }
})
function point(e){
 const r=grid.getBoundingClientRect()
 const t=((e.clientX-r.left)*960/r.width-32)/29
 const row=(e.clientY-r.top)*rowCount/r.height
 return {t,i:clamp(Math.floor(t),0,31),n:topNote-clamp(Math.floor(row),0,rowCount-1),frac:row%1}
}
function hit(p){
 const hits=events(s,current()).filter(e=>e.v<6&&s.enabled[e.v]&&e.n===p.n&&e.i<=p.i&&e.j>p.i)
 const note=all()?hits[Math.floor(p.frac*hits.length)]:hits.find(e=>e.v===target)
 return note?{i:note.i,j:note.j,n:note.n,v:note.v}:null
}
function pickBox(a,b){
 const lines=score(s,current())
 const low=Math.min(a.n,b.n),high=Math.max(a.n,b.n)
 return group(voices().filter(v=>s.enabled[v]).flatMap(v=>spans(lines[v],v))
   .filter(e=>e.n>=low&&e.n<=high&&e.i<=Math.max(a.i,b.i)&&e.j>Math.min(a.i,b.i)))
}
function highlight(rect,step){
 const sel=drag?.preview||selection
 for(const [k,b] of barButtons.entries())b.setAttribute('aria-pressed',!!sel?.range&&k*8>=sel.i&&k*8<sel.j)
 if(sel?.range)rect(32+29*sel.i,0,29*(sel.j-sel.i),350,'#ffffff24')
 function outline(i,j,lo,hi){
   pen.strokeStyle='#fff';pen.lineWidth=1.5
   pen.strokeRect(33+29*i,(topNote-hi)*step+1,29*(j-i)-2,Math.max(1,(hi-lo+1)*step-2))
   pen.lineWidth=1
 }
 for(const e of sel?.notes||[])outline(e.i,e.j,e.n,e.n)
 if(drag?.mode==='box'){
   const {a,b}=drag
   outline(Math.min(a.i,b.i),Math.max(a.i,b.i)+1,Math.min(a.n,b.n),Math.max(a.n,b.n))
 }
 const h=drag?.preview?.notes[0]||hover
 if(h)rect(32+h.j*29-5,(topNote-h.n)*step,4,step,'white')
}
$('paintMode').onchange=()=>grid.classList.toggle('paint',$('paintMode').checked)
grid.oncontextmenu=e=>e.preventDefault()
grid.onpointerdown=e=>{
 if(drag||performanceView||![0,2].includes(e.button))return
 pin()
 const a=point(e),note=hit(a)
 at=a.i;cursor=[a.i,a.n]
 const member=selection&&(selection.range?a.i>=selection.i&&a.i<selection.j:note&&selection.notes.some(o=>o.v===note.v&&o.i===note.i))
 const right=e.button===2
 let mode='box'
 if(!right&&!e.shiftKey){
   if(note&&note.j-a.t<.32){mode='size';selection=group([note])}
   else if(note||member){mode='move';if(!member)selection=group([note])}
   else if(!all()){
     if(!s.enabled[target]){msg('Wake '+names[target]+' to draw.');return}
     if(!paintRange().includes(a.n)){msg('Outside this singer’s range.');return}
     mode='draw';selection=null
   }
 }
 grid.setPointerCapture(e.pointerId)
 drag={mode,a,b:a,right,member,note,x:e.clientX,y:e.clientY,part,id:e.pointerId}
 draw()
}
grid.onpointermove=e=>{
 if(performanceView)return
 const p=point(e)
 if(!drag){
   hover=hit(p)
   grid.style.cursor=hover?(hover.j-p.t<.32?'ew-resize':'grab'):'crosshair'
   draw();return
 }
 if(e.pointerId!==drag.id||e.pointerType!=='mouse'&&!$('paintMode').checked)return
 const {mode,a,note}=drag
 if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
 drag.moved=true;drag.b=p
 if(mode==='box')selection=pickBox(a,p)
 else if(mode==='size'){
   drag.preview=group([{...note,j:clamp(Math.round(p.t),note.i+1,32)}])
 }else if(mode==='move'){
   const start=clamp(selection.i+Math.round(p.t-a.t),0,32-selection.j+selection.i)
   let dy=selection.range?0:p.n-a.n
   if(s.snap&&selection.notes.length===1&&!selection.range){
     const n=selection.notes[0].n
     dy=nearest(seq(55).map(i=>36+i).filter(x=>inScale(s,x)),n+dy)-n
   }
   const trial=shift(selection,start,dy)
   if(valid(trial))drag.preview=trial
 }else if(paintRange().includes(p.n)){
   const path=drag.path??=new Map()
   const n=s.snap?nearest(paintRange().filter(x=>inScale(s,x)),p.n):p.n
   const prev=drag.last??a.i
   for(let i=Math.min(prev,p.i);i<=Math.max(prev,p.i);i++)path.set(i,{v:target,i,j:i+1,n})
   drag.last=p.i
   drag.preview=group([...path.values()])
 }
 draw()
}
grid.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const {mode,a,note,right,member,preview,moved}=drag
 drag=hover=null
 if(mode==='box'){
   if(!moved&&!member)selection=note?group([note]):null
   if(right||selection)menuAt(e.clientX,e.clientY)
 }else if(preview)commit(mode==='draw'?null:selection,preview)
 else if(mode==='move'&&!moved&&!note)selection=null
 else if(mode==='draw'&&!moved){
   const n=s.snap?nearest(paintRange().filter(x=>inScale(s,x)),a.n):a.n
   commit(null,group([{v:target,i:a.i,j:a.i+1,n}]))
 }
 draw()
}
grid.onpointercancel=()=>{drag=hover=null;draw()}
grid.onpointerleave=()=>{hover=null;draw()}
grid.ondblclick=e=>{
 if(performanceView)return
 const note=hit(point(e))
 if(note)commit(group([note]),null)
}
grid.onkeydown=e=>{
 if(performanceView)return
 const mod=e.ctrlKey||e.metaKey
 const [i,n]=cursor
 const cmd={c:'copyNotes',v:'pasteNotes',x:'cutNotes',d:'doubleNotes'}[e.key.toLowerCase()]
 if(e.key==='Escape'){resetSelection();grid.focus({preventScroll:true});draw()}
 else if(mod&&cmd)command(cmd)
 else if(mod&&e.key.toLowerCase()==='z')travel(e.shiftKey?future:history,e.shiftKey?history:future)
 else if(mod&&e.key.toLowerCase()==='a'){selection=clip(score(s,current()),voices(),0,32);draw()}
 else if(e.key==='Delete'||e.key==='Backspace'){
   if(!selection){
     const h=hit({i,n,frac:0})
     if(h)selection=group([h])
   }
   if(selection)command('eraseNotes')
 }else if(e.key===' '&&!all()&&s.enabled[target]){
   const h=hit({i,n,frac:0})
   if(h)selection=group([h])
   else commit(null,group([{v:target,i,j:i+1,n}]))
   draw()
 }else if(e.key.startsWith('Arrow')){
   at=clamp(i+(e.key==='ArrowRight')-(e.key==='ArrowLeft'),0,31)
   cursor=[at,clamp(n+(e.key==='ArrowUp')-(e.key==='ArrowDown'),paintRange()[0],paintRange().at(-1))]
   draw()
 }else return
 e.preventDefault()
}
$('bars').onkeydown=popup.onkeydown=e=>{
 if(e.ctrlKey||e.metaKey||['Backspace','Delete','Escape'].includes(e.key))grid.onkeydown(e)
}
grid.onfocus=grid.onblur=draw


const volume=()=>Number($('volume').value)/100
$('volume').oninput=()=>{if(master)master.gain.setTargetAtTime(volume(),ctx.currentTime,.015)}
function schedule(sectionIndex,at,round,position=0){
 // Run all parts on one timeline, including silent ones. A sustained vowel
 // can then come back mid-note without another attack or a new playhead.
 const list=events({...s,count:6,backing:true},s.parts[sectionIndex])
 const mix=levels(round)
 const channels=mix.map((level,i)=>{
   const strip=channel(ctx,loopBus,s.pan[i])
   strip.gain.value=level
   return strip
 })
 list.forEach(e=>{e.output=sing(ctx,channels[e.v].input,e,at,s,1)})
 return {sectionIndex,position,at,round,list,channels,mix,clock:timings(s)}
}
// Replace only future attacks. A sounding vowel finishes naturally.
function retune(v){
 if(!playing)return
 for(const loop of [live,next]){
   if(!loop)continue
   let index=0
   for(const e of loop.list){
     if(e.v!==v)continue
     const voice=diction(s,v,index++)
     if(loop.at+e.t<=ctx.currentTime+.025)continue
     e.output.disconnect()
     Object.assign(e,voice)
     e.output=sing(ctx,loop.channels[v].input,e,loop.at,s,1)
   }
 }
}
let next,live
function begin(fromStart=false){
 clearInterval(timer)
 if(loopBus)loopBus.disconnect()
 loopBus=ctx.createGain();loopBus.connect(master)
 const length=timings(s)[32]
 const position=fromStart?0:live&&orderNow()[live.position]==='ABC'[part]?live.position:orderNow().indexOf('ABC'[part])
 if(fromStart&&orderNow()){part='ABC'.indexOf(orderNow()[0]);section()}
 live=schedule(part,ctx.currentTime+.035,0,position);next=null;pass=0;beat=-1
 practice()
 timer=setInterval(()=>{
   const now=ctx.currentTime, end=live.at+length
   if(!next&&now>end-.18){
     const position=orderNow()?(live.position+1)%orderNow().length:0
     const sectionIndex=orderNow()?'ABC'.indexOf(orderNow()[position]):live.sectionIndex
     next=schedule(sectionIndex,Math.max(now,end),live.round+1,position)
   }
   if(next&&now>=next.at){
     live.channels.forEach(channel=>channel.disconnect())
     live=next;next=null;beat=-1;part=live.sectionIndex;pass=live.round;section();practice()
   }
 },35)
 $('loop').textContent='Stop';$('play').textContent='■ Stop';msg('Playing')
}
async function play(){
 const id=++run
 try{
   ctx??=new AudioContext()
   master??=bus(ctx,volume())
   await ctx.resume()
   if(run!==id)return
   playing=true;begin(true)
 }catch{stop();msg('Audio unavailable. Try another browser.')}
}
function stop(){
 run++;playing=false;clearInterval(timer);loopBus?.disconnect();beat=-1;pass=0
 $('scroll').scrollLeft=0
 $('loop').textContent='▶ Hear '+letter();$('play').textContent='▶ Play';msg('Stopped');draw();practice()
}
$('play').onclick=()=>playing?stop():play()
$('stop').onclick=()=>{stop();part=orderNow()?'ABC'.indexOf(s.order[0]):part;section();indicators()}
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
     if(!performanceView&&!drag&&!selection&&$('scroll').clientWidth<grid.clientWidth){
       const left=(32+29*i)*grid.clientWidth/960
       const scroller=$('scroll')
       if(left<scroller.scrollLeft||left+grid.clientWidth*29/960>scroller.scrollLeft+scroller.clientWidth){
         scroller.scrollLeft=Math.max(0,left-32)
       }
     }
     beat=i;draw();msg(!volume()?'Turn up volume':!mix.some(Boolean)?'Wake or unmute a singer':'Section '+'ABC'[part]+' · bar '+(1+(i>>3))+' · '+chord(s,current().chords[i>>3]).name+' · '+s.bpm+' BPM')}
   for(const e of live.list)if(e.t<=t&&t<e.t+e.len)active[e.v]=e
 }
 strips.forEach(({readout},v)=>{
   const n=active[v]?.n
   const label=!s.enabled[v]?'Zzz':muted.has(v)?'MUTE':solo>=0&&solo!==v?'·':!mix[v]?($('fade').checked&&guide===v?'YOU':'0'):n?notes[n%12]+(Math.floor(n/12)-1):'·'
   if(readout.textContent!==label)readout.textContent=label
 })
 paintStage(active,s.enabled,mix,time/1000,t,s.vowel,playing?t*s.bpm/60:null,reduced.matches)
}
$('help').onclick=()=>$('helpBox').showModal()
$('closeHelp').onclick=()=>$('helpBox').close()
$('files').onclick=()=>{
 $('storage').textContent=stored?'Autosaved in this browser. Save a file to keep another copy.':'Browser storage unavailable. Save a file before leaving.'
 $('recover').hidden=!backup
 $('fileStatus').textContent=''
 $('exportOrder').textContent='One pass · '+(s.order||'Section '+'ABC'[part])+' · '+s.bpm+' BPM'
 $('fileBox').showModal()
}
$('closeFiles').onclick=()=>$('fileBox').close()
function loadSong(song){
 edit(()=>{
   s=song;hold=false;target=0;part=s.order?'ABC'.indexOf(s.order[0]):0;solo=-1;muted.clear();$('fade').checked=false
 })
 $('fileBox').close()
 msg('Song restored · Undo to go back')
}
$('recover').onclick=()=>{if(backup)loadSong(structuredClone(backup))}
$('save').onclick=()=>download(new Blob([JSON.stringify(s)],{type:'application/json'}),'json')
$('open').onclick=()=>$('file').click()
$('file').onchange=async()=>{
 try{
   const f=$('file').files[0];if(!f||f.size>50000)throw Error()
   loadSong(decode(await f.text()))
 }catch{$('fileStatus').textContent='Choose a valid Dumpster Choir song file.'}
 $('file').value=''
}
for(const type of ['midi','wav'])$(type).onclick=async()=>{
 const parts=s.order?[...s.order].map(letter=>s.parts['ABC'.indexOf(letter)]):[current()]
 try{
   $(type).disabled=true
   const mix=levels()
   if(!parts.some(p=>events(s,p).some(e=>mix[e.v]))||type==='wav'&&!volume()){
     $('fileStatus').textContent='No audible notes. Check the melody, mutes and volume.'
     return
   }
   $('fileStatus').textContent='Preparing '+type.toUpperCase()+'…'
   if(type==='midi')midi(s,parts,levels())
   else await wav(s,parts,levels(),volume())
   $('fileStatus').textContent='Export ready. Check your downloads.'
 }catch{$('fileStatus').textContent='Check your mix or try a different browser.'}
 finally{$(type).disabled=false}
}

$('timbre').onchange=()=>edit(()=>{s.timbre=$('timbre').value;s.backing=true})
const rangeFor=[55,55,48,36,63,42]
const paintRange=()=>all()||target===0?rows:seq([25,31,31,25,28,31][target]).map(i=>rangeFor[target]+i)
function editable(){
 const p=current()
 if(!target)return p.lead
 return p.manual[target]??=score(s,p)[target].slice()
}
const pickSinger=menu('quicktarget','Edit singer',[...names,'All'],0,i=>openPanel('edit',i))
const panels=['edit','group','music','tempo']
function openPanel(id,i){
 const previousHold=hold
 const opening=(id==='edit'&&i!==undefined)||drawer!==id
 drawer=opening?id:''
 if(drawer==='edit'){
   target=i??target
   if(!all()&&!s.enabled[target])edit(()=>{s.enabled[target]=true;muted.delete(target)},true)
   cursor=[0,[69,68,61,46,75,54,69][target]]
   hold=!!s.order
 }else target=0
 for(const k of panels){
   $(k).hidden=k!==drawer
   $('open'+k).setAttribute('aria-expanded',String(k===drawer))
 }
 refresh(previousHold===hold)
}
panels.forEach(id=>$('open'+id).onclick=()=>openPanel(id))
$('closeEdit').onclick=()=>openPanel('edit')
$('editFromGear').onclick=()=>{
 $('channel').close()
 openPanel('edit',selected)
 $('edit').scrollIntoView({block:'nearest'})
}
$('undoLine').onclick=$('undo').onclick
$('loop').onclick=()=>playing?stop():play()
$('resumeOrder').onclick=()=>{hold=false;part='ABC'.indexOf(s.order[0]);refresh();if(!playing)play()}
function updateEditor(){
 const title=titleFor()+' · '+letter()
 for(const id of ['melody','mutate','clear'])$(id).hidden=all()
 pickSinger.selectedIndex=target
 $('quicktarget').style.setProperty('--chosen',(colors[target]||'#ffffff'))
 $('dial').setAttribute('aria-valuetext',notes[s.key])
 $('dial').value=s.key
 $('dial').style.setProperty('--angle',(s.key*26-143)+'deg')
 $('rollLabel').textContent=all()?'Edit all':drawer==='edit'?'Roll '+title:'Roll '+letter()
 $('editorTag').textContent='Edit '+title+' · '
 $('editorTag').style.color=(colors[target]||'#ffffff')
 $('roll').title=all()?'Choose one singer to roll notes':drawer==='edit'?'Roll only '+title:'Change the lead and chords in '+letter()+' only. Custom parts stay put.'
 $('editing').textContent=all()?'All singers · '+letter():title+' / '+(!target?'Lead':current().manual[target]?'Custom':'Automatic')
 $('edit').style.setProperty('--ink',(colors[target]||'#ffffff'))
 $('rollLine').textContent='Roll '+title
 $('clear').textContent='Clear '+title
 $('mutate').textContent='Vary '+title
 $('undoLine').disabled=!history.length
 $('relink').hidden=all()||!target||!current().manual[target]
 $('explain').textContent=all()?'Bar edits include all six voices, even sleeping ones. Drag a box for visible notes. Choose one singer to draw.':target?'Only '+names[target]+' in '+letter()+' changes. Follow lead returns to automatic harmony.':'Lead edits change automatic harmonies in '+letter()+'. Custom lines stay put.'
 $('chordTitle').textContent='Chords · '+letter()
 $('resumeOrder').hidden=!hold||!s.order
 $('resumeOrder').textContent='▶ '+s.order
 $('resumeOrder').title='Resume the whole arrangement from the start'
 $('timbre').value=s.timbre
 $('loop').textContent=playing?'Stop':'▶ Hear '+letter()
 $('changes').lastChild.textContent=' Chords '+letter()
 grid.setAttribute('aria-label',performanceView?'Choir overview':title+' piano roll. Arrows move, space selects or draws, delete removes.')
}
$('dial').oninput=()=>{
 const k=Number($('dial').value)
 if(k!==s.key)edit(()=>s.key=k)
}
for(const id of ['melody','mutate','clear','relink'])$(id).onclick=()=>{
 edit(()=>{
   hold=!!s.order
   const p=current()
   if(id==='relink')p.manual[target]=null
   else if(id==='clear')editable().fill(0)
   else if(!target)generate(s,p,id)
   else reroll(s,p,target,id==='mutate')
 })
 if(!playing&&id!=='clear')play()
}
$('hamb').onclick=()=>$('nav').showModal()
$('doneNav').onclick=()=>$('nav').close()
$('saveQuick').onclick=()=>$('files').onclick()
$('prefs').onclick=()=>$('options').showModal()
$('doneOptions').onclick=()=>$('options').close()
$('practiceBtn').onclick=()=>$('rehearse').showModal()
$('donePractice').onclick=()=>$('rehearse').close()
$('startPractice').onclick=()=>{if(playing)stop();else play()}
for(const id of ['help','files','practiceBtn','prefs']){
 const action=$(id).onclick
 $(id).onclick=()=>{$('nav').close();action()}
}
const hints={
 play:'Start or stop playback.',stop:'Return to the start without erasing notes.',all:'Wake all six and clear mute and solo.',
 undo:'Restore the previous edit.',redo:'Bring back the edit you undid.',undoLine:'Undo the last change anywhere in the song.',
 melody:'Try a new line for this singer in this section.',clear:'Remove only this line. Undo restores it.',mutate:'Try a smaller change to this line.',
 relink:'Discard this custom line and use automatic harmony again.',changes:'Choose new chords in this section only.',
 copy:'Replace the next section with this one, including all custom lines.',openedit:'Paint or roll a single part.',opengroup:'Choose group syllables and the sound of automatic harmonies.',
 openmusic:'Choose the scale, backing sound and chords.',opentempo:'Choose groove or tap a tempo.',order:'Select the order for the whole song.',arrange:'Build an order from A, B and C.',
 target:'Choose a singer to edit. Sleeping singers wake up.',style:'Automatic harmony for every section.',key:'Set the key across the whole song. Painted notes stay put.',
 scale:'Changes chords and automatic harmonies throughout the song.',bpm:'Beats per minute across all sections.',groove:'Timing of offbeat notes.',chaos:'Higher values add bigger jumps when rolling the lead.',
 pattern:'Syllables for all singers set to Follow choir.',vowel:'Switch the group to one vowel.',dial:'Drag left or right to set the key.',snap:'Move new notes to the nearest in-key pitch.',
 backing:'Add or remove the backing chords.',bed:'Backing volume.',lockLead:'Protect the lead from random rolls.',lockChords:'Protect chords from random rolls.'
}
for(const [id,t] of Object.entries(hints))($(id)||menus[id]||pickSinger).title=t
for(const id of ['tips','shade']){
 try{$(id).checked=localStorage.getItem(key+'-'+id)!=='off'}catch{}
 $(id).onchange=()=>{
   try{localStorage.setItem(key+'-'+id,$(id).checked?'on':'off')}catch{}
   draw()
 }
}
document.addEventListener('mouseover',e=>{
 const el=e.target.closest('[title],[data-tip]')
 if(!el)return
 if(el.title)el.dataset.tip=el.title
 el.title=$('tips').checked?el.dataset.tip:''
},true)

refresh();requestAnimationFrame(frame)

let taps=[]
$('tap').onclick=()=>{
 const now=performance.now()
 if(now-taps.at(-1)>1600)taps=[]
 taps.push(now)
 if(taps.length>5)taps.shift()
 if(taps.length===1){$('pulse').textContent='Tap again…';return}
 const bpm=Math.round(60000*(taps.length-1)/(now-taps[0]))
 if(bpm<40||bpm>240){taps=[now];$('pulse').textContent='Tap 40–240 BPM';return}
 if(s.bpm!==bpm)edit(()=>s.bpm=bpm)
 $('pulse').textContent='4/4 · '+taps.length+' taps'
}
$('recordHere').onclick=()=>{$('fileBox').close();$('video').onclick()}
$('video').onclick=async()=>{
 const mix=levels()
 if(!volume()||!mix.some(Boolean)){msg('Turn up a part and the master volume first.');return}
 stop()
 $('video').disabled=true
 try{
   ctx??=new AudioContext()
   await ctx.resume()
   const {record}=await import('./video.js?v=110')
   record(ctx,s,s.order||'ABC'[part],mix,volume())
 }catch{msg('Video unavailable. Try WAV or another browser.')}
 finally{$('video').disabled=false}
}
