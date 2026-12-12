export const roles=['Lead','Alto','Tenor','Bass','Soprano','Baritone']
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
export const styles=['Campfire','Grunge','Cathedral','Doo-wop','Haunted','Echo','Pulse','Answer back','Staircase','Stomp']
export const vowels={'Ah':[800,1200,2600],'Oo':[340,780,2300],'Ee':[300,2200,3000],'Oh':[500,920,2500],'Mm':[270,1100,2100]}
export const seq=n=>Array.from({length:n},(_,i)=>i)
export const pick=a=>a[Math.floor(Math.random()*a.length)]
export const nearest=(a,n)=>a.reduce((x,y)=>Math.abs(y-n)<Math.abs(x-n)?y:x)
export const pitch=(s,d)=>60+s.key%12+scales[s.scale][(d+70)%7]+12*Math.floor(d/7)
export const inScale=(s,n)=>scales[s.scale].includes((n-s.key+120)%12)
export function chord(s,d){
 const triad=[0,2,4].map(i=>pitch(s,d+i))
 const [r,t,f]=triad
 return {name:notes[r%12]+(f-r===6?'°':f-r===8?'+':t-r===3?'m':''),pc:triad.map(n=>n%12)}
}
export const rows=seq(25).map(i=>55+i)
export function generate(s,part,what){
 const {lead,chords}=part
 if(!s.lockChords && ['roll','changes'].includes(what)){
   part.chords=pick([[0,5,2,6],[0,3,4,0],[0,6,5,4],[0,2,3,4],[0,4,5,3],[0,5,3,4]]).slice()
   if(Math.random()<s.chaos/150) part.chords[pick([1,2])]=pick(seq(7))
 }
 if(s.lockLead || what==='changes')return
 const pool=rows.filter(n=>inScale(s,n))
 let last=nearest(pool,66+pick([-2,0,3]))
 const motif=seq(8).map(()=>pick([-2,-1,0,1,2]))
 const rhythm=pick([[0,1,3,5,7],[0,3,6],[0,2,3,4,6],[0,1,2,4,7],[0,3,4,6],[0,2,4,5,6]])
 for(let i=0;i<32;i++){
   const bar=i>>3, beat=i%8, pc=chord(s,part.chords[bar]).pc
   if(what==='mutate' && (!lead[i] || Math.random()>.3))continue
   if(what!=='mutate' && (!rhythm.includes(beat)||i>29)){
     lead[i]=i===31||!lead[i-1]?0:-1
     continue
   }
   let goal=last+motif[beat]*(s.style==='Cathedral'?1:2)+(bar===1?1:bar===3?-1:0)
   if(Math.random()<s.chaos/180)goal+=pick([-6,6])
   const candidates=beat%4===0||i===29?pool.filter(n=>pc.includes(n%12)):pool
   last=nearest(candidates,Math.max(58,Math.min(76,goal)))
   lead[i]=last
 }
}
// One hook, a higher answer and a closing variation. Locks keep
// the original tonal center as well as the protected material.
const sets=[
 ['Answer back','Scat crew','Major',2,116,[0,5,3,4]],
 ['Staircase','Night shift','Harmonic',0,84,[0,5,3,4]],
 ['Stomp','Bom ba dum','Dorian',0,124,[0,6,3,0]],
 ['Doo-wop','Wee ya oh','Major',2,104,[0,5,3,4]],
 ['Echo','Zip zap zoo','Mixolydian',1,128,[0,6,3,0]],
 ['Grunge','Wee ya oh','Minor',0,96,[0,5,2,6]],
 ['Cathedral','Night shift','Major',0,76,[0,3,5,4]],
 ['Pulse','Zip zap zoo','Minor',1,132,[0,2,5,4]],
 ['Haunted','Night shift','Phrygian',0,88,[0,1,5,1]],
 ['Campfire','Doo ba doo wah','Major',1,108,[0,4,5,3]]
]
export function surprise(s){
 const [style,pattern,scale,groove,tempo,changes]=pick(sets.filter(x=>x[0]!==s.style))
 if(!s.lockLead&&!s.lockChords){s.key=pick([0,2,4,5,7,9,10]);s.scale=scale}
 Object.assign(s,{style,pattern,groove,bpm:tempo+pick([-4,0,4]),order:pick(['ABC','ABAC','ABABC']),
   enabled:Array(6).fill(true),level:[90,67,65,79,54,63],backing:true,bed:43})
 const rhythms=style==='Answer back'?[[0,1,2,3],[0,2,3]]:style==='Staircase'||style==='Cathedral'?[[0,4],[0,3,6]]:[[0,2,3,5,6],[0,1,3,4,6],[0,3,4,7]]
 const hook=pick([[0,2,4,2,1],[4,3,2,0,2],[0,-1,0,2,4],[2,4,3,2,0]])
 const pool=rows.filter(n=>inScale(s,n))
 const root=pool.indexOf(nearest(pool.filter(n=>n%12===s.key),65))
 const progressions=[changes,[changes[2],changes[3],0,4],[0,changes[1],4,0]]
 s.parts.forEach((p,k)=>{
   if(!s.lockChords)p.chords=progressions[k].slice()
   if(s.lockLead)return
   p.lead.fill(0)
   for(let bar=0;bar<4;bar++){
     const pc=chord(s,p.chords[bar]).pc
     const rhythm=k===2&&bar===3?[0]:rhythms[k===1?1:0]
     rhythm.forEach((step,j)=>{
       const pos=bar*8+step
       const degree=root+hook[j]+(k===1?2:0)+[0,1,0,-1][bar]
       const goal=pool[Math.max(0,Math.min(pool.length-1,degree))]
       const tones=pool.filter(n=>pc.includes(n%12))
       p.lead[pos]=k===2&&bar===3?nearest(tones.filter(n=>n%12===pc[0]),65):step%4?goal:nearest(tones,goal)
       const end=rhythm[j+1]??(style==='Answer back'?4:7)
       for(let i=step+1;i<end;i++)p.lead[bar*8+i]=-1
     })
   }
 })
}

