import {apply,clip,group,shift,spans,valid} from './roll.js?v=230'
import {score,events,chordForBar,noteRole,notes,rows,inScale,seq,nearest,cast,roles as names} from './music.js?v=230'
import {colors} from './stage.js?v=230'
export function mountEditor(state,{$,grid,clamp,current,levels,all,voices,edit,updateEditor,indicators,begin,msg,titleFor,letter,previewPitch,toggleSleep,travel}){
const pen=grid.getContext('2d'),popup=$('rollMenu')
const barActBtns=Array.from(document.querySelectorAll('.barAct'))
let drag=null, selection=null, clipboard=null, at=0, hover=null, hoverPitch=-1
let cursor=[0,69]
let topNote=79, rowCount=25, lastAuditionNote=-1
const rangeFor=[55,55,48,36,63,42]
const paintRange=()=>all()||state.target===0?rows:seq([25,31,31,25,28,31][state.target]).map(i=>rangeFor[state.target]+i)
// Piano roll drawing with monochrome piano-key left gutter, hovered key highlight,
// clearer octave dividers, and note names inside MIDI bars when zoomed in!
const GUTTER=40, STEP_W=(960-GUTTER)/32
const isBlack=n=>[1,3,6,8,10].includes(n%12)

$('expandRoll').onclick=()=>{
  grid.style.height=''
  const on=document.querySelector('.dc-panel').classList.toggle('rollExpanded')
  $('expandRoll').setAttribute('aria-pressed',String(on))
  $('expandRoll').textContent=on?'⤡ Compact':'⤢ Expand'
  draw()
}
grid.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault()
  if(state.performanceView)return
  grid.style.height=clamp(grid.clientHeight+(e.deltaY<0?40:-40),180,720)+'px'
  draw()
},{passive:false})

function updateInspector(p){
  if(!p||state.performanceView){$('noteInspector').textContent='';return}
  const bar=p.i>>3, ch=chordForBar(state.s,current(),bar)
  const leadLine=current().lead
  let leadN=leadLine[p.i]
  if(leadN===-1){let k=p.i;while(k>=0&&leadLine[k]===-1)k--;leadN=leadLine[k]||0}
  const info=noteRole(state.s,ch,p.n,state.target===0?0:leadN)
  const pname=notes[p.n%12]+(Math.floor(p.n/12)-1)
  const parts=[pname,info.role+(info.borrowed?' (COLOR)':info.inChord?' (CHORD)':info.inScale?' (SCALE)':' (OUT)')]
  if(info.interval)parts.push(info.interval+' VS LEAD')
  $('noteInspector').textContent=parts.join(' · ')
}

