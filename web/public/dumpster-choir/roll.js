// Each voice is monophonic. Convert holds into spans for editing so
// a cut through a held note can leave both outside fragments intact.
export function spans(line,v){
 const out=[]
 for(let i=0;i<32;i++)if(line[i]>0){
   let j=i+1
   while(line[j]===-1)j++
   out.push({v,i,j,n:line[i]})
 }
 return out
}
export function clip(lines,voices,i,j){
 return {i,j,voices,range:true,notes:voices.flatMap(v=>spans(lines[v],v))
   .filter(e=>e.j>i&&e.i<j).map(e=>({...e,i:Math.max(i,e.i),j:Math.min(j,e.j)}))}
}
export function group(notes){
 return notes.length?{notes,i:Math.min(...notes.map(e=>e.i)),j:Math.max(...notes.map(e=>e.j)),voices:[...new Set(notes.map(e=>e.v))]}:null
}
export function shift(sel,at,dy=0){
 const dx=at-sel.i
 return {...sel,i:at,j:sel.j+dx,notes:sel.notes.map(e=>({...e,i:e.i+dx,j:e.j+dx,n:e.n+dy}))}
}
export function valid(sel){
 return sel.i>=0&&sel.j<=32&&sel.notes.every(e=>e.i<e.j&&e.n>=(e.v?36:55)&&e.n<=(e.v?90:79))
}
function replace(line,i,j,n){
 if(line[j]===-1){
   let k=j
   while(line[k]===-1)k--
   line[j]=line[k]||0
 }
 line.fill(n?-1:0,i,j)
 if(n)line[i]=n
}
export function apply(lines,remove,insert){
 const out=lines.map(l=>l.slice())
 for(const sel of [remove,insert]){
   if(!sel)continue
   if(!valid(sel))throw RangeError('Selection outside section')
   if(sel.range)for(const v of sel.voices)replace(out[v],sel.i,sel.j,0)
   if(!sel.range||sel===insert)for(const e of sel.notes)replace(out[e.v],e.i,e.j,sel===insert?e.n:0)
 }
 return out
}
