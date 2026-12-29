export const roles=['Lead','Alto','Tenor','Bass','Soprano','Baritone']
export const cast=['Bruth','Zath','Clim','Grom','Spooter','Sack']
export const personalities=['Classic','Opera','Robot','Ghost','Chip','Crooner','Monster','Human-ish']
export const spaces=['Alley','Cathedral','Tape Room','Dry']
export const voicings=['Close','Open','Wide']
export const qualities=['','7','sus2','sus4','add9']
export const patterns={
 'Vowel':[],
 'Doo ba doo wah':['Doo','Ba','Doo','Wah'],
 'La la oh':['La','La','Oh'],
 'Mm ah ee':['Mm','Ah','Ee'],
 'Shoo bop':['Shoo','Bop'],
 'Zip zap zoo':['Zip','Zap','Zoo','Zap'],
 'Bom ba dum':['Bom','Ba','Dum','Ba','Bom','Dum'],
 'Wee ya oh':['Wee','Ya','Oh','Ya'],
 'Scat crew':['Doo','Bee','Dah','Bop','Shoo','Wah'],
 'Night shift':['Mm','Oo','Ah','Oh','Oo','Mm']
}
export const voiceChoices=['Follow choir',...Object.keys(patterns).filter(p=>p!=='Vowel'),'Bom bom','Ah','Oo','Ee','Oh','Mm']
export const notes='C C# D D# E F F# G G# A A# B'.split(' ')
export const scales={
 Minor:[0,2,3,5,7,8,10],Major:[0,2,4,5,7,9,11],
 Dorian:[0,2,3,5,7,9,10],Mixolydian:[0,2,4,5,7,9,10],
 Harmonic:[0,2,3,5,7,8,11],Phrygian:[0,1,3,5,7,8,10]
}
export const styles=['Campfire','Grunge','Cathedral','Doo-wop','Haunted','Echo','Pulse','Answer back','Conversation','Staircase','Stomp']
export const vowels={'Ah':[800,1200,2600],'Oo':[340,780,2300],'Ee':[300,2200,3000],'Oh':[500,920,2500],'Mm':[270,1100,2100]}
export const seq=n=>Array.from({length:n},(_,i)=>i)
export const pick=a=>a[Math.floor(Math.random()*a.length)]
export const nearest=(a,n)=>a.reduce((x,y)=>Math.abs(y-n)<Math.abs(x-n)?y:x)
export const pitch=(s,d)=>60+s.key%12+scales[s.scale][(d+70)%7]+12*Math.floor(d/7)
export const inScale=(s,n)=>scales[s.scale].includes((n-s.key+120)%12)

const romanUpper=['I','II','III','IV','V','VI','VII']
const romanLower=['i','ii','iii','iv','v','vi','vii']

// Calculate chord qualities using true musical intervals (e.g. sus2=+2, sus4=+5, add9=+2)
// and report whether any chord tone borrows outside the current scale.
export function chord(s,d,q=''){
 const triad=[0,2,4].map(i=>pitch(s,d+i))
 const [r,t,f]=triad
 const minor=t-r===3, dim=f-r===6, aug=f-r===8
 const baseType=dim?'°':aug?'+':minor?'m':''
 let pcs=triad.map(n=>n%12)
 let suffix=baseType
 if(q==='7'){
   const sev=pitch(s,d+6)
   const maj7=sev-r===11
   pcs=[...pcs,sev%12]
   suffix=dim?'ø7':aug?'+7':minor?(maj7?'mM7':'m7'):(maj7?'maj7':'7')
 }else if(q==='sus2'){
   // True major 2nd (+2 semitones) and perfect 5th (or diminished 5th if dim triad)
   pcs=[r%12,(r+2)%12,f%12]
   suffix=(dim?'°':'')+'sus2'
 }else if(q==='sus4'){
   // True perfect 4th (+5 semitones)
   pcs=[r%12,(r+5)%12,f%12]
   suffix=(dim?'°':'')+'sus4'
 }else if(q==='add9'){
   // True major 9th (+2 semitones) added to the triad
   pcs=[...pcs,(r+2)%12]
   suffix=baseType+'add9'
 }
 const unique=[...new Set(pcs)]
 const outside=unique.filter(pc=>!inScale(s,60+pc))
 const deg=((d%7)+7)%7
 const roman=(minor||dim?romanLower[deg]:romanUpper[deg])+(dim?'°':aug?'+':'')+(q==='7'?'7':q)
 return {name:notes[r%12]+suffix,roman,root:r%12,pc:unique,borrowed:outside.length>0,outside}
}

