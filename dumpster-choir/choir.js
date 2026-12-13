import {apply,clip,group,shift,spans,valid} from './roll.js?v=210'
import {
  score,reroll,roles as names,cast,personalities,spaces,voicings,qualities,patterns,diction,
  voiceChoices,notes,scales,styles,vowels,seq,nearest,inScale,chord,chordForBar,
  noteRole,transposeSong,rows,generate,surprise,starters,guess,timings,events
} from './music.js?v=210'
import {channel,bus,sing,auditionNote,fadeDisconnect,download,wav,wavStems,midi} from './sound.js?v=210'
import {stage,colors} from './stage.js?v=210'

const $=id=>document.getElementById(id)
const STORE_KEY='jf-dc-01-v1'
const LIB_KEY='jf-dc-01-library'
const SNAP_KEY='jf-dc-01-snapshots'

const options={
  key:notes,
  scale:Object.keys(scales),
  bpm:seq(201).map(i=>i+40),
  groove:['Straight','Lilt','Swing'],
  style:styles,
  voicing:voicings,
  vowel:Object.keys(vowels),
  pattern:Object.keys(patterns),
  chaos:seq(11).map(i=>i*10),
  space:spaces
}
const defaultPan=[0,-25,25,0,48,-48]
const defaults=()=>({
  title:'3AM DOO-WOP',
  timbre:'Warm pad',
  space:'Alley',
  voicing:'Close',
  voices:Array(6).fill('Follow choir'),
  personalities:Array(6).fill('Classic'),
  locked:Array(6).fill(false),
  order:'AB',
  bed:42,
  pattern:'Doo ba doo wah',
  enabled:Array(6).fill(true),
  pan:defaultPan.slice(),
  level:[92,68,66,82,58,66],
  key:0,scale:'Major',bpm:104,groove:2,style:'Doo-wop',vowel:'Ah',count:6,chaos:30,
  lockLead:false,lockChords:false,backing:true,snap:false,
  parts:seq(3).map(()=>({lead:Array(32).fill(0),chords:[0,5,3,4],chordQ:['','','',''],manual:Array(6).fill(null)}))
})

function buildFromStarter(preset){
  const a=defaults()
  Object.assign(a,{
    title:preset.title,key:preset.key,scale:preset.scale,bpm:preset.bpm,groove:preset.groove,
    style:preset.style,pattern:preset.pattern,space:preset.space,voicing:preset.voicing||'Close',
    order:preset.order,backing:preset.backing,bed:preset.bed,
    enabled:preset.enabled.slice(),voices:preset.voices.slice(),
    personalities:(preset.personalities||Array(6).fill('Classic')).slice(),
    locked:Array(6).fill(false),
    level:preset.level.slice()
  })
  a.parts=preset.parts.map(p=>({
    lead:p.lead.slice(),
    chords:p.chords.slice(),
    chordQ:(p.chordQ||['','','','']).slice(),
    manual:Array(6).fill(null)
  }))
  return a
}

const flags=['lockChords','backing','snap']

function decode(raw){
  const rawSong=typeof raw==='string'?JSON.parse(raw):raw
  if(!rawSong||typeof rawSong!=='object')throw Error('Invalid song object')
  const a={...defaults(),...rawSong}
  const arr=(x,n,f)=>Array.isArray(x)&&x.length===n&&x.every(f)
  const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
  if(rawSong.order===undefined&&rawSong.chain===true)a.order='ABC'
  delete a.chain
  if(typeof a.title!=='string')a.title='DUMPSTER CHOIR'
  a.title=a.title.slice(0,26)
  if(typeof a.order!=='string'||!/^[ABC]{0,12}$/.test(a.order)||!index(a.bed,101))throw Error('Invalid order/bed')
  if(!index(a.count-1,6))throw Error('Invalid count')
  if(!rawSong.enabled)a.enabled=seq(6).map(i=>i<a.count)
  a.count=6
  if(!['Warm pad','Soft sine','Pluck'].includes(a.timbre))throw Error('Invalid timbre')
  if(!spaces.includes(a.space))a.space='Alley'
  if(!voicings.includes(a.voicing))a.voicing='Close'
  if(!arr(a.voices,6,x=>voiceChoices.includes(x)))throw Error('Invalid voices')
  if(!arr(a.personalities,6,x=>personalities.includes(x)))a.personalities=Array(6).fill('Classic')
  if(!arr(a.locked,6,x=>typeof x==='boolean'))a.locked=[Boolean(a.lockLead),false,false,false,false,false]
  a.lockLead=Boolean(a.locked[0])
  if(!arr(a.enabled,6,x=>typeof x==='boolean')||!arr(a.level,6,x=>index(x,101))||
     !arr(a.pan,6,x=>Number.isInteger(x)&&Math.abs(x)<=100))throw Error('Invalid mix')
  for(const k in options)if(['key','groove'].includes(k)?!index(a[k],options[k].length):!options[k].includes(a[k]))throw Error('Invalid option '+k)
  for(const k of flags)if(typeof a[k]!=='boolean')throw Error('Invalid flag '+k)
  if(!arr(a.parts,3,p=>arr(p.lead,32,x=>x===-1||x===0||rows.includes(x))&&arr(p.chords,4,d=>index(d,7))))throw Error('Invalid parts')
  for(const p of a.parts){
    p.chordQ??=['','','','']
    if(!arr(p.chordQ,4,q=>qualities.includes(q)))p.chordQ=['','','','']
    p.manual??=Array(6).fill(null)
    if(!arr(p.manual,6,line=>line===null||arr(line,32,n=>Number.isInteger(n)&&(n===0||n===-1||n>=36&&n<=90))))throw Error('Invalid manual lines')
  }
  return a
}

// Compact base64url share codec
function encodeShare(song){
  const json=JSON.stringify(song)
  const bytes=new TextEncoder().encode(json)
  let bin=''
  for(const b of bytes)bin+=String.fromCharCode(b)
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
function decodeShare(hash){
  const b64=hash.replace(/-/g,'+').replace(/_/g,'/')
  const bin=atob(b64)
  const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0))
  return decode(new TextDecoder().decode(bytes))
}

// Safe storage helpers (local library + 5 automatic recovery snapshots)
function loadSavedSong(){
  try{
    const raw=localStorage.getItem(STORE_KEY)
    if(raw)return decode(raw)
  }catch{}
  return null
}
function getLibrary(){
  try{return JSON.parse(localStorage.getItem(LIB_KEY)||'[]')}catch{return []}
}
function setLibrary(list){
  try{localStorage.setItem(LIB_KEY,JSON.stringify(list.slice(0,24)))}catch{}
}
function getSnapshots(){
  try{return JSON.parse(localStorage.getItem(SNAP_KEY)||'[]')}catch{return []}
}
function pushRecoverySnapshot(reason,songObj){
  if(!songObj)return
  const snaps=getSnapshots()
  snaps.unshift({id:Date.now(),reason,title:songObj.title||'Untitled',at:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),song:songObj})
  try{localStorage.setItem(SNAP_KEY,JSON.stringify(snaps.slice(0,5)))}catch{}
}

// Initialize song state safely — NEVER overwrite localStorage from a shared or broken URL!
const savedLocalSong=loadSavedSong()
let s=savedLocalSong?structuredClone(savedLocalSong):buildFromStarter(starters[0])
let sharedSession=false
let invalidShare=false

if(location.hash.startsWith('#s=')){
  try{
    const sharedSong=decodeShare(location.hash.slice(3))
    s=sharedSong
    sharedSession=true
  }catch{
    invalidShare=true
    try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
  }
}

// ALL application & editor state declared up front (zero TDZ ReferenceErrors!)
let target=0, folderVoice=-1, drawer='', hold=false
let part=0, solo=-1, guide=0, pass=0, muted=new Set()
let undoStack=[], redoStack=[] // Renamed from history/future so window.history is never shadowed!
let ctx, master, loopBus, playing=false, beat=-1, timer, run=0
let drag=null, selection=null, clipboard=null, at=0, hover=null, hoverPitch=-1
let cursor=[0,69], performanceView=false, verticalZoom=1
let topNote=79, rowCount=25, lastAuditionNote=-1
let audition=null // { before, after, label, showingNew, rerollFn }
let baseStatus='Press Play — tap a raccoon on stage to wake/sleep, or click its name tab for controls.'

