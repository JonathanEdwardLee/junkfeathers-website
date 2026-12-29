import {mountImport} from './midi-import.js?v=230'
import {playbackSong,playbackNote} from './transport.js?v=250'
import {mountEditor} from './editor.js?v=241'
import {STORE_KEY,options,defaultPan,flags,buildFromStarter,decode,loadSavedSong,getLibrary,setLibrary,getSnapshots,pushRecoverySnapshot,persist,encodeShare,decodeShare} from './storage.js?v=230'
import {
  score,reroll,roles as names,cast,personalities,spaces,voicings,qualities,patterns,diction,
  voiceChoices,notes,scales,styles,vowels,seq,nearest,inScale,chord,chordForBar,
  noteRole,transposeSong,rows,generate,surprise,starters,guess,timings,events
} from './music.js?v=250'
import {channel,bus,sing,auditionNote,fadeDisconnect,download,wav,wavStems,midi} from './sound.js?v=230'
import {stage,colors} from './stage.js?v=230'
import {createVocalCoach} from './vocal-coach.js?v=250'

const $=id=>document.getElementById(id)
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
let performanceView=false
let audition=null // { before, after, label, showingNew, rerollFn }
let baseStatus='Press Play — tap a raccoon on stage to wake/sleep, or click its name tab for controls.'

const fxState={lofi:false,echo:false,slow:false,stutter:false,intensity:75}
const letter=()=>'ABC'[part], orderNow=()=>hold?'':s.order
const paintStage=stage($('stage')), grid=$('grid')
const current=()=>s.parts[part]
const msg=t=>{baseStatus=t;$('status').textContent=t}
const all=()=>target===6
const voices=()=>all()?seq(6):[target]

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
  edit(()=>{
    s=buildFromStarter(starters[Number(idx)])
    hold=false;target=0;part=0;solo=-1;muted.clear();$('fade').checked=false
  })
  $('presetPick').value=''
  if(!playing)play()
}

$('songTitle').oninput=()=>{s.title=$('songTitle').value.toUpperCase();persist(s,sharedSession)}
for(const k of flags)$(k).onchange=()=>edit(()=>s[k]=$(k).checked,true)