export function chordForBar(s,part,bar){
 return chord(s,part.chords[bar],part.chordQ?.[bar]||'')
}

const intervalNames=['UNI','m2','M2','m3','M3','P4','TT','P5','m6','M6','m7','M7','8ve']
export function noteRole(s,ch,n,leadNote=0){
 const pc=n%12, idx=ch.pc.indexOf(pc)
 const semi=(pc-ch.root+12)%12
 let role='!'
 if(idx===0)role='R'
 else if(semi===3&&idx>=0)role='b3'
 else if(semi===4&&idx>=0)role='3'
 else if(semi===7&&idx>=0)role='5'
 else if(semi===6&&idx>=0)role='b5'
 else if(semi===8&&idx>=0)role='#5'
 else if(semi===10&&idx>=0)role='b7'
 else if(semi===11&&idx>=0)role='7'
 else if(semi===2&&idx>=0)role=ch.name.includes('sus2')?'2':'9'
 else if(semi===5&&idx>=0)role='4'
 else if(inScale(s,n))role='S'
 let interval=''
 if(leadNote>0){
   const diff=n-leadNote
   const abs=Math.abs(diff)
   const oct=Math.floor(abs/12), rem=abs%12
   const label=abs===0?'UNI':abs===12?'8ve':(intervalNames[rem]+(oct?`+${oct}o`:''))
   interval=diff===0?'UNI':(diff>0?'+':'-')+label
 }
 return {role,interval,inChord:idx>=0,inScale:inScale(s,n),borrowed:idx>=0&&!inScale(s,n)}
}

export function transposeSong(s,semitones){
 if(!semitones)return
 const shiftPitch=(n,lo,hi)=>{
   if(n<=0)return n
   let m=n+semitones
   while(m>hi)m-=12
   while(m<lo)m+=12
   return m
 }
 for(const p of s.parts){
   p.lead=p.lead.map(n=>shiftPitch(n,55,79))
   for(let v=1;v<6;v++){
     if(p.manual?.[v])p.manual[v]=p.manual[v].map(n=>shiftPitch(n,36,90))
   }
 }
}

export const rows=seq(25).map(i=>55+i)
export function generate(s,part,what){
 const {lead}=part
 const leadLocked=Boolean(s.lockLead||s.locked?.[0])
 if(!s.lockChords && ['roll','changes'].includes(what)){
   part.chords=pick([[0,5,2,6],[0,3,4,0],[0,6,5,4],[0,2,3,4],[0,4,5,3],[0,5,3,4]]).slice()
   part.chordQ=part.chords.map(()=>Math.random()<(s.chaos+15)/240?pick(['7','sus2','sus4','add9']):'')
   if(Math.random()<s.chaos/150) part.chords[pick([1,2])]=pick(seq(7))
 }
 if(leadLocked || what==='changes')return
 const pool=rows.filter(n=>inScale(s,n))
 let last=nearest(pool,66+pick([-2,0,3]))
 const motif=seq(8).map(()=>pick([-2,-1,0,1,2]))
 const rhythm=pick([[0,1,3,5,7],[0,3,6],[0,2,3,4,6],[0,1,2,4,7],[0,3,4,6],[0,2,4,5,6]])
 for(let i=0;i<32;i++){
   const bar=i>>3, beat=i%8, pc=chordForBar(s,part,bar).pc
   if(what==='mutate' && (!lead[i] || Math.random()>.3))continue
   if(what!=='mutate' && (!rhythm.includes(beat)||i>29)){
     lead[i]=i===31||!lead[i-1]?0:-1
     continue
   }
   let goal=last+motif[beat]*(s.style==='Cathedral'?1:2)+(bar===1?1:bar===3?-1:0)
   if(Math.random()<s.chaos/180)goal+=pick([-6,6])
   const candidates=beat%4===0||i===29?pool.filter(n=>pc.includes(n%12)):pool
   last=nearest(candidates.length?candidates:pool,Math.max(58,Math.min(76,goal)))
   lead[i]=last
 }
}