export function score(s,p){
 const lines=seq(6).map(()=>Array(32).fill(0))
 lines[0]=p.lead.slice()
 const prev=[0,68,62,48,75,55]
 for(let i=0;i<32;i++){
   const n=p.lead[i], {pc}=chord(s,p.chords[i>>3])
   const held=s.style==='Cathedral'||s.style==='Haunted'
   const doo=s.style==='Doo-wop'
   for(let v=1;v<6;v++){
     const line=lines[v]
     if(['Answer back','Staircase','Stomp'].includes(s.style)){
       const step=i%8
       const base=[0,67,60,45,74,54][v]
       const tone=(degree,target=base)=>nearest(seq(5).map(o=>36+12*o+pc[degree]),target)
       if(s.style==='Staircase'){
         // Bass to soprano, then let the entire chord ring.
         const entry=[0,3,2,0,4,1][v]
         const bass=tone(0,45)
         const interval=d=>(pc[d]-pc[0]+12)%12
         const stack=[0,12+interval(1),12,0,12+interval(2),interval(2)]
         line[i]=step<entry?0:step===entry?bass+stack[v]:-1
       }else if(s.style==='Answer back'){
         const source=p.lead[i-4]
         if(v===3)line[i]=step%4===0?tone(step?2:0):step%4===1?-1:0
         else if(v===5)line[i]=step===2||step===6?tone(0):0
         else if(step>=4){
           // Repeat the lead's rhythm in three-part harmony.
           if(source>0)line[i]=tone([0,1,0,0,2][v],base+Math.round((source-65)/3))
           else line[i]=source
         }
       }else{
         const hits=[[],[2,6],[3,7],[0,4,5],[2,6],[0,1,4]][v]
         if(hits.includes(step))line[i]=tone(v===3&&step===5?2:[0,1,2,0,0,2][v])
         else if(v===3&&step===1)line[i]=-1
       }
       continue
     }
     if(s.style==='Echo'&&[1,2,4].includes(v)){
       const delayed=p.lead[(i+32-(v===4?4:2))%32]
       line[i]=delayed>0?nearest(seq(42).map(k=>k+42).filter(k=>inScale(s,k)),delayed+[0,3,-5,0,7][v]):delayed
       continue
     }
     if(s.style==='Pulse'&&v!==3){
       if(i%2===0)continue
       line[i]=nearest(seq(43).map(k=>k+40).filter(k=>pc.includes(k%12)),[0,68,60,48,77,54][v])
       continue
     }
     if((held||v===3||v===5)&&i%8){line[i]=-1;continue}
     if(doo && v!==3 && v!==5 && i%4!==2)continue
     if(!held&&!doo&&v!==3&&v!==5&&n<=0){line[i]=n;continue}
     const root=pc[0], base=48+root-(root>7?12:0)
     let target=[0,n+4,n-4,base,n+8,base+7][v]
     if(held||doo)target=[0,68,62,base,75,base+7][v]
     if(s.style==='Haunted'){if(v===4)target=81;if(v===1)target=72}
     let allowed=seq(50).map(k=>k+36).filter(k=>pc.includes(k%12))
     if(s.style==='Grunge'&&[1,2].includes(v))allowed=seq(42).map(k=>46+k).filter(k=>inScale(s,k))
     const used=lines.slice(0,v).map(l=>l[i])
     const choices=allowed.filter(k=>!used.includes(k)&&
        (v!==1||k>n)&&(v!==2||n<=0||k<n))
     const note=v===3?base:nearest(choices.length?choices:allowed,target*.8+prev[v]*.2)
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
   out.push({v,i,j,n:lines[v][i]})
 }
 if(s.backing)p.chords.forEach((d,b)=>chord(s,d).pc.forEach(pc=>{
   out.push({v:6,n:48+pc,i:b*8,j:b*8+8})
 }))
 const index=seq(6).map(()=>0)
 return out.map(e=>({
   ...e,...(e.v===6?{syllable:'',vowel:s.vowel}:diction(s,e.v,index[e.v]++)),t:times[e.i],len:times[e.j]-times[e.i]
 }))
}

export function reroll(s,p,v,vary){
 const previous=score(s,p)[v],range=[0,68,61,46,75,54][v]
 const line=previous.slice()
 const starts=seq(32).filter(i=>line[i]>0)
 if(!starts.length)for(let i=0;i<32;i+=4)starts.push(i)
 const index=pick(starts)
 let last=range+pick([-4,0,4])
 for(const i of starts){
   if(vary&&i!==index)continue
   const pc=chord(s,p.chords[i>>3]).pc
   const allowed=seq(21).map(j=>range-10+j).filter(n=>pc.includes(n%12)&&n!==previous[i])
   last=nearest(allowed,last*.6+range*.4+pick([-6,-3,0,3,6]))
   line[i]=last
 }
 p.manual[v]=line
}