const fxState={lofi:false,echo:false,slow:false,stutter:false,intensity:75}
const letter=()=>'ABC'[part], orderNow=()=>hold?'':s.order
const paintStage=stage($('stage')), grid=$('grid'), pen=grid.getContext('2d')
const current=()=>s.parts[part]
const msg=t=>{baseStatus=t;$('status').textContent=t}
const all=()=>target===6
const voices=()=>all()?seq(6):[target]
const popup=$('rollMenu')
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const titleFor=()=>all()?'All':`${names[target]} (${cast[target]})`

function checkpoint(){
  return {song:JSON.stringify(s),target,hold,part,solo,guide,muted:[...muted],fade:$('fade').checked}
}
function snapshot(){
  undoStack.push(checkpoint())
  if(undoStack.length>80)undoStack.shift()
  redoStack=[]
}
function edit(fn,keepTime=false){
  if(audition)clearAudition()
  snapshot();fn();refresh(keepTime)
}
function travel(from,to){
  if(!from.length)return
  if(audition)clearAudition()
  to.push(checkpoint())
  const state=from.pop()
  s=decode(state.song);target=state.target
  hold=state.hold;part=state.part;solo=state.solo;guide=state.guide
  muted=new Set(state.muted);$('fade').checked=state.fade
  refresh()
}
$('undo').onclick=()=>travel(undoStack,redoStack)
$('redo').onclick=()=>travel(redoStack,undoStack)

function button(parent,label,act,on){
  const b=document.createElement('button')
  b.textContent=label;b.onclick=act
  if(on!==undefined)b.setAttribute('aria-pressed',on)
  $(parent).append(b);return b
}
function menu(parent,label,items,index,act){
  const l=document.createElement('label'), select=document.createElement('select')
  if(label)l.textContent=label
  items.forEach(x=>select.add(new Option(x)))
  select.selectedIndex=index
  select.onchange=()=>act(select.selectedIndex)
  l.append(select);$(parent).append(l);return select
}

// Mount whole-song menus
const menus={}
menus.key=menu('settings','Key',options.key,s.key,j=>edit(()=>{
  const diff=(j-s.key+12)%12
  const delta=diff>6?diff-12:diff
  s.key=j
  if($('transposeKey').checked&&delta)transposeSong(s,delta)
}))
menus.scale=menu('settings','Scale',options.scale,0,j=>edit(()=>s.scale=options.scale[j]))
menus.bpm=menu('rhythm','BPM',options.bpm,0,j=>edit(()=>s.bpm=options.bpm[j]))
menus.groove=menu('rhythm','Groove',options.groove,0,j=>edit(()=>s.groove=j))
menus.style=menu('voices','Harmony style',options.style,0,j=>edit(()=>s.style=options.style[j]))
menus.voicing=menu('voices','Voicing spread',options.voicing,0,j=>edit(()=>s.voicing=options.voicing[j]))
menus.pattern=menu('voices','Choir syllables',options.pattern,0,j=>edit(()=>s.pattern=options.pattern[j]))
menus.vowel=menu('voices','Single vowel',options.vowel,0,j=>edit(()=>{s.vowel=options.vowel[j];s.pattern='Vowel'}))
menus.chaos=menu('voices','Roll chaos %',options.chaos,0,j=>edit(()=>s.chaos=options.chaos[j],true))
menus.space=menu('quickspace','',options.space,0,j=>edit(()=>{s.space=options.space[j];master?.setSpace?.(s.space)},true))

// Starter presets picker
starters.forEach((st,i)=>$('presetPick').add(new Option(st.title,String(i))))
$('presetPick').onchange=()=>{
  const idx=$('presetPick').value
  if(idx==='')return
  pushRecoverySnapshot('Before preset',s)
  sharedSession=false
  $('sharedBanner').hidden=true
  edit(()=>{
    s=buildFromStarter(starters[Number(idx)])
    hold=false;target=0;part=0;solo=-1;muted.clear();$('fade').checked=false
  })
  $('presetPick').value=''
  if(!playing)play()
}

$('songTitle').oninput=()=>{s.title=$('songTitle').value.toUpperCase();persist()}
for(const k of flags)$(k).onchange=()=>edit(()=>s[k]=$(k).checked,true)

function levels(round=pass){
  const lv=seq(7).map(v=>v===6?Number(s.backing&&solo<0)*s.bed/100:Number(s.enabled[v]&&!muted.has(v)&&(solo<0||solo===v))*s.level[v]/100)
  if($('fade').checked)lv[guide]*=Math.max(0,1-round/7)
  return lv
}

async function ensureAudio(){
  ctx??=new AudioContext()
  master??=bus(ctx,volume(),null,s.space||'Alley',fxState,s.bpm)
  if(ctx.state==='suspended')await ctx.resume()
}

function previewPitch(v,n){
  if(!$('auditionOpt').checked||!volume())return
  ensureAudio().then(()=>auditionNote(ctx,master,v,n,s)).catch(()=>{})
}

// Individual Singer Tab Folder controls (replaces separate gear modals!)
const folderVoiceSel=menu('folderVoiceWrap','Syllables / voice',voiceChoices,0,j=>{
  if(folderVoice<0)return
  endSample()
  edit(()=>s.voices[folderVoice]=voiceChoices[j],true)
  retune(folderVoice)
})
const folderPersonaSel=menu('folderPersonaWrap','Vocal personality',personalities,0,j=>{
  if(folderVoice<0)return
  endSample()
  edit(()=>s.personalities[folderVoice]=personalities[j],true)
  retune(folderVoice)
})

let folderSliderMoving=false
$('folderLevel').oninput=()=>{
  if(folderVoice<0)return
  if(!folderSliderMoving){snapshot();folderSliderMoving=true;syncHistoryBtns()}
  s.level[folderVoice]=Number($('folderLevel').value)
  $('folderLevelVal').textContent=s.level[folderVoice]+'%'
  mixChanged()
}
$('folderLevel').onchange=()=>{folderSliderMoving=false;persist()}

$('folderPan').oninput=()=>{
  if(folderVoice<0)return
  if(!folderSliderMoving){snapshot();folderSliderMoving=true;syncHistoryBtns()}
  const x=Number($('folderPan').value)
  s.pan[folderVoice]=x
  $('folderPanVal').textContent=x===0?'C':(x<0?'L':'R')+Math.abs(x)
  mixChanged()
}
$('folderPan').onchange=()=>{folderSliderMoving=false;persist()}

$('lockSinger').onchange=()=>{
  if(folderVoice<0)return
  edit(()=>{
    s.locked[folderVoice]=$('lockSinger').checked
    if(folderVoice===0)s.lockLead=s.locked[0]
  },true)
}

$('closeFolder').onclick=()=>{folderVoice=-1;syncFolder();singers()}
$('wake').onclick=()=>{if(folderVoice>=0)toggleSleep(folderVoice)}
$('flat').onclick=()=>{
  if(folderVoice<0)return
  endSample()
  const v=folderVoice
  edit(()=>{
    s.pan[v]=defaultPan[v]
    s.level[v]=85
    s.voices[v]='Follow choir'
    s.personalities[v]='Classic'
  },true)
  retune(v)
}

let sample,previewId=0
function endSample(){previewId++;sample?.disconnect();sample=null}
$('audition').onclick=async()=>{
  if(folderVoice<0)return
  endSample()
  const id=previewId,v=folderVoice
  try{
    await ensureAudio()
    if(id!==previewId)return
    if(!volume()){msg('Turn up master volume to preview.');return}
    sample=channel(ctx,master,s.pan[v])
    const start=ctx.currentTime+.03
    for(let i=0;i<6;i++){
      const n=[65,69,60,45,76,53][v]+[0,4,7,4,2,0][i]
      sing(ctx,sample.input,{v,n,t:i*.26,len:.25,...diction(s,v,i)},start,s,.85)
    }
  }catch{msg('Audio unavailable in this browser.')}
}