const sets=[
 ['Conversation','Scat crew','Major',2,112,[0,5,3,4],'Alley'],
 ['Answer back','Scat crew','Major',2,116,[0,5,3,4],'Alley'],
 ['Staircase','Night shift','Harmonic',0,84,[0,5,3,4],'Cathedral'],
 ['Stomp','Bom ba dum','Dorian',0,124,[0,6,3,0],'Alley'],
 ['Doo-wop','Wee ya oh','Major',2,104,[0,5,3,4],'Tape Room'],
 ['Echo','Zip zap zoo','Mixolydian',1,128,[0,6,3,0],'Alley'],
 ['Grunge','Wee ya oh','Minor',0,96,[0,5,2,6],'Tape Room'],
 ['Cathedral','Night shift','Major',0,76,[0,3,5,4],'Cathedral'],
 ['Pulse','Zip zap zoo','Minor',1,132,[0,2,5,4],'Alley'],
 ['Haunted','Night shift','Phrygian',0,88,[0,1,5,1],'Cathedral'],
 ['Campfire','Doo ba doo wah','Major',1,108,[0,4,5,3],'Alley']
]

export function surprise(s){
 const leadLocked=Boolean(s.lockLead||s.locked?.[0])
 const [style,pattern,scale,groove,tempo,changes,space]=pick(sets.filter(x=>x[0]!==s.style))
 if(!leadLocked&&!s.lockChords){s.key=pick([0,2,4,5,7,9,10]);s.scale=scale}
 Object.assign(s,{style,pattern,groove,space,bpm:tempo+pick([-4,0,4]),order:pick(['ABC','ABAC','ABABC']),
   enabled:Array(6).fill(true),level:[90,68,66,80,56,64],backing:true,bed:42})
 const rhythms=style==='Answer back'||style==='Conversation'?[[0,1,2,3],[0,2,3]]:style==='Staircase'||style==='Cathedral'?[[0,4],[0,3,6]]:[[0,2,3,5,6],[0,1,3,4,6],[0,3,4,7]]
 const hook=pick([[0,2,4,2,1],[4,3,2,0,2],[0,-1,0,2,4],[2,4,3,2,0]])
 const pool=rows.filter(n=>inScale(s,n))
 const root=pool.indexOf(nearest(pool.filter(n=>n%12===s.key),65))
 const progressions=[changes,[changes[2],changes[3],0,4],[0,changes[1],4,0]]
 s.parts.forEach((p,k)=>{
   if(!s.lockChords){
     p.chords=progressions[k].slice()
     p.chordQ=p.chords.map((_,b)=>b===3&&style==='Doo-wop'?'7':b===2&&style==='Cathedral'?'add9':'')
   }
   if(leadLocked)return
   p.lead.fill(0)
   for(let bar=0;bar<4;bar++){
     const pc=chordForBar(s,p,bar).pc
     const rhythm=k===2&&bar===3?[0]:rhythms[k===1?1:0]
     rhythm.forEach((step,j)=>{
       const pos=bar*8+step
       const degree=root+hook[j]+(k===1?2:0)+[0,1,0,-1][bar]
       const goal=pool[Math.max(0,Math.min(pool.length-1,degree))]
       const tones=pool.filter(n=>pc.includes(n%12))
       p.lead[pos]=k===2&&bar===3?nearest(tones.filter(n=>n%12===pc[0]),65):step%4?goal:nearest(tones.length?tones:pool,goal)
       const end=rhythm[j+1]??(style==='Answer back'||style==='Conversation'?4:7)
       for(let i=step+1;i<end;i++)p.lead[bar*8+i]=-1
     })
   }
 })
}

