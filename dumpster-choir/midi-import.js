import {notes,roles,cast,inScale} from './music.js?v=230'

// Standard MIDI files, metric time. Split type 0 and multi-channel tracks by channel.
export function parseMidi(buffer){
  const data=new Uint8Array(buffer)
  let i=0,end=data.length,bpm=null,key=null
  const tracks=[]
  function check(ok){if(!ok)throw Error('Invalid or incomplete MIDI file.')}
  function byte(){check(i<end);return data[i++]}
  const word=()=>byte()*256+byte(), long=()=>word()*65536+word()
  function vlq(){
    let n=0
    for(let j=0;j<4;j++){
      const b=byte()
      n=n*128+(b&127)
      if(b<128)return n
    }
    check(false)
  }
  check(data.length<=2097152&&long()===0x4d546864)
  const size=long(),format=word(),count=word(),division=word()
  check(size>=6&&count>0&&count<=256)
  if(format>1||!division||division>=32768)throw Error('Use a type 0 or 1 MIDI file with beat timing.')
  i=8+size
  for(let k=0;k<count;k++){
    end=data.length
    check(long()===0x4d54726b)
    const len=long()
    end=i+len
    check(end<=data.length)
    let time=0,status=0,title='Track '+(k+1)
    const channels=new Map(),held=new Map()
    while(i<end){
      time+=vlq()
      check(time/division<1000000)
      if(data[i]>=128)status=byte()
      check(status>=128)
      if(status===255||status===240||status===247){
        const type=status===255?byte():-1,n=vlq()
        check(i+n<=end)
        if(type===3)title=new TextDecoder().decode(data.subarray(i,i+Math.min(n,48))).trim()||title
        if(type===81&&n===3&&!bpm){
          const us=data[i]*65536+data[i+1]*256+data[i+2]
          if(us)bpm=Math.round(60000000/us)
        }
        if(type===89&&n===2&&!key){
          const fifths=(data[i]<<24)>>24,minor=data[i+1]
          if(Math.abs(fifths)<=7&&minor<=1)key={key:((fifths*7+minor*9)%12+12)%12,scale:minor?'Minor':'Major'}
        }
        i+=n;status=0
        if(type===47){i=end;break}
        continue
      }
      check(status<240)
      const op=status>>4,ch=status&15,pitch=byte(),velocity=(op===12||op===13)?0:byte()
      check(pitch<128&&velocity<128)
      if(ch===9||!(op===8||op===9))continue
      const id=ch*128+pitch,tick=time*2/division
      if(held.has(id)){held.get(id).end=tick;held.delete(id)}
      if(op===9&&velocity){
        const note={pitch,start:tick,end:tick+1}
        if(!channels.has(ch))channels.set(ch,[])
        channels.get(ch).push(note);held.set(id,note)
      }
    }
    for(const [ch,events] of channels)tracks.push({name:title+' · Ch '+(ch+1),events})
  }
  if(!tracks.length)throw Error('No pitched notes found. Drum channel 10 is skipped.')
  return {tracks,bpm,key}
}

export function phrase(events,voice,offset=0){
  const line=Array(32).fill(0),lo=voice?36:55,hi=voice?90:79
  let folded=0,overlap=0
  for(const e of events){
    let n=e.pitch
    const a=Math.round(e.start)-offset,b=Math.max(a+1,Math.round(e.end)-offset)
    if(a>=32||b<=0)continue
    if(n<lo||n>hi)folded++
    while(n<lo)n+=12
    while(n>hi)n-=12
    for(let j=Math.max(0,a);j<Math.min(32,b);j++){
      if(line[j])overlap++
      line[j]=Math.max(n,line[j])
    }
  }
  const attacks=new Set(events.filter(e=>e.start>=offset&&e.start<offset+32).map(e=>Math.round(e.start)-offset+':'+e.pitch))
  for(let j=31;j>0;j--)if(line[j]&&line[j]===line[j-1]&&!attacks.has(j+':'+line[j]))line[j]=-1
  return {line,folded,overlap}
}