function syncFolder(){
  const folder=$('singerFolder')
  if(folderVoice<0){folder.hidden=true;return}
  const v=folderVoice
  folder.hidden=false
  folder.style.setProperty('--part',colors[v])
  $('folderTitle').textContent=`${names[v].toUpperCase()} · ${cast[v].toUpperCase()} (${letter()})`
  $('lockSinger').checked=Boolean(s.locked[v])
  $('lockSingerLabel').textContent=`Lock ${names[v]}`
  $('wake').textContent=s.enabled[v]?'Sleep':'Wake'
  folderVoiceSel.selectedIndex=Math.max(0,voiceChoices.indexOf(s.voices[v]))
  folderPersonaSel.selectedIndex=Math.max(0,personalities.indexOf(s.personalities[v]||'Classic'))
  $('folderLevel').value=s.level[v]
  $('folderLevelVal').textContent=s.level[v]+'%'
  const px=s.pan[v]
  $('folderPan').value=px
  $('folderPanVal').textContent=px===0?'C':(px<0?'L':'R')+Math.abs(px)
  const locked=Boolean(s.locked[v])
  $('folderRoll').disabled=locked
  $('mutate').disabled=locked
  $('clear').disabled=locked
  $('folderRoll').textContent=`🎲 Roll ${names[v]} · ${letter()}`
  $('mutate').textContent=`Vary ${names[v]}`
  $('clear').textContent=`Clear ${names[v]}`
  $('relink').hidden=v===0||!current().manual[v]
  $('folderExplain').textContent=locked
    ?`${names[v]} (${cast[v]}) is locked — protected from Roll, Surprise & Auto Harmony.`
    :v===0?`Edits only Lead (${cast[0]}) in section ${letter()}.`
    :`Edits only ${names[v]} (${cast[v]}) in section ${letter()}.`
}

function toggleSleep(i){
  edit(()=>{
    s.enabled[i]=!s.enabled[i]
    if(solo===i)solo=-1
    muted.delete(i)
    if(guide===i)$('fade').checked=false
  },true)
}

// 6-Raccoon Strip: Click tab to select & toggle open its attached Tab Folder; tap stage to sleep/wake!
const strips=names.map((role,i)=>{
  const pair=document.createElement('div')
  pair.style.setProperty('--part',colors[i]);pair.id='voice'+i;$('singers').append(pair)
  const b=document.createElement('button')
  b.className='singerTab'
  b.innerHTML=`<span class="sPrimary">${role}</span><span class="sSub">${cast[i]} · <em class="sNote">·</em></span><span class="lockTag" hidden>🔒</span>`
  b.dataset.tip=`Open/close ${role} (${cast[i]}) individual singer folder & edit its piano roll line`
  b.onclick=()=>{
    if(folderVoice===i){
      folderVoice=-1
      syncFolder();singers()
      return
    }
    if(!s.enabled[i])edit(()=>{s.enabled[i]=true;muted.delete(i)},true)
    folderVoice=i
    selectTarget(i)
    syncFolder()
  }
  pair.append(b)
  const primaryEl=b.querySelector('.sPrimary')
  const subEl=b.querySelector('.sSub')
  const readout=b.querySelector('.sNote')
  const lockTag=b.querySelector('.lockTag')
  const m=button(pair.id,'M',()=>{
    if(solo===i)solo=-1
    muted.has(i)?muted.delete(i):muted.add(i)
    mixChanged()
  })
  m.dataset.tip=`Mute or unmute ${role} (${cast[i]})`
  const soloButton=button(pair.id,'S',()=>{
    solo=solo===i?-1:i;muted.delete(i);$('fade').checked=false;mixChanged()
  })
  soloButton.dataset.tip=`Solo ${role} (${cast[i]})`
  const g=button('guide',`${role} (${cast[i]})`,()=>{
    guide=i;solo=-1;muted.clear();$('fade').checked=true;mixChanged(true)
  })
  return {b,m,g,primaryEl,subEl,readout,lockTag,soloButton}
})

// Tap a raccoon directly on stage to sleep/wake it
$('stage').onclick=e=>{
  const rect=$('stage').getBoundingClientRect()
  const i=Math.floor((e.clientX-rect.left)*6/rect.width)
  if(i>=0&&i<s.count)toggleSleep(i)
}

let adjustingBed=false
$('bed').oninput=()=>{
  if(!adjustingBed){snapshot();adjustingBed=true;syncHistoryBtns()}
  s.bed=Number($('bed').value);mixChanged()
}
$('bed').onchange=()=>{adjustingBed=false;persist()}

function singers(){
  const namesFirst=$('showNamesFirst').checked
  strips.forEach(({b,m,g,primaryEl,subEl,lockTag,soloButton},i)=>{
    const off=muted.has(i)
    primaryEl.textContent=namesFirst?cast[i]:names[i]
    const subLabel=namesFirst?names[i]:cast[i]
    if(subEl.firstChild)subEl.firstChild.textContent=subLabel+' · '
    lockTag.hidden=!s.locked[i]
    m.disabled=soloButton.disabled=g.disabled=!s.enabled[i]
    b.classList.toggle('editing',target===i)
    b.classList.toggle('folderOpen',folderVoice===i)
    b.classList.toggle('asleep',!s.enabled[i])
    m.setAttribute('aria-pressed',off)
    soloButton.setAttribute('aria-pressed',solo===i)
    g.setAttribute('aria-pressed',$('fade').checked&&guide===i)
  })
  syncFolder()
}

function mixChanged(restartGuide=false){
  if(playing){
    if(restartGuide){live.round=pass=0;if(next)next.round=1}
    for(const loop of [live,next]){
      if(!loop)continue
      const mix=levels(loop.round)
      loop.channels.forEach((ch,i)=>{
        if(i<6)ch.pan.setTargetAtTime(s.pan[i]/100,ctx.currentTime,.012)
        if(loop.mix[i]!==mix[i])ch.gain.setTargetAtTime(mix[i],ctx.currentTime,.008)
      })
      loop.mix=mix
    }
  }
  singers();draw();practice()
}

$('all').onclick=()=>edit(()=>{solo=-1;muted.clear();$('fade').checked=false;s.enabled.fill(true)},true)
$('fade').onchange=()=>{solo=-1;muted.clear();if(!s.enabled[guide])guide=s.enabled.indexOf(true);if(guide<0){guide=0;$('fade').checked=false}mixChanged(true)}
$('demo').onclick=()=>{
  const same=s.pattern==='Doo ba doo wah'&&s.voices[0]==='Follow choir'
  edit(()=>{
    solo=-1;muted.clear();$('fade').checked=false
    s.enabled=seq(6).map(i=>i===0);s.pattern='Doo ba doo wah';s.backing=false
    s.voices[0]='Follow choir';s.level[0]=85;s.pan[0]=0
  },same)
}

// Arrangement & explicit Loop/Song toggle
let draft=''
function setOrder(order){
  const resume=playing
  if(resume)stop()
  edit(()=>{hold=false;s.order=order;if(order)part='ABC'.indexOf(order[0])})
  if(resume)play()
}
function previewOrder(){
  $('sequence').textContent=draft||'—'
  $('apply').disabled=$('remove').disabled=!draft
  addButtons.forEach(b=>b.disabled=draft.length>=12)
}
const addButtons=[...'ABC'].map(l=>button('add','+ '+l,()=>{if(draft.length<12)draft+=l;previewOrder()}))
$('arrange').onclick=()=>{draft=s.order||'AB';previewOrder();$('song').showModal()}
$('orderPresets').querySelectorAll('button').forEach(b=>{b.onclick=()=>{draft=b.dataset.ord;previewOrder()}})
$('remove').onclick=()=>{draft=draft.slice(0,-1);previewOrder()}
$('empty').onclick=()=>{draft='';previewOrder()}
$('discard').onclick=()=>$('song').close()
$('apply').onclick=()=>{if(draft)setOrder(draft);$('song').close()}

$('modeToggle').onclick=()=>{
  if(!s.order){setOrder('AB');return}
  hold=!hold
  if(!hold)part='ABC'.indexOf(s.order[0])
  refresh()
}

function indicators(){
  const active=names.filter((_,i)=>s.enabled[i])
  const singing=levels().slice(0,6).some(Boolean)
  const vocal=s.pattern==='Vowel'?s.vowel:s.pattern
  $('keyReadout').textContent=notes[s.key]+' '+s.scale.toUpperCase()
  $('styleReadout').textContent=s.style.toUpperCase()
  $('bpmReadout').textContent=s.bpm+' BPM'
  $('modeToggle').textContent=orderNow()?'SONG: '+s.order:'LOOP '+letter()
  $('modeToggle').setAttribute('aria-pressed',!!orderNow())
  $('songData').textContent=s.bpm+' BPM / '+options.groove[s.groove]
  $('vocalData').textContent=active.length+' ON / '+vocal
  $('bed').value=s.bed;$('bedValue').textContent=s.bed+'%'
  $('choirLight').classList.toggle('lit',singing)
  $('backLight').classList.toggle('lit',s.backing&&solo<0&&s.bed>0)
  $('practiceLight').classList.toggle('lit',$('fade').checked)
  $('songTitle').value=s.title||'DUMPSTER CHOIR'
}