export const starters=[
 {
   title:'3AM DOO-WOP',
   key:0,scale:'Major',bpm:104,groove:2,style:'Doo-wop',pattern:'Wee ya oh',space:'Tape Room',voicing:'Close',
   order:'AB',backing:true,bed:40,enabled:[true,true,true,true,true,true],
   voices:['Doo ba doo wah','Follow choir','Follow choir','Bom bom','Follow choir','Bom ba dum'],
   personalities:['Crooner','Classic','Classic','Monster','Opera','Classic'],
   level:[92,68,66,82,58,66],
   parts:[
     {chords:[0,5,3,4],chordQ:['','7','','7'],lead:[67,-1,72,-1,71,69,67,-1,69,-1,72,-1,69,-1,64,0,65,-1,69,-1,72,71,69,-1,67,-1,71,-1,74,-1,-1,0]},
     {chords:[3,4,0,5],chordQ:['','7','','7'],lead:[72,-1,74,72,69,-1,65,0,71,-1,74,-1,71,67,64,0,72,-1,76,-1,74,72,67,-1,69,-1,72,-1,69,-1,0,0]},
     {chords:[0,3,4,0],chordQ:['','','7','add9'],lead:[64,-1,67,-1,72,-1,-1,0,69,-1,72,-1,69,-1,65,0,67,-1,71,-1,74,-1,71,0,72,-1,-1,-1,-1,-1,-1,0]}
   ]
 },
 {
   title:'BUILD A CHOIR',
   key:9,scale:'Minor',bpm:98,groove:1,style:'Campfire',pattern:'Doo ba doo wah',space:'Alley',voicing:'Close',
   order:'',backing:false,bed:40,enabled:[true,false,false,false,false,false],
   voices:['Doo ba doo wah','Follow choir','Follow choir','Bom bom','Follow choir','Follow choir'],
   personalities:['Classic','Classic','Classic','Classic','Classic','Classic'],
   level:[92,70,68,82,60,66],
   parts:[
     {chords:[0,5,2,6],chordQ:['','','',''],lead:[69,-1,72,71,69,-1,64,0,65,-1,69,67,65,-1,64,0,64,-1,67,69,72,-1,71,0,67,-1,71,69,67,-1,-1,0]},
     {chords:[3,4,0,5],chordQ:['','','',''],lead:[72,-1,74,72,69,-1,67,0,71,-1,74,71,69,-1,64,0,69,-1,72,71,69,-1,67,0,64,-1,67,69,72,-1,-1,0]},
     {chords:[0,3,4,0],chordQ:['','','7',''],lead:[69,-1,72,-1,76,-1,74,0,72,-1,71,69,67,-1,64,0,67,-1,71,-1,74,-1,71,0,69,-1,-1,-1,-1,-1,-1,0]}
   ]
 },
 {
   title:'ALLEY GRUNGE',
   key:4,scale:'Phrygian',bpm:94,groove:0,style:'Grunge',pattern:'Night shift',space:'Alley',voicing:'Open',
   order:'ABC',backing:true,bed:45,enabled:[true,true,true,true,true,false],
   voices:['Follow choir','Follow choir','Follow choir','Bom bom','Follow choir','Follow choir'],
   personalities:['Classic','Classic','Robot','Monster','Ghost','Classic'],
   level:[92,70,68,84,56,64],
   parts:[
     {chords:[0,1,6,0],chordQ:['','','','sus4'],lead:[64,-1,-1,67,65,-1,64,0,65,-1,-1,69,67,-1,65,0,62,-1,-1,65,64,-1,62,0,64,-1,-1,-1,-1,-1,0,0]},
     {chords:[1,0,5,1],chordQ:['','sus2','',''],lead:[69,-1,67,65,69,-1,71,0,67,-1,65,64,67,-1,64,0,72,-1,71,69,67,-1,65,0,69,-1,65,-1,64,-1,-1,0]},
     {chords:[0,5,1,0],chordQ:['','','',''],lead:[64,-1,71,-1,69,-1,67,0,67,-1,72,-1,71,-1,69,0,65,-1,69,-1,67,-1,65,0,64,-1,-1,-1,-1,-1,-1,0]}
   ]
 },
 {
   title:'HAUNTED CATHEDRAL',
   key:9,scale:'Harmonic',bpm:78,groove:0,style:'Cathedral',pattern:'Night shift',space:'Cathedral',voicing:'Wide',
   order:'AB',backing:true,bed:48,enabled:[true,true,true,true,true,true],
   voices:['Mm ah ee','Follow choir','Follow choir','Follow choir','Follow choir','Follow choir'],
   personalities:['Ghost','Opera','Classic','Monster','Ghost','Opera'],
   level:[88,70,66,80,62,66],
   parts:[
     {chords:[0,5,3,4],chordQ:['','7','','7'],lead:[69,-1,-1,-1,72,-1,71,-1,69,-1,-1,-1,65,-1,64,-1,65,-1,-1,-1,69,-1,68,-1,68,-1,-1,-1,71,-1,-1,0]},
     {chords:[3,0,1,4],chordQ:['','','','7'],lead:[74,-1,-1,-1,72,-1,69,-1,72,-1,-1,-1,71,-1,69,-1,71,-1,-1,-1,69,-1,68,-1,68,-1,-1,-1,71,-1,-1,0]},
     {chords:[0,3,4,0],chordQ:['','','7',''],lead:[69,-1,-1,-1,72,-1,-1,-1,74,-1,-1,-1,71,-1,-1,-1,68,-1,-1,-1,71,-1,-1,-1,69,-1,-1,-1,-1,-1,-1,0]}
   ]
 },
 {
   title:'TRASH STOMP',
   key:2,scale:'Dorian',bpm:122,groove:1,style:'Stomp',pattern:'Scat crew',space:'Alley',voicing:'Open',
   order:'ABC',backing:true,bed:36,enabled:[true,true,true,true,true,true],
   voices:['Zip zap zoo','Shoo bop','Shoo bop','Bom ba dum','Wee ya oh','Bom ba dum'],
   personalities:['Chip','Classic','Classic','Monster','Chip','Robot'],
   level:[92,68,66,86,58,72],
   parts:[
     {chords:[0,6,3,0],chordQ:['7','','7',''],lead:[62,0,65,67,69,-1,67,0,60,0,64,67,69,-1,65,0,67,0,69,71,72,-1,69,0,67,65,62,-1,-1,0,0,0]},
     {chords:[3,0,6,4],chordQ:['7','','','7'],lead:[69,-1,71,69,67,-1,65,0,69,-1,72,71,69,-1,62,0,67,-1,69,67,64,-1,60,0,69,-1,67,65,62,-1,0,0]},
     {chords:[0,3,6,0],chordQ:['','','',''],lead:[74,-1,72,69,67,-1,65,0,67,-1,69,71,72,-1,69,0,67,-1,64,60,64,-1,67,0,62,-1,-1,-1,-1,-1,0,0]}
   ]
 },
 {
   title:'WARM-UP: 5-NOTE SCALE',
   key:0,scale:'Major',bpm:88,groove:0,style:'Campfire',pattern:'Mm ah ee',space:'Tape Room',voicing:'Close',
   order:'A',backing:true,bed:46,enabled:[true,true,true,false,false,false],
   voices:['Mm ah ee','Follow choir','Follow choir','Bom bom','Follow choir','Follow choir'],
   personalities:['Classic','Classic','Classic','Classic','Classic','Classic'],
   level:[92,66,64,70,56,60],
   parts:[
     {chords:[0,0,4,0],chordQ:['','','',''],lead:[60,-1,62,-1,64,-1,65,-1,67,-1,65,-1,64,-1,62,-1,60,-1,64,-1,67,-1,64,-1,60,-1,-1,-1,-1,-1,0,0]},
     {chords:[0,3,4,0],chordQ:['','','',''],lead:[62,-1,64,-1,65,-1,67,-1,69,-1,67,-1,65,-1,64,-1,62,-1,65,-1,69,-1,65,-1,62,-1,-1,-1,-1,-1,0,0]},
     {chords:[0,5,3,4],chordQ:['','','',''],lead:[64,-1,65,-1,67,-1,69,-1,71,-1,69,-1,67,-1,65,-1,64,-1,67,-1,71,-1,67,-1,64,-1,-1,-1,-1,-1,0,0]}
   ]
 },
 {
   title:'WARM-UP: MAJOR ARPEGGIO',
   key:0,scale:'Major',bpm:90,groove:0,style:'Cathedral',pattern:'Mm ah ee',space:'Tape Room',voicing:'Open',
   order:'A',backing:true,bed:48,enabled:[true,true,true,true,false,false],
   voices:['Mm ah ee','Follow choir','Follow choir','Bom bom','Follow choir','Follow choir'],
   personalities:['Classic','Classic','Classic','Classic','Classic','Classic'],
   level:[92,68,66,76,56,60],
   parts:[
     {chords:[0,0,3,4],chordQ:['','','',''],lead:[60,-1,-1,-1,64,-1,-1,-1,67,-1,-1,-1,72,-1,-1,-1,67,-1,-1,-1,64,-1,-1,-1,60,-1,-1,-1,-1,-1,0,0]},
     {chords:[3,3,4,0],chordQ:['','','',''],lead:[65,-1,-1,-1,69,-1,-1,-1,72,-1,-1,-1,69,-1,-1,-1,67,-1,-1,-1,71,-1,-1,-1,72,-1,-1,-1,-1,-1,0,0]},
     {chords:[0,5,3,4],chordQ:['','','',''],lead:[60,-1,64,-1,67,-1,72,-1,69,-1,64,-1,60,-1,0,0,65,-1,69,-1,72,-1,69,-1,67,-1,71,-1,72,-1,0,0]}
   ]
 },
 {
   title:'WARM-UP: HARMONY THIRDS',
   key:0,scale:'Major',bpm:82,groove:0,style:'Doo-wop',pattern:'Wee ya oh',space:'Tape Room',voicing:'Close',
   order:'A',backing:true,bed:44,enabled:[true,true,true,false,false,false],
   voices:['Mm ah ee','Follow choir','Follow choir','Bom bom','Follow choir','Follow choir'],
   personalities:['Classic','Classic','Classic','Classic','Classic','Classic'],
   level:[90,78,76,70,56,60],
   parts:[
     {chords:[0,5,3,4],chordQ:['','','',''],lead:[64,-1,-1,-1,64,-1,-1,-1,65,-1,-1,-1,64,-1,-1,-1,65,-1,-1,-1,67,-1,-1,-1,67,-1,-1,-1,64,-1,0,0]},
     {chords:[0,3,4,0],chordQ:['','','',''],lead:[67,-1,-1,-1,65,-1,-1,-1,64,-1,-1,-1,62,-1,-1,-1,64,-1,-1,-1,65,-1,-1,-1,64,-1,-1,-1,-1,-1,0,0]},
     {chords:[0,5,3,4],chordQ:['','','',''],lead:[60,-1,-1,-1,62,-1,-1,-1,64,-1,-1,-1,65,-1,-1,-1,67,-1,-1,-1,65,-1,-1,-1,64,-1,-1,-1,60,-1,0,0]}
   ]
 }
]

