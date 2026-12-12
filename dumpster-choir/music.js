export const roles=['Lead','Alto','Tenor','Bass','Soprano','Baritone']
export const patterns={
 'Vowel':[],
 'Doo ba doo wah':['Doo','Ba','Doo','Wah'],
 'La la oh':['La','La','Oh'],
 'Mm ah ee':['Mm','Ah','Ee'],
 'Shoo bop':['Shoo','Bop']
}
export const notes='C C# D D# E F F# G G# A A# B'.split(' ')
export const scales={
 Minor:[0,2,3,5,7,8,10],Major:[0,2,4,5,7,9,11],
 Dorian:[0,2,3,5,7,9,10],Mixolydian:[0,2,4,5,7,9,10],
 Harmonic:[0,2,3,5,7,8,11],Phrygian:[0,1,3,5,7,8,10]
}
export const styles=['Campfire','Grunge','Cathedral','Doo-wop','Haunted','Echo','Pulse']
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
 const pattern=patterns[s.pattern]||[], index=seq(6).map(()=>0)
 return out.map(e=>{
   const syllable=e.v===6||!pattern.length?'':pattern[index[e.v]++%pattern.length]
   const vowel=({Doo:'Oo',Ba:'Ah',Wah:'Ah',La:'Ah',Shoo:'Oo',Bop:'Oh'})[syllable]||syllable||s.vowel
   return {...e,syllable,vowel,t:times[e.i],len:times[e.j]-times[e.i]}
 })
}