// Inline bar chord headers + true-interval Chord Picker popover with borrowed-tone indicator
const barChordBtns=Array.from(document.querySelectorAll('.barChord'))
const barActBtns=Array.from(document.querySelectorAll('.barAct'))
const chordPop=$('chordPop')

function updateBarHeaders(){
  const p=current()
  barChordBtns.forEach((b,bar)=>{
    const ch=chordForBar(s,p,bar)
    const dot=ch.borrowed?'<span class="borrowedDot" title="Introduces note outside active scale">✦</span>':''
    b.innerHTML=`${bar+1} · <b>${ch.name}</b><small>${ch.roman}</small>${dot}`
  })
}

function openChordPop(bar,anchor){
  const p=current()
  const curCh=chordForBar(s,p,bar)
  $('chordPopTitle').textContent=`BAR ${bar+1} · ${curCh.name} (${curCh.pc.map(x=>notes[x]).join(' ')})`
  const degWrap=$('chordDegrees'), qWrap=$('chordQuals')
  degWrap.replaceChildren();qWrap.replaceChildren()
  seq(7).forEach(d=>{
    const ch=chord(s,d,p.chordQ?.[bar]||'')
    const btn=document.createElement('button')
    btn.textContent=`${ch.name} (${ch.roman})`
    btn.setAttribute('aria-pressed',p.chords[bar]===d)
    btn.onclick=()=>{
      edit(()=>{p.chords[bar]=d})
      openChordPop(bar,anchor)
    }
    degWrap.append(btn)
  })
  qualities.forEach(q=>{
    const btn=document.createElement('button')
    btn.textContent=q||'Triad'
    btn.setAttribute('aria-pressed',(p.chordQ?.[bar]||'')===q)
    btn.onclick=()=>{
      edit(()=>{p.chordQ??=['','','',''];p.chordQ[bar]=q})
      openChordPop(bar,anchor)
    }
    qWrap.append(btn)
  })
  const bNote=$('chordBorrowedNote')
  if(curCh.borrowed){
    bNote.hidden=false
    bNote.textContent=`✦ Color tone outside ${notes[s.key]} ${s.scale}: ${curCh.outside.map(x=>notes[x]).join(', ')}`
  }else bNote.hidden=true
  if(!chordPop.matches(':popover-open'))chordPop.showPopover()
  const r=anchor.getBoundingClientRect()
  chordPop.style.left=clamp(r.left,4,innerWidth-chordPop.offsetWidth-6)+'px'
  chordPop.style.top=clamp(r.bottom+4,4,innerHeight-chordPop.offsetHeight-6)+'px'
}

barChordBtns.forEach((b,bar)=>{
  b.onclick=()=>openChordPop(bar,b)
  b.ondblclick=e=>{e.preventDefault();$('expandRoll').click()}
})

function section(){
  resetSelection()
  $('sections').replaceChildren()
  seq(3).forEach(i=>button('sections','ABC'[i],()=>{part=i;hold=!!s.order;refresh()},part===i))
  updateEditor()
  updateBarHeaders()
  $('copy').textContent='Copy '+letter()+' → '+'BCA'[part]
  $('hint').textContent=guess(current().lead)
  draw()
}

function persist(){
  // NEVER overwrite localStorage during a temporary shared-link listening session!
  if(sharedSession)return
  try{localStorage.setItem(STORE_KEY,JSON.stringify(s))}
  catch{}
}

const feels={
  Campfire:'Close chords follow the lead',Grunge:'Parallel scale harmonies',
  Cathedral:'Sustained chords under the melody','Doo-wop':'Backbeat replies over held bass',
  Haunted:'High sustained harmonies',Echo:'Staggered copies of the lead',Pulse:'Offbeat chord stabs',
  'Answer back':'The choir answers the first two beats of each bar',
  Conversation:'Raccoons trade phrases and unite on Bar 4',
  Staircase:'Voices enter from low to high',
  Stomp:'Bass and baritone trade hits under the backbeat'
}

$('surprise').onclick=()=>{
  pushRecoverySnapshot('Before Surprise',s)
  sharedSession=false
  $('sharedBanner').hidden=true
  edit(()=>{
    // Preserve locked manual lines across Surprise!
    const preserved=s.parts.map(p=>seq(6).map(v=>s.locked[v]?(v===0?p.lead.slice():(p.manual[v]||score(s,p)[v]).slice()):null))
    surprise(s)
    s.title=(s.style+' '+notes[s.key]+(s.scale==='Minor'?'m':'')).toUpperCase()
    s.parts.forEach((p,pi)=>{
      p.manual.fill(null)
      for(let v=0;v<6;v++){
        if(preserved[pi][v]){
          if(v===0)p.lead=preserved[pi][v]
          else p.manual[v]=preserved[pi][v]
        }
      }
    })
    hold=false;target=0;part=0;solo=-1;muted.clear();$('fade').checked=false
  })
  master?.setSpace?.(s.space)
  if(!playing)play()
}

function syncHistoryBtns(){
  $('undo').disabled=!undoStack.length
  $('redo').disabled=!redoStack.length
}

function refresh(keepTime=false){
  resetSelection()
  updateEditor()
  updateBarHeaders()
  if(!playing&&!levels().some(Boolean))msg('Wake or unmute a raccoon to hear the choir.')
  $('feel').textContent=s.style+' · '+feels[s.style]
  if(!s.enabled[solo])solo=-1
  if(!s.enabled[guide])$('fade').checked=false
  if(guide>=s.count)guide=0
  for(const k in menus){
    menus[k].selectedIndex=['key','groove'].includes(k)?s[k]:options[k].indexOf(s[k])
  }
  flags.forEach(k=>$(k).checked=s[k])
  syncHistoryBtns()
  syncRollButtons()
  persist()
  if(keepTime){mixChanged();return}
  pass=0;beat=-1;singers();section();practice()
  if(playing)begin()
}

function syncRollButtons(){
  const targetLocked=!all()&&Boolean(s.locked[target])
  $('roll').disabled=all()||(target===0?targetLocked&&s.lockChords:targetLocked)
  $('changes').disabled=s.lockChords
  $('roll').dataset.tip=all()
    ?'Choose one singer to roll notes'
    :target===0?`Roll new Lead (${cast[0]}) melody${s.lockChords?' · Chords locked':' & chords'} in ${letter()} (opens Audition)`
    :`Roll new ${names[target]} (${cast[target]}) melody in ${letter()} · Other singers unchanged (opens Audition)`
}

function practice(){
  indicators()
  $('practice').textContent=$('fade').checked?`${names[guide]} (${cast[guide]}) · pass ${Math.min(8,pass+1)}/8 · guide ${Math.round(Math.max(0,1-pass/7)*100)}% · ${pass>=7?'Your turn!':'Sing along.'}`:'Pick a singer and start the loop. Their guide fades over eight passes.'
}

// Audition workflow: OLD · NEW · ROLL AGAIN · KEEP · CANCEL (live A/B while playing!)
function startAudition(label,mutateFn){
  const before=audition?audition.before:JSON.stringify(s)
  if(!audition)snapshot()
  const working=decode(before)
  mutateFn(working)
  const after=JSON.stringify(working)
  audition={before,after,label,showingNew:true,rerollFn:mutateFn}
  s=decode(after)
  $('auditionLabel').textContent=`AUDITION · ${label}`
  $('audOld').setAttribute('aria-pressed','false')
  $('audNew').setAttribute('aria-pressed','true')
  $('auditionBar').hidden=false
  refresh()
  if(!playing)play()
}
function clearAudition(){
  audition=null
  $('auditionBar').hidden=true
}
$('audOld').onclick=()=>{
  if(!audition)return
  audition.showingNew=false
  $('audOld').setAttribute('aria-pressed','true')
  $('audNew').setAttribute('aria-pressed','false')
  s=decode(audition.before)
  refresh()
}
$('audNew').onclick=()=>{
  if(!audition)return
  audition.showingNew=true
  $('audOld').setAttribute('aria-pressed','false')
  $('audNew').setAttribute('aria-pressed','true')
  s=decode(audition.after)
  refresh()
}
$('audAgain').onclick=()=>{
  if(!audition)return
  startAudition(audition.label,audition.rerollFn)
}
$('audKeep').onclick=()=>{
  if(!audition)return
  const kept=audition.showingNew?audition.after:audition.before
  clearAudition()
  s=decode(kept)
  refresh()
  msg('Kept auditioned line · Undo to revert')
}
$('audCancel').onclick=()=>{
  if(!audition)return
  const orig=audition.before
  clearAudition()
  s=decode(orig)
  refresh()
  msg('Restored previous line')
}