export function score(s,p){
 const lines=seq(6).map(()=>Array(32).fill(0))
 lines[0]=p.lead.slice()
 const prev=[0,68,62,48,75,55]
 const spread=s.voicing==='Wide'?4:s.voicing==='Open'?2:0
 for(let i=0;i<32;i++){
   const n=p.lead[i], bar=i>>3, {pc}=chordForBar(s,p,bar)
   const held=s.style==='Cathedral'||s.style==='Haunted'
   const doo=s.style==='Doo-wop'
   for(let v=1;v<6;v++){
     const line=lines[v]
     if(s.style==='Conversation'){
       // Musical conversation: Bar 1 Lead+Alto answer, Bar 2 Bass interrupts, Bar 3 Tenor/Soprano echo, Bar 4 full choir chord!
       const step=i%8
       const base=[0,68+spread,61-spread,45,75+spread,53][v]
       const tone=(deg,target=base)=>nearest(seq(5).map(o=>36+12*o+pc[deg%pc.length]),target)
       if(bar===3){
         line[i]=step===0?tone([0,1,2,0,pc.length>3?3:2,2][v]):step<7?-1:0
       }else if(bar===0&&v===1&&step>=4){
         const src=p.lead[i-4]
         line[i]=src>0?tone(1,base+Math.round((src-65)/2)):src
       }else if(bar===1&&(v===3||v===5)){
         if(v===3)line[i]=[0,3,6].includes(step)?tone(step===3?2:0,44):step===1?-1:0
         else line[i]=[2,5].includes(step)?tone(2,54):0
       }else if(bar===2&&(v===2||v===4)&&step>=2){
         const src=p.lead[i-2]
         line[i]=src>0?tone(v===4?2:1,base+Math.round((src-66)/2)):src
       }else if(v===3&&step===0){
         line[i]=tone(0,45)
       }else if(v===3&&step<3){
         line[i]=-1
       }
       continue
     }
     if(['Answer back','Staircase','Stomp'].includes(s.style)){
       const step=i%8
       const base=[0,67+spread,60-spread,45,74+spread,54][v]
       const tone=(degree,target=base)=>nearest(seq(5).map(o=>36+12*o+pc[degree%pc.length]),target)
       if(s.style==='Staircase'){
         const entry=[0,3,2,0,4,1][v]
         const bass=tone(0,45)
         const interval=d=>(pc[d%pc.length]-pc[0]+12)%12
         const stack=[0,12+interval(1),12,0,12+interval(2)+(pc.length>3?interval(3)-interval(2):0),interval(2)]
         line[i]=step<entry?0:step===entry?bass+stack[v]:-1
       }else if(s.style==='Answer back'){
         const source=p.lead[i-4]
         if(v===3)line[i]=step%4===0?tone(step?2:0):step%4===1?-1:0
         else if(v===5)line[i]=step===2||step===6?tone(0):0
         else if(step>=4){
           if(source>0)line[i]=tone([0,1,0,0,pc.length>3?3:2][v],base+Math.round((source-65)/3))
           else line[i]=source
         }
       }else{
         const hits=[[],[2,6],[3,7],[0,4,5],[2,6],[0,1,4]][v]
         if(hits.includes(step))line[i]=tone(v===3&&step===5?2:[0,1,2,0,pc.length>3?3:0,2][v])
         else if(v===3&&step===1)line[i]=-1
       }
       continue
     }
     if(s.style==='Echo'&&[1,2,4].includes(v)){
       const delayed=p.lead[(i+32-(v===4?4:2))%32]
       line[i]=delayed>0?nearest(seq(42).map(k=>k+42).filter(k=>inScale(s,k)),delayed+[0,3+spread,-5-spread,0,7+spread][v]):delayed
       continue
     }
     if(s.style==='Pulse'&&v!==3){
       if(i%2===0)continue
       line[i]=nearest(seq(43).map(k=>k+40).filter(k=>pc.includes(k%12)),[0,68+spread,60-spread,48,77+spread,54][v])
       continue
     }
     if((held||v===3||v===5)&&i%8){line[i]=-1;continue}
     if(doo && v!==3 && v!==5 && i%4!==2)continue
     if(!held&&!doo&&v!==3&&v!==5&&n<=0){line[i]=n;continue}
     const root=pc[0], base=48+root-(root>7?12:0)
     let target=[0,n+4+spread,n-4-spread,base,n+8+spread,base+7][v]
     if(held||doo)target=[0,68+spread,62-spread,base,75+spread,base+7][v]
     if(s.style==='Haunted'){if(v===4)target=81;if(v===1)target=72}
     let allowed=seq(50).map(k=>k+36).filter(k=>pc.includes(k%12))
     if(s.style==='Grunge'&&[1,2].includes(v))allowed=seq(42).map(k=>46+k).filter(k=>inScale(s,k))
     const used=lines.slice(0,v).map(l=>l[i])
     const usedPC=new Set(used.filter(x=>x>0).map(x=>x%12))
     const choices=allowed.filter(k=>!used.includes(k)&&
        (v!==1||k>n)&&(v!==2||n<=0||k<n))
     const pool=choices.length?choices:allowed
     const note=v===3?base:pool.reduce((best,cand)=>{
       const scoreCand=x=>{
         let cost=Math.abs(x-target)*0.65+Math.abs(x-prev[v])*0.55
         if(usedPC.has(x%12)&&pool.some(y=>!usedPC.has(y%12)))cost+=3.5
         if(pc.length>3&&x%12===pc[3]&&(v===4||v===1))cost-=2.2
         return cost
       }
       return scoreCand(cand)<scoreCand(best)?cand:best
     })
     prev[v]=line[i]=note
   }
 }
 for(let v=1;v<6;v++)if(p.manual?.[v])lines[v]=p.manual[v].slice()
 return lines
}