let rehearsal=null
function levels(round=pass){
  const awake=rehearsal??s.enabled
  const lv=seq(7).map(v=>v===6?Number(!rehearsal&&s.backing&&solo<0)*s.bed/100:Number(awake[v]&&!muted.has(v)&&(solo<0||solo===v))*s.level[v]/100)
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
$('folderLevel').onchange=()=>{folderSliderMoving=false;persist(s,sharedSession)}

$('folderPan').oninput=()=>{
  if(folderVoice<0)return
  if(!folderSliderMoving){snapshot();folderSliderMoving=true;syncHistoryBtns()}
  const x=Number($('folderPan').value)
  s.pan[folderVoice]=x
  $('folderPanVal').textContent=x===0?'C':(x<0?'L':'R')+Math.abs(x)
  mixChanged()
}
$('folderPan').onchange=()=>{folderSliderMoving=false;persist(s,sharedSession)}

$('lockSinger').onchange=()=>{
  if(folderVoice<0)return
  edit(()=>{
    s.locked[folderVoice]=$('lockSinger').checked
    if(folderVoice===0)s.lockLead=s.locked[0]
    else if(s.locked[folderVoice]){
      for(const p of s.parts)p.manual[folderVoice]??=score(s,p)[folderVoice].slice()
    }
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
  $('relink').disabled=locked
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
  b.innerHTML=`<span class="sPrimary">${role}</span><span class="sSub">${cast[i]}</span><em aria-hidden="true" class="sNote">·</em><span class="lockTag" hidden>🔒</span>`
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
  m.setAttribute('aria-label','Mute '+cast[i])
  soloButton.setAttribute('aria-label','Solo '+cast[i])
  const g=button('guide',`${role} (${cast[i]})`,()=>{
    guide=i
    rehearsal=seq(6).map(v=>v===guide)
    mixChanged(true)
  })
  g.style.setProperty('--part',colors[i])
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
$('bed').onchange=()=>{adjustingBed=false;persist(s,sharedSession)}

function singers(){
  const namesFirst=$('showNamesFirst').checked
  strips.forEach(({b,m,g,primaryEl,subEl,lockTag,soloButton},i)=>{
    const off=muted.has(i)
    primaryEl.textContent=namesFirst?cast[i]:names[i]
    const subLabel=namesFirst?names[i]:cast[i]
    subEl.textContent=subLabel
    b.setAttribute('aria-expanded',String(folderVoice===i))
    b.setAttribute('aria-controls','singerFolder')
    lockTag.hidden=!s.locked[i]
    m.disabled=soloButton.disabled=!s.enabled[i]
    b.classList.toggle('editing',target===i)
    b.classList.toggle('folderOpen',folderVoice===i)
    b.classList.toggle('asleep',!s.enabled[i])
    m.setAttribute('aria-pressed',off)
    soloButton.setAttribute('aria-pressed',solo===i)
    g.setAttribute('aria-pressed',guide===i)
  })
  syncFolder()
}

function mixChanged(restartGuide=false){
  if(playing){
    if(restartGuide&&rehearsal)begin(true)
    else if(live.song.bpm!==liveSong().bpm)syncEffects()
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
$('fade').onchange=()=>{solo=-1;muted.clear();mixChanged(true)}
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
  if(resume)play(false)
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
  seq(3).forEach(i=>button('sections','ABC'[i],()=>{clearAudition();part=i;hold=!!s.order;refresh()},part===i))
  updateEditor()
  updateBarHeaders()
  $('copy').textContent='Copy '+letter()+' → '+'BCA'[part]
  $('hint').textContent=guess(current().lead)
  draw()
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
  if(folderVoice!==target)folderVoice=-1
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
  persist(s,sharedSession)
  if(keepTime){mixChanged();return}
  pass=0;beat=-1;singers();section();practice()
  if(playing)begin()
}

function syncRollButtons(){
  const targetLocked=!all()&&Boolean(s.locked[target])
  $('roll').disabled=all()||targetLocked
  $('changes').disabled=s.lockChords
  $('roll').dataset.tip=all()
    ?'Choose one singer to roll notes'
    :target===0?`Roll new Lead (${cast[0]}) melody${s.lockChords?' · Chords locked':' & chords'} in ${letter()} (opens Audition)`
    :`Roll new ${names[target]} (${cast[target]}) melody in ${letter()} · Other singers unchanged (opens Audition)`
}

function practice(){
  indicators()
  $('startPractice').textContent=playing?'Stop':'Play'
  if(!$('rehearse').open||!rehearsal)return
  const fade=$('fade').checked
  $('practiceTempo').textContent=liveSong().bpm+' BPM'
  $('practiceName').textContent=names[guide]+' · '+cast[guide]
  $('practiceScreen').style.setProperty('--part',colors[guide])
  practiceTaps.forEach((button,i)=>{
    button.setAttribute('aria-pressed',String(rehearsal[i]))
    button.setAttribute('aria-label',(rehearsal[i]?'Sleep ':'Wake ')+cast[i])
  })
  $('practice').textContent=!volume()?'Master volume is zero.':
    !rehearsal[guide]?'Guide asleep · Tap '+cast[guide]+' to wake.':
    !s.level[guide]?'This singer’s level is zero.':
    !score(s,current())[guide].some(n=>n>0)?'No notes here. Try another section.':
    !fade?'Full guide · Repeat at your own pace':pass>=7?'Your turn · Guide silent':
    'Pass '+(pass+1)+' / 8 · Guide '+Math.round((1-pass/7)*100)+'%'
  practiceParts.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===part)))
}

// Audition workflow: OLD · NEW · ROLL AGAIN · KEEP · CANCEL (live A/B while playing!)
function startAudition(label,mutateFn){
  if(audition&&audition.label!==label)clearAudition()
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
  grid.style.height=''
  if(on||document.querySelector('.dc-app').dataset.mobileMode==='stage'){
    document.querySelector('.dc-app').dataset.mobileMode=on?'stage':'edit'
    document.querySelectorAll('.mobileModes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mmode===document.querySelector('.dc-app').dataset.mobileMode)))
  }
  document.querySelector('.dc-panel').classList.toggle('perform',performanceView)
  $('ofxDeck').hidden=!performanceView
  $('show').textContent=performanceView?'Edit deck':'Stage view'
  $('show').setAttribute('aria-pressed',performanceView)
  draw()
}
$('show').onclick=()=>setPerformanceView(!performanceView)

$('fxIntensity').oninput=()=>{
  fxState.intensity=Number($('fxIntensity').value)
  $('fxIntensityVal').textContent=fxState.intensity+'%'
  syncEffects()
}

document.querySelectorAll('.ofxPad').forEach(pad=>{
  const name=pad.dataset.fx
  let downAt=0, wasOn=false
  pad.onpointerdown=e=>{
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
    downAt=performance.now()
    wasOn=fxState[name]
    if(!wasOn){
      fxState[name]=true
      pad.setAttribute('aria-pressed','true')
      syncEffects()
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
    syncEffects()
  }
  pad.onpointerup=release
  pad.onpointercancel=release
  pad.onkeydown=e=>{
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault()
      fxState[name]=!fxState[name]
      pad.setAttribute('aria-pressed',String(fxState[name]))
      syncEffects()
    }
  }
})

// Mobile 3-Mode navigation (PLAY | EDIT | STAGE)
document.querySelectorAll('.mobileModes button').forEach(btn=>{
  btn.onclick=()=>{
    const mode=btn.dataset.mmode
    document.querySelector('.dc-app').dataset.mobileMode=mode
    document.querySelectorAll('.mobileModes button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    setPerformanceView(mode==='stage')
  }
})

function trackChoir(eventName,format){
  document.dispatchEvent(new CustomEvent('jf:analytics-intent',{detail:{eventName,format}}))
}
let shareReset
$('shareLink').onclick=async()=>{
  const hash='#s='+encodeShare(s)
  const url=location.origin+location.pathname+hash
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(url)
      trackChoir('choir_share_copy')
      clearTimeout(shareReset)
      $('shareLink').textContent='Copied!'
      msg('Share link copied — friends can listen & remix safely!')
      shareReset=setTimeout(()=>$('shareLink').textContent='Share link',1800)
      return
    }
  }catch{}
  trackChoir('choir_share_prompt')
  window.prompt('Copy your choir link',url)
}


const {draw,resetSelection,GUTTER,STEP_W,busy,setCursor}=mountEditor({
  get s(){return s}, get beat(){return beat},get target(){return target},
  get hold(){return hold},set hold(v){hold=v},get playing(){return playing},
  get performanceView(){return performanceView},get undoStack(){return undoStack},get redoStack(){return redoStack}
},{$,grid,clamp,current,levels,all,voices,edit,updateEditor,indicators,begin,msg,titleFor,letter,previewPitch,toggleSleep,travel})
// Audio playback engine with click-free transitions
const volume=()=>Number($('volume').value)/100
$('volume').oninput=()=>{if(master)master.gain.setTargetAtTime(volume(),ctx.currentTime,.015)}

let practiceSpeed=1, practiceOctave=0, countInTimer=0
function schedule(sectionIndex,atTime,round,position=0,offset=0){
  const song=liveSong()
  const oct=rehearsal?practiceOctave:0
  const list=events({...song,count:6,backing:true},s.parts[sectionIndex]).map(e=>playbackNote(e,fxState,oct))
  const mix=levels(round)
  const channels=mix.map((level,i)=>{
    const strip=channel(ctx,loopBus,s.pan[i])
    strip.gain.value=level
    return strip
  })
  // Re-attack just the remaining portion of a sustained note on a speed change.
  for(const e of list){
    const remaining=e.t+e.len-offset
    if(remaining<=0)continue
    const note=e.t<offset?{...e,t:offset,len:remaining}:e
    e.output=sing(ctx,channels[e.v].input,note,atTime,song,1)
  }
  return {sectionIndex,position,at:atTime,round,list,channels,mix,clock:timings(song),song,slow:fxState.slow}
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
      Object.assign(e,voice,{persona:s.personalities[v]})
      e.output=sing(ctx,loop.channels[v].input,e,loop.at,s,1)
    }
  }
}