function triggerRoll(forVoice,vary=false){
  if(forVoice===6||s.locked[forVoice])return
  const label=`${vary?'VARY':'ROLL'} ${names[forVoice].toUpperCase()} (${cast[forVoice].toUpperCase()}) · ${letter()}`
  startAudition(label,song=>{
    hold=!!song.order
    const p=song.parts[part]
    if(forVoice===0)generate(song,p,vary?'mutate':'roll')
    else reroll(song,p,forVoice,vary)
  })
}

$('roll').onclick=()=>{if(!all())triggerRoll(target,false)}
$('folderRoll').onclick=()=>{if(folderVoice>=0)triggerRoll(folderVoice,false)}
$('mutate').onclick=()=>{if(folderVoice>=0)triggerRoll(folderVoice,true)}
$('clear').onclick=()=>{
  if(folderVoice<0||s.locked[folderVoice])return
  const v=folderVoice
  edit(()=>{
    hold=!!s.order
    const p=current()
    if(v===0)p.lead.fill(0)
    else(p.manual[v]??=score(s,p)[v].slice()).fill(0)
  })
}
$('relink').onclick=()=>{
  if(folderVoice<=0)return
  const v=folderVoice
  edit(()=>{hold=!!s.order;current().manual[v]=null})
}
$('changes').onclick=()=>{
  startAudition(`CHORDS · ${letter()}`,song=>{
    hold=!!song.order
    generate(song,song.parts[part],'changes')
  })
}
$('copy').onclick=()=>edit(()=>{s.parts[(part+1)%3]=structuredClone(current());msg('Copied section '+letter()+' to '+'BCA'[part])})

// Stage View + O-FX Hold-or-Toggle Pads
function setPerformanceView(on){
  resetSelection();performanceView=on
  document.querySelector('main').classList.toggle('perform',performanceView)
  $('ofxDeck').hidden=!performanceView
  $('show').textContent=performanceView?'Edit deck':'Stage view'
  $('show').setAttribute('aria-pressed',performanceView)
  draw()
}
$('show').onclick=()=>setPerformanceView(!performanceView)

$('fxIntensity').oninput=()=>{
  fxState.intensity=Number($('fxIntensity').value)
  $('fxIntensityVal').textContent=fxState.intensity+'%'
  master?.setFx?.(fxState,s.bpm)
}

document.querySelectorAll('.ofxPad').forEach(pad=>{
  const name=pad.dataset.fx
  let downAt=0, wasOn=false
  pad.onpointerdown=e=>{
    e.preventDefault()
    downAt=performance.now()
    wasOn=fxState[name]
    if(!wasOn){
      fxState[name]=true
      pad.setAttribute('aria-pressed','true')
      master?.setFx?.(fxState,s.bpm)
    }
  }
  const release=()=>{
    if(!downAt)return
    const heldMs=performance.now()-downAt
    downAt=0
    if(heldMs>=240){
      // Momentary hold release turns it back off
      fxState[name]=false
    }else{
      // Quick tap toggles state
      fxState[name]=!wasOn
    }
    pad.setAttribute('aria-pressed',String(fxState[name]))
    master?.setFx?.(fxState,s.bpm)
  }
  pad.onpointerup=release
  pad.onpointercancel=release
  pad.onkeydown=e=>{
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault()
      fxState[name]=!fxState[name]
      pad.setAttribute('aria-pressed',String(fxState[name]))
      master?.setFx?.(fxState,s.bpm)
    }
  }
})

// Mobile 3-Mode navigation (PLAY | EDIT | STAGE)
document.querySelectorAll('.mobileModes button').forEach(btn=>{
  btn.onclick=()=>{
    const mode=btn.dataset.mmode
    document.body.dataset.mobileMode=mode
    document.querySelectorAll('.mobileModes button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    if(mode==='edit'){draw()}
  }
})

// Shareable URL button (uses window.history safely!)
$('shareLink').onclick=async()=>{
  const hash='#s='+encodeShare(s)
  try{window.history.replaceState(null,'',hash)}catch{location.hash=hash}
  const url=location.href
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(url)
      const prev=$('shareLink').textContent
      $('shareLink').textContent='Copied!'
      msg('Share link copied — friends can listen & remix safely!')
      setTimeout(()=>$('shareLink').textContent=prev,1800)
      return
    }
  }catch{}
  msg('Share link ready in address bar — copy the URL to share!')
}

// Piano roll drawing with monochrome piano-key left gutter, hovered key highlight,
// clearer octave dividers, and note names inside MIDI bars when zoomed in!
const GUTTER=40, STEP_W=(960-GUTTER)/32
const isBlack=n=>[1,3,6,8,10].includes(n%12)

$('expandRoll').onclick=()=>{
  const on=document.querySelector('main').classList.toggle('rollExpanded')
  $('expandRoll').setAttribute('aria-pressed',String(on))
  $('expandRoll').textContent=on?'⤡ Compact':'⤢ Expand'
  draw()
}
grid.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault()
  verticalZoom=clamp(verticalZoom+(e.deltaY<0?0.18:-0.18),1,2.2)
  grid.style.height=Math.round(250*verticalZoom)+'px'
  draw()
},{passive:false})

function updateInspector(p){
  if(!p||performanceView){$('noteInspector').textContent='';return}
  const bar=p.i>>3, ch=chordForBar(s,current(),bar)
  const leadLine=current().lead
  let leadN=leadLine[p.i]
  if(leadN===-1){let k=p.i;while(k>=0&&leadLine[k]===-1)k--;leadN=leadLine[k]||0}
  const info=noteRole(s,ch,p.n,target===0?0:leadN)
  const pname=notes[p.n%12]+(Math.floor(p.n/12)-1)
  const parts=[pname,info.role+(info.borrowed?' (COLOR)':info.inChord?' (CHORD)':info.inScale?' (SCALE)':' (OUT)')]
  if(info.interval)parts.push(info.interval+' VS LEAD')
  $('noteInspector').textContent=parts.join(' · ')
}