const others=$('otherVoices')
others.onchange=draw
new ResizeObserver(()=>draw()).observe(grid)
function draw(){
  const width=grid.clientWidth,height=grid.clientHeight
  if(!width||!height)return
  const ratio=window.devicePixelRatio||1
  const w=Math.round(width*ratio),h=Math.round(height*ratio)
  if(grid.width!==w||grid.height!==h){grid.width=w;grid.height=h}
  pen.setTransform(w/960,0,0,h/(state.performanceView?350:height),0,0)
  others.disabled=all()
  const focus=all()?'full':others.value
  const rect=(x,y,w,h,c)=>{pen.fillStyle=c;pen.fillRect(x,y,w,h)}
  if(state.performanceView){
    const mix=levels()
    rect(0,0,960,350,'#050505')
    for(let j=0;j<32;j++)rect(j*30,0,1,350,j%8===0?'#888':'#222')
    for(let j=0;j<6;j++)rect(0,58*j,960,1,'#2a2a2a')
    if(state.beat>=0)rect(state.beat*30,0,30,350,'#ffffff1f')
    for(const e of events(state.s,current())){
      if(e.v===6||!state.s.enabled[e.v])continue
      const y=e.v*58+27+Math.max(-20,Math.min(20,([67,70,60,48,76,55][e.v]-e.n)*1.6))
      const lit=state.beat>=e.i&&state.beat<e.j
      rect(e.i*30+1,y,(e.j-e.i)*30-3,9,colors[e.v]+(mix[e.v]?'ff':'55'))
      if(lit&&mix[e.v])rect(e.i*30+1,y,(e.j-e.i)*30-3,2,'white')
    }
    return
  }
  const mix=levels()
  const lines=events(state.s,current()).filter(e=>e.v<6&&state.s.enabled[e.v]&&(focus!=='solo'||e.v===state.target))
  if(!drag){
    const pr=paintRange()
    topNote=Math.max(pr.at(-1),...lines.map(e=>e.n))
    rowCount=topNote-Math.min(pr[0],...lines.map(e=>e.n))+1
  }
  const step=height/rowCount
  rect(0,0,960,height,'#050505')
  for(let r=0;r<rowCount;r++){
    const n=topNote-r, y=r*step, blk=isBlack(n)
    const inKey=inScale(state.s,n), isRoot=n%12===state.s.key, isOctave=n%12===0
    const rowCol=$('shade').checked&&inKey
      ?(colors[state.target]||'#ffffff')+(isRoot?'44':'1c')
      :(blk?'#080808':'#0f0f0f')
    rect(GUTTER,y,960-GUTTER,step-.6,rowCol)
    // Clearer octave boundary line under every C
    if(isOctave)rect(GUTTER,y+step-1,960-GUTTER,1,'#5a5a5a')
    // Monochrome piano-key left gutter + hovered key highlight
    const keyBg=n===hoverPitch?'#ffffff':isRoot?(colors[state.target]||'#ffffff'):blk?'#161616':'#d8d8d8'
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
    rect(x,0,1,height,i%8===0?'#888':i%2?'#1d1d1d':'#333')
    if(i===state.beat)rect(x,0,STEP_W,height,'#ffffff28')
  }
  // Draw notes with unison striping + pitch labels when tall enough
  for(const e of lines){
    const matching=lines.filter(o=>o.n===e.n&&o.i<e.j&&o.j>e.i)
    for(let i=e.i;i<e.j;i++){
      const stack=matching.filter(o=>o.i<=i&&i<o.j)
      const h=(step-1)/stack.length
      const y=(topNote-e.n)*step+stack.indexOf(e)*h
      const x=GUTTER+i*STEP_W
      const alpha=!mix[e.v]?'40':focus==='dim'&&e.v!==state.target?'62':'ff'
      rect(x+Number(i===e.i),y,STEP_W-Number(i===e.i)-Number(i===e.j-1),h,colors[e.v]+alpha)
      if(state.beat===i&&mix[e.v])rect(x+1,y,STEP_W-2,1.5,'white')
    }
    if(matching.length===1&&step>=12&&(all()||e.v===state.target)){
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

function resetSelection(){selection=drag=hover=null;hoverPitch=-1;popup.hidePopover?.()}
function pin(){if(!state.hold&&state.s.order){state.hold=true;updateEditor();beginIfPlaying();indicators()}}
function beginIfPlaying(){if(state.playing)begin()}

function commit(remove,insert){
  const before=score(state.s,current())
  const after=apply(before,remove,insert)
  const touched=new Set([...(remove?.voices||[]),...(insert?.voices||[])])
  edit(()=>{
    state.hold=!!state.s.order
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
    selection=clip(score(state.s,current()),voices(),at,at+8)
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
  const hits=events(state.s,current()).filter(e=>e.v<6&&state.s.enabled[e.v]&&e.n===p.n&&e.i<=p.i&&e.j>p.i)
  const note=all()?hits[Math.floor(p.frac*hits.length)]:hits.find(e=>e.v===state.target)
  return note?{i:note.i,j:note.j,n:note.n,v:note.v}:null
}
function pickBox(a,b){
  const lines=score(state.s,current())
  const low=Math.min(a.n,b.n),high=Math.max(a.n,b.n)
  return group(voices().filter(v=>state.s.enabled[v]).flatMap(v=>spans(lines[v],v))
    .filter(e=>e.n>=low&&e.n<=high&&e.i<=Math.max(a.i,b.i)&&e.j>Math.min(a.i,b.i)))
}
function highlight(rect,step){
  const sel=drag?.preview||selection
  for(const [k,b] of barActBtns.entries())b.setAttribute('aria-pressed',!!sel?.range&&k*8>=sel.i&&k*8<sel.j)
  if(sel?.range)rect(GUTTER+STEP_W*sel.i,0,STEP_W*(sel.j-sel.i),grid.clientHeight,'#ffffff24')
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
  if(drag||state.performanceView||![0,2].includes(e.button))return
  const a=point(e)
  if(a.gx<GUTTER){
    previewPitch(all()?0:state.target,a.n)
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
      if(!state.s.enabled[state.target]){msg('Wake '+cast[state.target]+' to draw.');return}
      if(!paintRange().includes(a.n)){msg('Outside '+names[state.target]+'’s vocal range.');return}
      mode='draw';selection=null
      const n=state.s.snap?nearest(paintRange().filter(x=>inScale(state.s,x)),a.n):a.n
      previewPitch(state.target,n);lastAuditionNote=n
    }
  }
  grid.setPointerCapture(e.pointerId)
  drag={mode,a,b:a,right,member,note,x:e.clientX,y:e.clientY,id:e.pointerId}
  updateInspector(a)
  draw()
}

grid.onpointermove=e=>{
  if(state.performanceView)return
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
    if(state.s.snap&&selection.notes.length===1&&!selection.range){
      const n=selection.notes[0].n
      dy=nearest(seq(55).map(i=>36+i).filter(x=>inScale(state.s,x)),n+dy)-n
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
    const n=state.s.snap?nearest(paintRange().filter(x=>inScale(state.s,x)),a.n):a.n
    const start=Math.min(a.i,p.i), end=clamp(Math.max(a.i+1,p.i+1),start+1,32)
    drag.preview=group([{v:state.target,i:start,j:end,n}])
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
    const n=state.s.snap?nearest(paintRange().filter(x=>inScale(state.s,x)),a.n):a.n
    commit(null,group([{v:state.target,i:a.i,j:a.i+1,n}]))
  }
  draw()
}
grid.onpointercancel=()=>{drag=hover=null;hoverPitch=-1;draw()}
grid.onpointerleave=()=>{hover=null;hoverPitch=-1;updateInspector(null);draw()}
grid.ondblclick=e=>{
  if(state.performanceView)return
  const note=hit(point(e))
  if(note)commit(group([note]),null)
}

// Global keyboard shortcuts (with clean dialog/input focus protection)
const qwertyMap={z:60,s:61,x:62,d:63,c:64,v:65,g:66,b:67,h:68,n:69,j:70,m:71,q:72,'2':73,w:74,'3':75,e:76,r:77,'5':78,t:79,'6':80,y:81,'7':82,u:83}
document.addEventListener('keydown',e=>{
  if(e.target!==document.body&&!e.target.closest?.('.dc-app'))return
  if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return
  if(document.querySelector('dialog[open]'))return
  if(e.key===' '&&document.activeElement!==grid&&document.activeElement?.tagName!=='BUTTON'){
    e.preventDefault();$('play').click();return
  }
  if(e.repeat)return
  if(state.performanceView&&/^[1-6]$/.test(e.key)){
    toggleSleep(Number(e.key)-1);return
  }
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&qwertyMap[e.key.toLowerCase()]!==undefined){
    const base=qwertyMap[e.key.toLowerCase()]
    const v=all()?0:state.target
    const pr=paintRange()
    let n=base
    while(n<pr[0])n+=12
    while(n>pr.at(-1))n-=12
    previewPitch(v,n)
  }
})

grid.onkeydown=e=>{
  if(state.performanceView)return
  const mod=e.ctrlKey||e.metaKey
  const [i,n]=cursor
  const cmd={c:'copyNotes',v:'pasteNotes',x:'cutNotes',d:'doubleNotes'}[e.key.toLowerCase()]
  if(e.key==='Escape'){resetSelection();grid.focus({preventScroll:true});draw()}
  else if(mod&&cmd)command(cmd)
  else if(mod&&e.key.toLowerCase()==='z')travel(e.shiftKey?state.redoStack:state.undoStack,e.shiftKey?state.undoStack:state.redoStack)
  else if(mod&&e.key.toLowerCase()==='a'){selection=clip(score(state.s,current()),voices(),0,32);draw()}
  else if(e.key==='Delete'||e.key==='Backspace'){
    if(!selection){
      const h=hit({gx:GUTTER+1,i,n,frac:0})
      if(h)selection=group([h])
    }
    if(selection)command('eraseNotes')
  }else if(e.key===' '&&!all()&&state.s.enabled[state.target]){
    const h=hit({gx:GUTTER+1,i,n,frac:0})
    if(h)selection=group([h])
    else{previewPitch(state.target,n);commit(null,group([{v:state.target,i,j:i+1,n}]))}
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


return {draw,resetSelection,GUTTER,STEP_W,busy:()=>!!(drag||selection),
  setCursor:n=>{cursor=[0,n];at=0}}
}