let next,live
const liveSong=()=>playbackSong(s,fxState,rehearsal?practiceSpeed:1)
function syncEffects(restartGuide=false){
  const round=restartGuide?0:pass
  const song=liveSong()
  if(playing&&live&&(live.slow!==fxState.slow||live.song.bpm!==song.bpm||restartGuide)){
    const phase=clamp((ctx.currentTime-live.at)/live.clock[32],0,.9999)
    begin(false,phase,round)
  }else master?.setFx?.(fxState,song.bpm)
}
function begin(fromStart=false,phase=0,round=0){
  clearInterval(timer)
  if(loopBus)fadeDisconnect(loopBus,ctx)
  loopBus=ctx.createGain();loopBus.connect(master)
  master.setSpace?.(s.space||'Alley')
  const song=liveSong()
  master.setFx?.(fxState,song.bpm)
  const offset=phase*timings(song)[32]
  const position=fromStart?0:live&&orderNow()[live.position]==='ABC'[part]?live.position:orderNow().indexOf('ABC'[part])
  if(fromStart&&orderNow()){part='ABC'.indexOf(orderNow()[0]);section()}
  live=schedule(part,ctx.currentTime+.025-offset,round,position,offset);next=null;pass=round;beat=-1
  practice()
  timer=setInterval(()=>{
    const now=ctx.currentTime, end=live.at+live.clock[32]
    if(!next&&now>end-.18){
      const pos=orderNow()?(live.position+1)%orderNow().length:0
      const sectionIndex=orderNow()?'ABC'.indexOf(orderNow()[pos]):live.sectionIndex
      next=schedule(sectionIndex,Math.max(now,end),live.round+1,pos)
    }
    if(next&&now>=next.at){
      live.channels.forEach(ch=>ch.disconnect())
      live=next;next=null;beat=-1;part=live.sectionIndex;pass=live.round;master.setFx?.(fxState,live.song.bpm);section();practice()
    }
  },35)
  $('play').textContent='■ Stop';msg('Playing')
}