function draw(){
  const rect=(x,y,w,h,c)=>{pen.fillStyle=c;pen.fillRect(x,y,w,h)}
  if(performanceView){
    const mix=levels()
    rect(0,0,960,350,'#050505')
    for(let j=0;j<32;j++)rect(j*30,0,1,350,j%8===0?'#888':'#222')
    for(let j=0;j<6;j++)rect(0,58*j,960,1,'#2a2a2a')
    if(beat>=0)rect(beat*30,0,30,350,'#ffffff1f')
    for(const e of events(s,current())){
      if(e.v===6||!s.enabled[e.v])continue
      const y=e.v*58+27+Math.max(-20,Math.min(20,([67,70,60,48,76,55][e.v]-e.n)*1.6))
      const lit=beat>=e.i&&beat<e.j
      rect(e.i*30+1,y,(e.j-e.i)*30-3,9,colors[e.v]+(mix[e.v]?'ff':'55'))
      if(lit&&mix[e.v])rect(e.i*30+1,y,(e.j-e.i)*30-3,2,'white')
    }
    return
  }
  const mix=levels()
  const lines=events(s,current()).filter(e=>e.v<6&&s.enabled[e.v])
  if(!drag){
    const pr=paintRange()
    topNote=Math.max(pr.at(-1),...lines.map(e=>e.n))
    rowCount=topNote-Math.min(pr[0],...lines.map(e=>e.n))+1
  }
  const step=350/rowCount
  rect(0,0,960,350,'#050505')
  for(let r=0;r<rowCount;r++){
    const n=topNote-r, y=r*step, blk=isBlack(n)
    const inKey=inScale(s,n), isRoot=n%12===s.key, isOctave=n%12===0
    const rowCol=$('shade').checked&&inKey
      ?(colors[target]||'#ffffff')+(isRoot?'44':'1c')
      :(blk?'#080808':'#0f0f0f')
    rect(GUTTER,y,960-GUTTER,step-.6,rowCol)
    // Clearer octave boundary line under every C
    if(isOctave)rect(GUTTER,y+step-1,960-GUTTER,1,'#5a5a5a')
    // Monochrome piano-key left gutter + hovered key highlight
    const keyBg=n===hoverPitch?'#ffffff':isRoot?(colors[target]||'#ffffff'):blk?'#161616':'#d8d8d8'
    rect(0,y,GUTTER-1,step-.5,keyBg)
    if(blk&&!isRoot&&n!==hoverPitch)rect(GUTTER-12,y,11,step-.5,'#555')
    if(step>=10||isOctave||isRoot||n===hoverPitch){
      pen.fillStyle=(isRoot||!blk||n===hoverPitch)?'#000':'#bbb'
      pen.font='bold 9px monospace'
      pen.fillText(notes[n%12]+(Math.floor(n/12)-1),2,y+Math.min(step-1,9))
    }
  }
  for(let i=0;i<32;i++){
    const x=GUTTER+i*STEP_W
    rect(x,0,1,350,i%8===0?'#888':i%2?'#1d1d1d':'#333')
    if(i===beat)rect(x,0,STEP_W,350,'#ffffff28')
  }
  // Draw notes with unison striping + pitch labels when tall enough
  for(const e of lines){
    const matching=lines.filter(o=>o.n===e.n&&o.i<e.j&&o.j>e.i)
    for(let i=e.i;i<e.j;i++){
      const stack=matching.filter(o=>o.i<=i&&i<o.j)
      const h=(step-1)/stack.length
      const y=(topNote-e.n)*step+stack.indexOf(e)*h
      const x=GUTTER+i*STEP_W
      const alpha=!mix[e.v]?'40':!all()&&e.v!==target?'62':'ff'
      rect(x+Number(i===e.i),y,STEP_W-Number(i===e.i)-Number(i===e.j-1),h,colors[e.v]+alpha)
      if(beat===i&&mix[e.v])rect(x+1,y,STEP_W-2,1.5,'white')
    }
    if(step>=12&&(all()||e.v===target)){
      const x=GUTTER+e.i*STEP_W+3
      const y=(topNote-e.n)*step+Math.min(step-2,10)
      pen.fillStyle='#000000'
      pen.font='bold 9px monospace'
      pen.fillText(notes[e.n%12]+(Math.floor(e.n/12)-1),x,y)
    }
  }
  highlight(rect,step)
  if(document.activeElement===grid&&!selection){
    pen.strokeStyle='white'
    pen.strokeRect(GUTTER+1+STEP_W*cursor[0],(topNote-cursor[1])*step,STEP_W-2,step-1)
  }
}

function resetSelection(){selection=drag=hover=null;popup.hidePopover?.()}
function pin(){if(!hold&&s.order){hold=true;updateEditor();beginIfPlaying();indicators()}}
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

barActBtns.forEach((b,k)=>{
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
  const gx=(e.clientX-r.left)*960/r.width
  const t=(gx-GUTTER)/STEP_W
  const row=(e.clientY-r.top)*rowCount/r.height
  return {gx,t,i:clamp(Math.floor(t),0,31),n:topNote-clamp(Math.floor(row),0,rowCount-1),frac:row%1}
}
function hit(p){
  if(p.gx<GUTTER)return null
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
  for(const [k,b] of barActBtns.entries())b.setAttribute('aria-pressed',!!sel?.range&&k*8>=sel.i&&k*8<sel.j)
  if(sel?.range)rect(GUTTER+STEP_W*sel.i,0,STEP_W*(sel.j-sel.i),350,'#ffffff24')
  function outline(i,j,lo,hi){
    pen.strokeStyle='#ffffff';pen.lineWidth=2
    pen.strokeRect(GUTTER+1+STEP_W*i,(topNote-hi)*step+1,STEP_W*(j-i)-2,Math.max(1,(hi-lo+1)*step-2))
    pen.lineWidth=1
  }
  for(const e of sel?.notes||[])outline(e.i,e.j,e.n,e.n)
  if(drag?.mode==='box'){
    const {a,b}=drag
    outline(Math.min(a.i,b.i),Math.max(a.i,b.i)+1,Math.min(a.n,b.n),Math.max(a.n,b.n))
  }
  const h=drag?.preview?.notes[0]||hover
  if(h)rect(GUTTER+h.j*STEP_W-5,(topNote-h.n)*step,4,step,'white')
}

$('paintMode').onchange=()=>grid.classList.toggle('paint',$('paintMode').checked)
grid.oncontextmenu=e=>e.preventDefault()

grid.onpointerdown=e=>{
  if(drag||performanceView||![0,2].includes(e.button))return
  const a=point(e)
  if(a.gx<GUTTER){
    previewPitch(all()?0:target,a.n)
    updateInspector(a)
    return
  }
  pin()
  const note=hit(a)
  at=a.i;cursor=[a.i,a.n]
  const member=selection&&(selection.range?a.i>=selection.i&&a.i<selection.j:note&&selection.notes.some(o=>o.v===note.v&&o.i===note.i))
  const right=e.button===2
  let mode='box'
  if(!right&&!e.shiftKey){
    if(note&&note.j-a.t<.32){mode='size';selection=group([note])}
    else if(note||member){
      mode='move'
      if(!member)selection=group([note])
      if(note){previewPitch(note.v,note.n);lastAuditionNote=note.n}
    }else if(!all()){
      if(!s.enabled[target]){msg('Wake '+cast[target]+' to draw.');return}
      if(!paintRange().includes(a.n)){msg('Outside '+names[target]+'’s vocal range.');return}
      mode='draw';selection=null
      const n=s.snap?nearest(paintRange().filter(x=>inScale(s,x)),a.n):a.n
      previewPitch(target,n);lastAuditionNote=n
    }
  }
  grid.setPointerCapture(e.pointerId)
  drag={mode,a,b:a,right,member,note,x:e.clientX,y:e.clientY,part,id:e.pointerId}
  updateInspector(a)
  draw()
}

grid.onpointermove=e=>{
  if(performanceView)return
  const p=point(e)
  hoverPitch=p.n
  updateInspector(p)
  if(!drag){
    hover=hit(p)
    grid.style.cursor=p.gx<GUTTER?'pointer':hover?(hover.j-p.t<.32?'ew-resize':'grab'):'crosshair'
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
    if(valid(trial)){
      drag.preview=trial
      if(trial.notes.length===1&&trial.notes[0].n!==lastAuditionNote){
        lastAuditionNote=trial.notes[0].n
        previewPitch(trial.notes[0].v,lastAuditionNote)
      }
    }
  }else if(mode==='draw'){
    const n=s.snap?nearest(paintRange().filter(x=>inScale(s,x)),a.n):a.n
    const start=Math.min(a.i,p.i), end=clamp(Math.max(a.i+1,p.i+1),start+1,32)
    drag.preview=group([{v:target,i:start,j:end,n}])
  }
  draw()
}

grid.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const {mode,a,note,right,member,preview,moved}=drag
  drag=hover=null;lastAuditionNote=-1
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
grid.onpointercancel=()=>{drag=hover=null;hoverPitch=-1;draw()}
grid.onpointerleave=()=>{hover=null;hoverPitch=-1;updateInspector(null);draw()}
grid.ondblclick=e=>{
  if(performanceView)return
  const note=hit(point(e))
  if(note)commit(group([note]),null)
}

// Global keyboard shortcuts (with clean dialog/input focus protection)
const qwertyMap={z:60,s:61,x:62,d:63,c:64,v:65,g:66,b:67,h:68,n:69,j:70,m:71,q:72,'2':73,w:74,'3':75,e:76,r:77,'5':78,t:79,'6':80,y:81,'7':82,u:83}
document.addEventListener('keydown',e=>{
  if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return
  if(document.querySelector('dialog[open]'))return
  if(e.key===' '&&document.activeElement!==grid&&document.activeElement?.tagName!=='BUTTON'){
    e.preventDefault();$('play').click();return
  }
  if(performanceView&&/^[1-6]$/.test(e.key)){
    toggleSleep(Number(e.key)-1);return
  }
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&qwertyMap[e.key.toLowerCase()]!==undefined){
    const base=qwertyMap[e.key.toLowerCase()]
    const v=all()?0:target
    const pr=paintRange()
    let n=base
    while(n<pr[0])n+=12
    while(n>pr.at(-1))n-=12
    previewPitch(v,n)
  }
})