export function guess(lead){
 const a=lead.filter(n=>n>0)
 if(a.length<3)return 'Paint a phrase to suggest a key'
 const opts=[]
 for(const scale of ['Major','Minor'])for(const key of seq(12)){
   let weight=a.reduce((t,n)=>t+(inScale({key,scale},n)?2:-3)+(n%12===key?1:0),0)
   if(a.at(-1)%12===key)weight+=2
   opts.push({weight,name:notes[key]+' '+scale})
 }
 return 'Possible keys · '+opts.sort((a,b)=>b.weight-a.weight).slice(0,2).map(o=>o.name).join(' / ')
}
export function timings(s){
 const beat=60/s.bpm
 return seq(33).map(i=>beat*(Math.floor(i/2)+(i%2)*[.5,.59,2/3][s.groove]))
}
export const diphthongs={
 Wah:['Oo','Ah',0.115],
 Wee:['Oo','Ee',0.105],
 Ya:['Ee','Ah',0.085],
 Zoo:['Ee','Oo',0.095]
}
export function diction(s,v,index){
 const choice=s.voices?.[v]||'Follow choir'
 const style=choice==='Follow choir'?s.pattern:choice
 const words=style==='Scat crew'&&v===3?['Bom','Dum']:style==='Scat crew'&&v>0?['Shoo','Bop','Ba','Dah']:style==='Bom bom'?['Bom']:patterns[style]
 const syllable=words?.length?words[index%words.length]:''
 const vowel=({Zip:'Ee',Zap:'Ah',Zoo:'Oo',Bee:'Ee',Dah:'Ah',Wee:'Ee',Ya:'Ah',Bom:'Oh',Dum:'Oo',Doo:'Oo',Ba:'Ah',Wah:'Ah',La:'Ah',Shoo:'Oo',Bop:'Oh'})[syllable]||syllable||(vowels[choice]?choice:s.vowel)
 return {syllable,vowel}
}
export function events(s,p){
 const lines=score(s,p), times=timings(s), out=[]
 for(let v=0;v<s.count;v++)for(let i=0;i<32;i++){
   if(lines[v][i]<=0)continue
   let j=i+1
   while(lines[v][j]===-1)j++
   const previous=out.at(-1)
   const linked=previous?.v===v&&previous.j===i
   out.push({v,i,j,n:lines[v][i],interval:linked?lines[v][i]-previous.n:0,
     phraseStart:!linked,phraseEnd:!lines[v][j],persona:s.personalities?.[v]||'Classic'})
 }
 if(s.backing)p.chords.forEach((_,b)=>chordForBar(s,p,b).pc.forEach(pc=>{
   out.push({v:6,n:48+pc,i:b*8,j:b*8+8})
 }))
 const index=seq(6).map(()=>0)
 return out.map(e=>({
   ...e,...(e.v===6?{syllable:'',vowel:s.vowel}:diction(s,e.v,index[e.v]++)),t:times[e.i],len:times[e.j]-times[e.i]
 }))
}

export function reroll(s,p,v,vary){
 if(s.locked?.[v])return
 const previous=score(s,p)[v],range=[0,68,61,46,75,54][v]
 const line=previous.slice()
 const starts=seq(32).filter(i=>line[i]>0)
 if(!starts.length)for(let i=0;i<32;i+=4)starts.push(i)
 const index=pick(starts)
 let last=range+pick([-4,0,4])
 for(const i of starts){
   if(vary&&i!==index)continue
   const pc=chordForBar(s,p,i>>3).pc
   const allowed=seq(21).map(j=>range-10+j).filter(n=>pc.includes(n%12)&&n!==previous[i])
   last=nearest(allowed.length?allowed:[range],last*.6+range*.4+pick([-6,-3,0,3,6]))
   line[i]=last
 }
 p.manual[v]=line
}