async function play(countStart=true){
  const id=++run
  try{
    await ensureAudio()
    if(run!==id)return
    playing=true;begin(true)
    if(countStart)trackChoir('choir_play')
  }catch{stop();msg('Audio unavailable. Try another browser.')}
}
function stop(){
  run++;playing=false;clearInterval(timer);clearTimeout(countInTimer);countInTimer=0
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
      if(!performanceView&&!busy()&&$('scroll').clientWidth<grid.clientWidth){
        const left=(GUTTER+STEP_W*i)*grid.clientWidth/960
        const scroller=$('scroll')
        if(left<scroller.scrollLeft||left+grid.clientWidth*STEP_W/960>scroller.scrollLeft+scroller.clientWidth){
          scroller.scrollLeft=Math.max(0,left-GUTTER)
        }
      }
      beat=i;draw()
      const ch=chordForBar(s,current(),i>>3)
      msg(!volume()?'Turn up volume':!mix.some(Boolean)?'Wake or unmute a raccoon':`${letter()} · Bar ${1+(i>>3)} · ${ch.name} (${ch.roman}) · ${live.song.bpm} BPM`)
    }
    for(const e of live.list)if(e.t<=t&&t<e.t+e.len)active[e.v]=e
    hasClash=active.some((e,v)=>e&&v!==3&&mix[v]>0&&!inScale(s,e.n))
  }
  strips.forEach(({readout},v)=>{
    const n=active[v]?.n
    const label=!s.enabled[v]?'Zzz':muted.has(v)?'MUTE':solo>=0&&solo!==v?'·':!mix[v]?($('fade').checked&&guide===v?'YOU':'0'):n?notes[n%12]+(Math.floor(n/12)-1):'·'
    if(readout.textContent!==label)readout.textContent=label
  })
  if($('rehearse').open){
    const note=active[guide]?.n
    const pitch=note?notes[note%12]+(Math.floor(note/12)-1):'—'
    if($('practicePitch').textContent!==pitch)$('practicePitch').textContent=pitch
    vocalCoach.setTarget(note||null,colors[guide])
    vocalCoach.tick()
  }
  paintStage(active,rehearsal??s.enabled,mix,time/1000,t,s.vowel,playing?t*live.song.bpm/60:null,reduced.matches,rehearsal?guide:all()?-1:target,solo,hasClash)
  if($('rehearse').open)practicePen.drawImage($('stage'),0,0,480,114)
}