function detect(lines){
  const tones=lines.flatMap(x=>x.line).filter(n=>n>0)
  if(tones.length<3)return null
  let best=null
  for(const scale of ['Major','Minor'])for(let key=0;key<12;key++){
    const score=tones.reduce((a,n)=>a+(inScale({key,scale},n)?2:-3)+(n%12===key?1:0),0)+(tones.at(-1)%12===key?2:0)
    if(!best||score>best.score)best={score,key,scale}
  }
  return best
}

export function mountImport({$,grid,getSong,getPart,applyImport}){
  const box=$('importBox'),input=$('midiFile'),picker=$('trackMap')
  $('importMidi').onclick=()=>input.click()
  input.onchange=()=>{open(input.files[0]);input.value=''}
  grid.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}
  grid.ondrop=e=>{e.preventDefault();return open(e.dataTransfer.files[0])}
  $('cancelMidi').onclick=()=>box.close()
  async function open(file){
    if(!file)return
    $('fileBox').close()
    box.showModal()
    $('importSettings').hidden=true
    $('importInfo').textContent='Reading MIDI…'
    try{
      if(file.size>2097152)throw Error('Choose a MIDI file under 2 MB.')
      const {tracks,bpm,key}=parseMidi(await file.arrayBuffer())
      if(!box.open)return
      const song=getSong(),part=getPart()
      $('importSettings').hidden=false
      $('importTarget').textContent='Replace mapped lines in '+('ABC'[part])+' only'
      $('importBar').value=1
      $('useBpm').checked=$('useKey').checked=false
      $('useBpm').disabled=!(bpm>=40&&bpm<=240)
      $('tempoInfo').textContent=bpm?'Use '+bpm+' BPM'+($('useBpm').disabled?' (outside 40–240)':''):'No tempo found'
      picker.replaceChildren()
      const menus=roles.map((role,v)=>{
        const label=document.createElement('label'),select=document.createElement('select')
        label.append(cast[v]+' · '+role,select);picker.append(label)
        select.add(new Option(song.locked[v]?'Locked':'Unchanged',''))
        select.disabled=song.locked[v]
        tracks.forEach((t,i)=>select.add(new Option(t.name,String(i))))
        if(!v&&!song.locked[v])select.value='0'
        return select
      })
      function preview(){
        const bar=Number($('importBar').value)
        const lines=menus.flatMap((m,v)=>m.value===''?[]:[{v,...phrase(tracks[m.value].events,v,(bar-1)*8)}])
        const guess=key||detect(lines)
        $('keyInfo').textContent=guess?'Use '+notes[guess.key]+' '+guess.scale+(key?' (file)':' (estimate)'):'Key uncertain'
        $('useKey').disabled=!guess
        const empty=lines.some(x=>!x.line.some(n=>n>0))
        const invalid=!Number.isInteger(bar)||bar<1||bar>250000
        $('applyMidi').disabled=invalid||!lines.length||empty
        $('importInfo').textContent=invalid?'Choose a starting bar.':!lines.length?'Choose a track.':empty?'A selected track is silent here. Try another starting bar.':
          'Bars '+bar+'–'+(bar+3)+' · '+lines.length+' line(s) · '+lines.reduce((a,l)=>a+l.folded,0)+' octave shifts'+(lines.some(l=>l.overlap)?' · Overlaps use the highest note':'')
        return {lines,guess}
      }
      picker.onchange=$('importBar').oninput=preview
      preview()
      $('applyMidi').onclick=()=>{
        const {lines,guess}=preview()
        if($('applyMidi').disabled)return
        if(song!==getSong()||lines.some(l=>song.locked[l.v]))return
        applyImport(part,lines,$('useBpm').checked?bpm:null,$('useKey').checked?guess:null)
        box.close()
      }
    }catch(err){$('importInfo').textContent=err.message}
  }
}
