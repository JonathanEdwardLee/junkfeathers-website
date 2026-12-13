import {
  score,reroll,roles as names,cast,personalities,spaces,voicings,qualities,patterns,diction,
  voiceChoices,notes,scales,styles,vowels,seq,nearest,inScale,chord,chordForBar,
  noteRole,transposeSong,rows,generate,surprise,starters,guess,timings,events
} from './music.js?v=220'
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
  if(!rawSong.parts)throw Error('Missing sections')
  if(!rawSong.enabled)a.enabled=seq(6).map(i=>i<a.count)
  a.count=6
  if(!['Warm pad','Soft sine','Pluck'].includes(a.timbre))throw Error('Invalid timbre')
  if(!spaces.includes(a.space))a.space='Alley'
  if(!voicings.includes(a.voicing))a.voicing='Close'
  if(!arr(a.voices,6,x=>voiceChoices.includes(x)))throw Error('Invalid voices')
  if(!arr(a.personalities,6,x=>personalities.includes(x)))a.personalities=Array(6).fill('Classic')
  if(!rawSong.locked||!arr(a.locked,6,x=>typeof x==='boolean'))a.locked=[Boolean(a.lockLead),false,false,false,false,false]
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


export {STORE_KEY,options,defaultPan,flags,buildFromStarter,decode,loadSavedSong,getLibrary,setLibrary,getSnapshots,pushRecoverySnapshot,persist}

// v2 wire schema. Keep field order and the v2 defaults stable across releases.
const fields='title timbre space voicing voices personalities locked order bed pattern enabled pan level key scale bpm groove style vowel chaos lockChords backing snap'.split(' ')
const lists={voices:voiceChoices,personalities,enabled:[false,true],locked:[false,true]}
const symbols='._ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz012'
const pack=line=>line.map(n=>symbols[n<=0?n+1:n-34]).join('')
function unpack(str){
  if(typeof str!=='string'||str.length!==32)throw Error('Invalid phrase')
  return Array.from(str,c=>{
    const i=symbols.indexOf(c)
    if(i<0)throw Error('Invalid note')
    return i<2?i-1:i+34
  })
}
export function encodeShare(song){
  const base=defaults(), delta={}
  fields.forEach((k,i)=>{
    if(JSON.stringify(song[k])!==JSON.stringify(base[k]))delta[i]=lists[k]?song[k].map(v=>symbols[lists[k].indexOf(v)]).join(''):song[k]
  })
  const parts=song.parts.map(p=>[
    pack(p.lead),p.chords.join(''),p.chordQ.map(q=>qualities.indexOf(q)).join(''),
    ...p.manual.flatMap((line,v)=>line?[v+pack(line)]:[])
  ])
  const bytes=new TextEncoder().encode(JSON.stringify([delta,...parts]))
  return '2.'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decodeShare(hash){
  if(hash.length>16000)throw Error('Oversize link')
  const compact=hash.startsWith('2.')
  const bin=atob((compact?hash.slice(2):hash).replaceAll('-','+').replaceAll('_','/'))
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bin,c=>c.charCodeAt(0))))
  if(!compact)return decode(raw)
  const [delta,...parts]=raw
  const song=defaults()
  fields.forEach((k,i)=>{if(Object.hasOwn(delta,i))song[k]=lists[k]?Array.from(delta[i],v=>lists[k][symbols.indexOf(v)]):delta[i]})
  song.parts=parts.map(([lead,chords,q,...lines])=>{
    if(!/^[0-6]{4}$/.test(chords)||!/^[0-4]{4}$/.test(q))throw Error('Invalid chord data')
    const manual=Array(6).fill(null)
    for(const line of lines){
      if(!/^[0-5]/.test(line)||manual[line[0]])throw Error('Invalid singer')
      manual[line[0]]=unpack(line.slice(1))
    }
    return {lead:unpack(lead),chords:Array.from(chords,Number),chordQ:Array.from(q,i=>qualities[i]),manual}
  })
  return decode(song)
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

function persist(s,sharedSession){
  // NEVER overwrite localStorage during a temporary shared-link listening session!
  if(sharedSession)return
  try{localStorage.setItem(STORE_KEY,JSON.stringify(s))}
  catch{}
}