// My Songs & Automatic Recovery Snapshots dialog
function songLabel(row,title,detail){
  row.innerHTML='<span><b></b><small></small></span><div></div>'
  row.querySelector('b').textContent=title
  row.querySelector('small').textContent=detail
}
function renderMySongs(){
  const libWrap=$('libraryList'), snapWrap=$('snapshotList')
  libWrap.replaceChildren();snapWrap.replaceChildren()
  const lib=getLibrary()
  if(!lib.length)libWrap.innerHTML='<p class="small">No saved songs yet. Click "Save current song" above.</p>'
  lib.forEach((entry,idx)=>{
    const row=document.createElement('div')
    row.className='songRow'
    songLabel(row,entry.title,entry.meta)
    const btns=row.querySelector('div')
    const ld=document.createElement('button');ld.textContent='Load'
    ld.onclick=()=>{
      pushRecoverySnapshot('Before loading '+entry.title,s)
      exitListening()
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
    songLabel(row,sn.title,sn.reason+' · '+sn.at)
    const res=document.createElement('button');res.textContent='Restore'
    res.onclick=()=>{
      exitListening()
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

mountImport({$,grid,getSong:()=>s,getPart:()=>part,applyImport(index,lines,bpm,key){
  pushRecoverySnapshot('Before MIDI import',s)
  edit(()=>{
    part=index;hold=true;target=lines[0].v;folderVoice=-1
    const original=score(s,current())
    if(bpm)s.bpm=bpm
    if(key){s.key=key.key;s.scale=key.scale}
    for(let v=1;v<6;v++)if(s.locked[v]&&!current().manual[v])current().manual[v]=original[v].slice()
    for(const {v,line} of lines){
      s.enabled[v]=true;muted.delete(v)
      if(v)current().manual[v]=line
      else current().lead=line
    }
  })
  msg('MIDI imported into '+letter()+' · Undo to restore')
}})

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
function exitListening(){
  if(sharedSession){
    const prior=loadSavedSong()
    if(prior)pushRecoverySnapshot('Before switching songs',prior)
    window.history.replaceState(null,'',location.pathname+location.search)
    sharedSession=false
    setPerformanceView(false)
  }
  $('sharedBanner').hidden=true
}
function loadSong(song){
  pushRecoverySnapshot('Before JSON load',s)
  exitListening()
  edit(()=>{
    s=song;hold=false;target=0;part=s.order?'ABC'.indexOf(s.order[0]):0;solo=-1;muted.clear();$('fade').checked=false
  })
  $('fileBox').close()
  msg('Song loaded · Undo or My Songs to revert')
}
$('save').onclick=()=>{
  download(new Blob([JSON.stringify(s)],{type:'application/json'}),'json',(s.title||'Dumpster-Choir').replace(/[^a-z0-9]+/gi,'-'))
  trackChoir('choir_export','json')
}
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
      if(count)trackChoir('choir_export',type)
      $('fileStatus').textContent=`Exported ${count} synchronized WAV stems!`
      return
    }
    trackChoir('choir_export',type)
    $('fileStatus').textContent='Export ready. Check your downloads.'
  }catch{$('fileStatus').textContent='Check your mix or try a different browser.'}
  finally{$(type).disabled=false}
}

$('timbre').onchange=()=>edit(()=>{s.timbre=$('timbre').value;s.backing=true})

// Target singer selection (ALWAYS resets selection & refreshes dependent controls cleanly!)

const targetLabels=[...names.map((n,i)=>`${n} · ${cast[i]}`),'All 6 singers']
const pickSinger=menu('quicktarget','',targetLabels,0,i=>selectTarget(i))

function selectTarget(i){
  resetSelection()
  target=i
  if(folderVoice!==i)folderVoice=-1
  if(!all()&&!s.enabled[target])edit(()=>{s.enabled[target]=true;muted.delete(target)},true)
  setCursor([69,68,61,46,75,54,69][target])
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
// Rehearsal is temporary. Keep its section, guide fade, speed and octave out of song storage.
const vocalCoach=createVocalCoach({
  canvas:$('practiceLane'),noteEl:$('coachNote'),centsEl:$('coachCents'),
  scoreEl:$('coachScore'),needleEl:$('coachNeedle'),meterEl:$('coachMeter'),
  statusEl:$('coachStatus'),micBtn:$('practiceMicBtn')
})
$('practiceResetScore').onclick=()=>vocalCoach.resetScore()
const practicePen=$('practiceStage').getContext('2d')
const practiceTaps=cast.map((name,i)=>button('practiceTaps','',()=>{
  rehearsal[i]=!rehearsal[i]
  // Keep both the current and pre-scheduled loop in sync, including the fade counter.
  mixChanged()
},false))
const practiceParts=seq(3).map(i=>button('practiceParts','ABC'[i],()=>{
  part=i;pass=0;section()
  if(playing)begin(true)
  practice()
},false))
const practiceSpeedBtns=[...document.querySelectorAll('#practiceSpeeds button[data-pspeed]')]
practiceSpeedBtns.forEach(btn=>{
  btn.onclick=()=>{
    practiceSpeed=Number(btn.dataset.pspeed)||1
    practiceSpeedBtns.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    if(playing)begin(false,0,pass)
    practice()
  }
})
const practiceOctBtns=[...document.querySelectorAll('#practiceOctaves button[data-poct]')]
practiceOctBtns.forEach(btn=>{
  btn.onclick=()=>{
    practiceOctave=Number(btn.dataset.poct)||0
    practiceOctBtns.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    if(playing)begin(false,0,pass)
    practice()
  }
})
document.querySelectorAll('.practiceWarmups button[data-warmup]').forEach(btn=>{
  btn.onclick=()=>{
    const found=starters.find(st=>st.title===btn.dataset.warmup)
    if(!found)return
    stop()
    snapshot()
    s=buildFromStarter(found)
    part=0;pass=0;guide=0
    rehearsal=seq(6).map(i=>i===0)
    vocalCoach.resetScore()
    refresh()
    mixChanged()
    $('practice').textContent=`Loaded ${found.title} · Press Play to sing!`
  }
})
function playClickPulse(atTime,accent){
  const osc=ctx.createOscillator(), g=ctx.createGain()
  osc.type='triangle'
  osc.frequency.setValueAtTime(accent?1180:840,atTime)
  g.gain.setValueAtTime(.0001,atTime)
  g.gain.linearRampToValueAtTime(.22,atTime+.005)
  g.gain.exponentialRampToValueAtTime(.0001,atTime+.065)
  osc.connect(g);g.connect(master)
  osc.start(atTime);osc.stop(atTime+.07)
}
async function startRehearsal(){
  if(playing||countInTimer){stop();return}
  vocalCoach.resetScore()
  if(!$('practiceCountIn').checked){void play();return}
  const id=++run
  try{
    await ensureAudio()
    if(run!==id)return
    const beatSec=60/liveSong().bpm
    const t0=ctx.currentTime+.04
    for(let b=0;b<4;b++)playClickPulse(t0+b*beatSec,b===0)
    $('startPractice').textContent='Stop'
    $('practice').textContent='Count-in: 1 · 2 · 3 · 4…'
    countInTimer=setTimeout(()=>{
      countInTimer=0
      if(run!==id||!$('rehearse').open)return
      playing=true;begin(true)
      trackChoir('choir_play')
    },Math.round(beatSec*4*1000))
  }catch{stop()}
}
let beforePractice
function openPracticeBooth(){
  beforePractice={part,hold,solo,muted,playing,guide,fx:{...fxState}}
  stop()
  solo=-1;muted=new Set();hold=true
  guide=target<6?target:Math.max(0,s.enabled.indexOf(true))
  rehearsal=seq(6).map(i=>i===guide)
  practiceSpeed=1;practiceOctave=0
  practiceSpeedBtns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pspeed==='1')))
  practiceOctBtns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.poct==='0')))
  $('fade').checked=false
  Object.assign(fxState,{slow:false,echo:false,stutter:false,lofi:false})
  syncEffects()
  vocalCoach.resetScore()
  $('rehearse').showModal()
  mixChanged()
}
$('practiceBtn').onclick=openPracticeBooth
$('practiceTopBtn').onclick=openPracticeBooth
$('rehearse').onclose=()=>{
  stop()
  vocalCoach.stop()
  rehearsal=null
  practiceSpeed=1;practiceOctave=0
  const prev=beforePractice
  part=prev.part;hold=prev.hold;solo=prev.solo;muted=prev.muted;guide=prev.guide
  $('fade').checked=false
  Object.assign(fxState,prev.fx)
  syncEffects();section();mixChanged()
  if(prev.playing){playing=true;begin()}
}
$('donePractice').onclick=()=>$('rehearse').close()
$('startPractice').onclick=()=>void startRehearsal()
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
    const {record}=await import('./video.js?v=242')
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
    const previous=loadSavedSong()
    if(previous)pushRecoverySnapshot('Before Remix',previous)
    sharedSession=false
    try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
    $('sharedBanner').hidden=true
    setPerformanceView(false)
    persist(s,sharedSession)
    msg('Remix ready! Your previous song is saved in My Songs → Recovery.')
  }
  $('dismissShared').onclick=()=>{
    sharedSession=false
    try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
    $('sharedBanner').hidden=true
    setPerformanceView(false)
    clearAudition();undoStack=[];redoStack=[];hold=false;part=target=0;folderVoice=solo=-1;muted.clear();$('fade').checked=false
    s=loadSavedSong()||buildFromStarter(starters[0])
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