grid.onkeydown=e=>{
  if(performanceView)return
  const mod=e.ctrlKey||e.metaKey
  const [i,n]=cursor
  const cmd={c:'copyNotes',v:'pasteNotes',x:'cutNotes',d:'doubleNotes'}[e.key.toLowerCase()]
  if(e.key==='Escape'){resetSelection();grid.focus({preventScroll:true});draw()}
  else if(mod&&cmd)command(cmd)
  else if(mod&&e.key.toLowerCase()==='z')travel(e.shiftKey?redoStack:undoStack,e.shiftKey?undoStack:redoStack)
  else if(mod&&e.key.toLowerCase()==='a'){selection=clip(score(s,current()),voices(),0,32);draw()}
  else if(e.key==='Delete'||e.key==='Backspace'){
    if(!selection){
      const h=hit({gx:GUTTER+1,i,n,frac:0})
      if(h)selection=group([h])
    }
    if(selection)command('eraseNotes')
  }else if(e.key===' '&&!all()&&s.enabled[target]){
    const h=hit({gx:GUTTER+1,i,n,frac:0})
    if(h)selection=group([h])
    else{previewPitch(target,n);commit(null,group([{v:target,i,j:i+1,n}]))}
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

// Audio playback engine with click-free transitions
const volume=()=>Number($('volume').value)/100
$('volume').oninput=()=>{if(master)master.gain.setTargetAtTime(volume(),ctx.currentTime,.015)}

function schedule(sectionIndex,atTime,round,position=0){
  const list=events({...s,count:6,backing:true},s.parts[sectionIndex])
  const mix=levels(round)
  const channels=mix.map((level,i)=>{
    const strip=channel(ctx,loopBus,s.pan[i])
    strip.gain.value=level
    return strip
  })
  list.forEach(e=>{e.output=sing(ctx,channels[e.v].input,e,atTime,s,1)})
  return {sectionIndex,position,at:atTime,round,list,channels,mix,clock:timings(s)}
}

function retune(v){
  if(!playing)return
  for(const loop of [live,next]){
    if(!loop)continue
    let index=0
    for(const e of loop.list){
      if(e.v!==v)continue
      const voice=diction(s,v,index++)
      if(loop.at+e.t<=ctx.currentTime+.025)continue
      e.output?.disconnect()
      Object.assign(e,voice)
      e.output=sing(ctx,loop.channels[v].input,e,loop.at,s,1)
    }
  }
}

let next,live
function begin(fromStart=false){
  clearInterval(timer)
  if(loopBus)fadeDisconnect(loopBus,ctx)
  loopBus=ctx.createGain();loopBus.connect(master)
  master.setSpace?.(s.space||'Alley')
  master.setFx?.(fxState,s.bpm)
  const length=timings(s)[32]
  const position=fromStart?0:live&&orderNow()[live.position]==='ABC'[part]?live.position:orderNow().indexOf('ABC'[part])
  if(fromStart&&orderNow()){part='ABC'.indexOf(orderNow()[0]);section()}
  live=schedule(part,ctx.currentTime+.035,0,position);next=null;pass=0;beat=-1
  practice()
  timer=setInterval(()=>{
    const now=ctx.currentTime, end=live.at+length
    if(!next&&now>end-.18){
      const pos=orderNow()?(live.position+1)%orderNow().length:0
      const sectionIndex=orderNow()?'ABC'.indexOf(orderNow()[pos]):live.sectionIndex
      next=schedule(sectionIndex,Math.max(now,end),live.round+1,pos)
    }
    if(next&&now>=next.at){
      live.channels.forEach(ch=>ch.disconnect())
      live=next;next=null;beat=-1;part=live.sectionIndex;pass=live.round;section();practice()
    }
  },35)
  $('play').textContent='■ Stop';msg('Playing')
}

async function play(){
  const id=++run
  try{
    await ensureAudio()
    if(run!==id)return
    playing=true;begin(true)
  }catch{stop();msg('Audio unavailable. Try another browser.')}
}
function stop(){
  run++;playing=false;clearInterval(timer)
  if(loopBus&&ctx)fadeDisconnect(loopBus,ctx)
  loopBus=null;beat=-1;pass=0
  $('scroll').scrollLeft=0
  $('play').textContent='▶ Play';msg('Stopped');draw();practice()
}
$('play').onclick=()=>playing?stop():play()
$('stop').onclick=()=>{stop();part=orderNow()?'ABC'.indexOf(s.order[0]):part;section();indicators()}

// Main animation loop (with Grom off-key clash detection!)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let lastFrame=-100
function frame(time){
  requestAnimationFrame(frame)
  if(time-lastFrame<(playing?25:65))return
  lastFrame=time
  const active=[],mix=levels()
  let t=0, hasClash=false
  if(playing){
    t=ctx.currentTime-live.at
    const i=Math.max(0,Math.min(31,live.clock.findLastIndex(x=>x<=t)))
    if(i!==beat){
      if(!performanceView&&!drag&&!selection&&$('scroll').clientWidth<grid.clientWidth){
        const left=(GUTTER+STEP_W*i)*grid.clientWidth/960
        const scroller=$('scroll')
        if(left<scroller.scrollLeft||left+grid.clientWidth*STEP_W/960>scroller.scrollLeft+scroller.clientWidth){
          scroller.scrollLeft=Math.max(0,left-GUTTER)
        }
      }
      beat=i;draw()
      const ch=chordForBar(s,current(),i>>3)
      msg(!volume()?'Turn up volume':!mix.some(Boolean)?'Wake or unmute a raccoon':`${letter()} · Bar ${1+(i>>3)} · ${ch.name} (${ch.roman}) · ${s.bpm} BPM`)
    }
    for(const e of live.list)if(e.t<=t&&t<e.t+e.len)active[e.v]=e
    hasClash=active.some((e,v)=>e&&v!==3&&mix[v]>0&&!inScale(s,e.n))
  }
  strips.forEach(({readout},v)=>{
    const n=active[v]?.n
    const label=!s.enabled[v]?'Zzz':muted.has(v)?'MUTE':solo>=0&&solo!==v?'·':!mix[v]?($('fade').checked&&guide===v?'YOU':'0'):n?notes[n%12]+(Math.floor(n/12)-1):'·'
    if(readout.textContent!==label)readout.textContent=label
  })
  paintStage(active,s.enabled,mix,time/1000,t,s.vowel,playing?t*s.bpm/60:null,reduced.matches,all()?-1:target,solo,hasClash)
}

// My Songs & Automatic Recovery Snapshots dialog
function renderMySongs(){
  const libWrap=$('libraryList'), snapWrap=$('snapshotList')
  libWrap.replaceChildren();snapWrap.replaceChildren()
  const lib=getLibrary()
  if(!lib.length)libWrap.innerHTML='<p class="small">No saved songs yet. Click "Save current song" above.</p>'
  lib.forEach((entry,idx)=>{
    const row=document.createElement('div')
    row.className='songRow'
    row.innerHTML=`<span><b>${entry.title}</b><small>${entry.meta}</small></span><div></div>`
    const btns=row.querySelector('div')
    const ld=document.createElement('button');ld.textContent='Load'
    ld.onclick=()=>{
      pushRecoverySnapshot('Before loading '+entry.title,s)
      sharedSession=false;$('sharedBanner').hidden=true
      edit(()=>{s=decode(entry.song);hold=false;target=0;part=0;solo=-1;muted.clear()})
      $('mySongsBox').close();msg('Loaded '+entry.title)
    }
    const del=document.createElement('button');del.textContent='✕'
    del.onclick=()=>{const nextLib=getLibrary();nextLib.splice(idx,1);setLibrary(nextLib);renderMySongs()}
    btns.append(ld,del);libWrap.append(row)
  })
  const snaps=getSnapshots()
  if(!snaps.length)snapWrap.innerHTML='<p class="small">Recovery snapshots are saved automatically before Surprise, Preset, or Remix.</p>'
  snaps.forEach(sn=>{
    const row=document.createElement('div')
    row.className='songRow'
    row.innerHTML=`<span><b>${sn.title}</b><small>${sn.reason} · ${sn.at}</small></span><div></div>`
    const res=document.createElement('button');res.textContent='Restore'
    res.onclick=()=>{
      sharedSession=false;$('sharedBanner').hidden=true
      edit(()=>{s=decode(sn.song);hold=false;target=0;part=0;solo=-1;muted.clear()})
      $('mySongsBox').close();msg('Restored snapshot: '+sn.title)
    }
    row.querySelector('div').append(res);snapWrap.append(row)
  })
}
$('mySongsBtn').onclick=()=>{renderMySongs();$('mySongsBox').showModal()}
$('doneMySongs').onclick=()=>$('mySongsBox').close()
$('saveToLibrary').onclick=()=>{
  const lib=getLibrary()
  const title=(s.title||'UNTITLED CHOIR').trim()
  lib.unshift({title,meta:`${notes[s.key]} ${s.scale} · ${s.bpm} BPM · ${s.style}`,song:structuredClone(s)})
  setLibrary(lib);renderMySongs()
  msg('Saved "'+title+'" to My Songs')
}

// Menu, Export & Dialogs
$('help').onclick=()=>$('helpBox').showModal()
$('closeHelp').onclick=()=>$('helpBox').close()
$('files').onclick=()=>{
  $('storage').textContent=sharedSession?'Listening to a shared song (your local song is untouched).':'Autosaved in this browser. Use My Songs or JSON for backups.'
  $('fileStatus').textContent=''
  $('exportOrder').textContent='One pass · '+(s.order||'Section '+letter())+' · '+s.bpm+' BPM · '+s.space
  $('fileBox').showModal()
}
$('closeFiles').onclick=()=>$('fileBox').close()
function loadSong(song){
  pushRecoverySnapshot('Before JSON load',s)
  sharedSession=false;$('sharedBanner').hidden=true
  edit(()=>{
    s=song;hold=false;target=0;part=s.order?'ABC'.indexOf(s.order[0]):0;solo=-1;muted.clear();$('fade').checked=false
  })
  $('fileBox').close()
  msg('Song loaded · Undo or My Songs to revert')
}
$('save').onclick=()=>download(new Blob([JSON.stringify(s)],{type:'application/json'}),'json',(s.title||'Dumpster-Choir').replace(/[^a-z0-9]+/gi,'-'))
$('open').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  try{
    const f=$('file').files[0];if(!f||f.size>80000)throw Error()
    loadSong(decode(await f.text()))
  }catch{$('fileStatus').textContent='Choose a valid Dumpster Choir song file.'}
  $('file').value=''
}
for(const type of ['midi','wav','stems'])$(type).onclick=async()=>{
  const parts=s.order?[...s.order].map(l=>s.parts['ABC'.indexOf(l)]):[current()]
  try{
    $(type).disabled=true
    const mix=levels()
    if(!parts.some(p=>events(s,p).some(e=>mix[e.v]))||(type!=='midi'&&!volume())){
      $('fileStatus').textContent='No audible notes. Check the melody, mutes and volume.'
      return
    }
    $('fileStatus').textContent=type==='stems'?'Rendering individual WAV stems…':'Preparing '+type.toUpperCase()+'…'
    if(type==='midi')midi(s,parts,mix)
    else if(type==='wav')await wav(s,parts,mix,volume(),fxState)
    else{
      const count=await wavStems(s,parts,mix,volume(),fxState)
      $('fileStatus').textContent=`Exported ${count} synchronized WAV stems!`
      return
    }
    $('fileStatus').textContent='Export ready. Check your downloads.'
  }catch{$('fileStatus').textContent='Check your mix or try a different browser.'}
  finally{$(type).disabled=false}
}

$('timbre').onchange=()=>edit(()=>{s.timbre=$('timbre').value;s.backing=true})

// Target singer selection (ALWAYS resets selection & refreshes dependent controls cleanly!)
const rangeFor=[55,55,48,36,63,42]
const paintRange=()=>all()||target===0?rows:seq([25,31,31,25,28,31][target]).map(i=>rangeFor[target]+i)

const targetLabels=[...names.map((n,i)=>`${n} · ${cast[i]}`),'All 6 singers']
const pickSinger=menu('quicktarget','',targetLabels,0,i=>selectTarget(i))

function selectTarget(i){
  resetSelection()
  target=i
  if(!all()&&!s.enabled[target])edit(()=>{s.enabled[target]=true;muted.delete(target)},true)
  cursor=[0,[69,68,61,46,75,54,69][target]]
  updateEditor()
  syncRollButtons()
  singers()
  draw()
}

const panels=['group','music','tempo']
function toggleDrawer(id){
  drawer=drawer===id?'':id
  for(const k of panels){
    $(k).hidden=k!==drawer
    $('open'+k).setAttribute('aria-expanded',String(k===drawer))
  }
}
panels.forEach(id=>$('open'+id).onclick=()=>toggleDrawer(id))
document.querySelectorAll('.closeDrawer').forEach(b=>b.onclick=()=>toggleDrawer(b.dataset.close))

function updateEditor(){
  pickSinger.selectedIndex=target
  $('quicktarget').style.setProperty('--chosen',(colors[target]||'#ffffff'))
  $('rollLabel').textContent=all()?'All 6':target===0?'Roll '+letter():'Roll '+names[target]
  $('timbre').value=s.timbre
  syncRollButtons()
}

$('hamb').onclick=()=>$('nav').showModal()
$('doneNav').onclick=()=>$('nav').close()
$('saveQuick').onclick=()=>$('files').onclick()
$('prefs').onclick=()=>$('options').showModal()
$('doneOptions').onclick=()=>$('options').close()
$('practiceBtn').onclick=()=>$('rehearse').showModal()
$('donePractice').onclick=()=>$('rehearse').close()
$('startPractice').onclick=()=>{if(playing)stop();else play()}
for(const id of ['mySongsBtn','help','files','practiceBtn','prefs']){
  const action=$(id).onclick
  $(id).onclick=()=>{$('nav').close();action()}
}

for(const id of ['shade','transposeKey','auditionOpt','showNamesFirst']){
  try{
    const saved=localStorage.getItem(STORE_KEY+'-'+id)
    if(saved!==null)$(id).checked=saved==='on'
  }catch{}
  $(id).onchange=()=>{
    try{localStorage.setItem(STORE_KEY+'-'+id,$(id).checked?'on':'off')}catch{}
    singers();draw()
  }
}

// Contextual OLED status preview on hover (desktop only)
document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return
  const el=e.target.closest('[data-tip]')
  if(el&&el.dataset.tip)$('status').textContent=el.dataset.tip
})
document.addEventListener('pointerout',e=>{
  if(e.pointerType!=='mouse')return
  if(e.target.closest('[data-tip]'))$('status').textContent=baseStatus
})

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

// 9:16 Video recording with live O-FX parity
async function startVideo(orderStr){
  const mix=levels()
  if(!volume()||!mix.some(Boolean)){msg('Turn up a part and master volume first.');return}
  stop()
  $('video').disabled=$('videoClip').disabled=true
  try{
    await ensureAudio()
    const {record}=await import('./video.js?v=210')
    record(ctx,s,orderStr,mix,volume(),fxState)
  }catch{msg('Video unavailable. Try WAV or another browser.')}
  finally{$('video').disabled=$('videoClip').disabled=false}
}
$('videoClip').onclick=()=>startVideo(letter())
$('video').onclick=()=>startVideo(s.order||letter())
$('recordHere').onclick=()=>{$('fileBox').close();startVideo(s.order||letter())}

// Shared-link listening & broken-link banner setup (runs AFTER all editor vars are initialized!)
if(sharedSession){
  $('sharedBanner').hidden=false
  $('sharedBanner').classList.remove('warn')
  $('sharedMsg').textContent=`SHARED CHOIR: "${s.title}" · LISTENING MODE (YOUR SAVED SONG IS SAFE)`
  setPerformanceView(true)
  $('playShared').onclick=()=>{play()}
  $('remixShared').onclick=()=>{
    if(savedLocalSong)pushRecoverySnapshot('Before Remix',savedLocalSong)
    sharedSession=false
    try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
    $('sharedBanner').hidden=true
    setPerformanceView(false)
    persist()
    msg('Remix ready! Your previous song is saved in My Songs → Recovery.')
  }
  $('dismissShared').onclick=()=>{
    sharedSession=false
    try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
    $('sharedBanner').hidden=true
    setPerformanceView(false)
    s=savedLocalSong?structuredClone(savedLocalSong):buildFromStarter(starters[0])
    refresh()
    msg('Returned to your saved song.')
  }
}else if(invalidShare){
  $('sharedBanner').hidden=false
  $('sharedBanner').classList.add('warn')
  $('sharedMsg').textContent='INVALID OR TRUNCATED SHARE LINK — YOUR SAVED SONG IS SAFE.'
  $('playShared').hidden=true
  $('remixShared').hidden=true
  $('dismissShared').textContent='Dismiss'
  $('dismissShared').onclick=()=>{$('sharedBanner').hidden=true}
}

refresh()
requestAnimationFrame(frame)
