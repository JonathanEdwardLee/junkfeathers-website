
export const colors=['#ffb754','#8fe1d2','#ed8c96','#aba1ef','#e7db7a','#8bbcfa']
const head=[
'..###...........###..',
'.#aaa###.....###aaa#.',
'.#appaaa#####aaappa#.',
'.#appbaaaaaaaaabppa#.',
'..#bbaaaacccaaaabb#..',
'..#aaaacccccccaaaa#..',
'.#aaccbbbbbbbbbccaa#.',
'.#accb###bbb###bcca#.',
'#aac######b######caa#',
'#abb##ee#####ee##bba#',
'.#bb##e#######e##bb#.',
'#acbb###cc#cc###bbca#',
'.#cccccc#####cccccc#.',
'..##ccccc###ccccc##..',
'....#ccccccccccc#....',
'.....##ccccccc##.....',
'.......#######.......']
// Use the audio clock for each syllable, including repeated pitches and rests.
export function articulation(event,t){
 if(!event)return 0
 const age=t-event.t
 const short=['Zip','Zap'].includes(event.syllable)
 const left=(short?Math.min(.25,event.len*.75):event.len)-age
 if(age<=0||left<=0)return 0
 const attack=Math.min(1,age/Math.min(.048,event.len*.25))
 const release=Math.min(1,left/Math.min(.085,event.len*.3))
 return attack*release*(.8+.2*Math.exp(-age*10)+.055*Math.sin(age*30))
}
export function stage(el,moonX=238){
 const c=el.getContext('2d')
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
 const ink='#10111c', light='#fff0cb'
 function alley(){
   for(let y=0;y<65;y++)box(0,y,480,1,'hsl('+(235+y*.6)+' 35% '+(14+y*.36)+'%)')
   for(let k=0;k<65;k++)box(k*137%480,k*k*7%46,1,1,'#e9dfaa')
   for(let y=-12;y<=12;y++){const x=Math.round(Math.sqrt(144-y*y));box(moonX-x,17+y,x*2,1,light)}
   for(let k=0;k<37;k++){
     const x=k*14-8,h=18+(k*17)%32
     for(let j=0;j<h;j+=2){const w=Math.floor(j*.27)%10+2;box(x-w,64-h+j,w*2,6,'#19242e')}
   }
   box(0,62,480,52,'#171b26')
   for(const x of [-10,413]){
     box(x,0,77,82,'#302638')
     for(let y=1;y<78;y+=6)for(let j=0;j<4;j++)box(x+j*18+(y%12),y,16,5,'#443344')
     box(x+21,10,33,29,ink)
     for(let j=0;j<3;j++)for(let i=0;i<2;i++)box(x+23+j*10,12+i*13,9,11,'#bb7652')
   }
   for(let i=0;i<480;i++){
     const y=4+12*Math.sin(Math.PI*(i%160)/160)
     box(i,y,1,1,ink)
     if(i%32===16){box(i,y,2,5,ink);box(i-1,y+4,4,4,'#ffbd64');box(i,y+5,2,3,light)}
   }
   for(let j=0;j<3;j++){
     const x=j*160
     box(x+3,67,154,41,'#284048');box(x,62,160,7,ink);box(x+2,63,156,2,'#587377')
     for(let k=0;k<7;k++)box(x+10+22*k,73,3,31,'#1e3039')
     box(x,106,160,8,'#10141c')
   }
 }
 alley()
 const bg=c.getImageData(0,0,480,114)
 function mouth(x,y,vowel,amount){
   const [width,height]={Ah:[8,10],Oh:[6,9],Oo:[4,7],Ee:[10,5],Mm:[6,2]}[vowel]
   const w=Math.round(3+(width-3)*amount),h=Math.round(height*amount)
   if(h<2||vowel==='Mm'){
     box(x-w,y,2*w+1,2,ink)
     if(amount>.1){box(x-w-1,y-1,2,2,ink);box(x+w,y-1,2,2,ink)}
     return
   }
   box(x-w-2,y,2*w+5,h+1,'#eee2cd')
   box(x-w+1,y,2*w-1,h,ink)
   box(x-w,y+1,2*w+1,Math.max(1,h-2),ink)
   if(h>=4)box(x-w+2,y+h-3,2*w-3,2,'#c45e6b')
   if(h>=6)box(x-w+3,y+h-3,2*w-5,1,'#ffafb0')
   if(vowel==='Ee'||vowel==='Ah'&&h>6)box(x-w+2,y+1,2*w-3,1,light)
 }
 return function draw(active,enabled,mix,time,t,vowel,beat,reduced){
   c.putImageData(bg,0,0)
   const pulse=beat===null||reduced?0:Math.pow(Math.max(0,1-(beat%1)*2.6),2)
   if(reduced)time=0
   for(let v=0;v<6;v++){
     const center=40+v*80, color=colors[v], on=mix[v]>0
     const event=on?active[v]:null, age=event?t-event.t:0
     const open=articulation(event,t)
     const accent=!reduced&&event?Math.max(0,1-age*6):0
     const lift=event?Math.min(5,Math.max(0,(event.n-49)/6)):0
     const sway=reduced?0:Math.sin((beat===null?time*.9:beat*Math.PI/2)+v*.75)
     const performing=event&&!reduced
     const sustained=performing?Math.min(1,age*4,(event.len-age)*5):0
     const lean=performing?[accent*3,sway*3,-accent*4,0,sway*2,-sway*3][v]:0
     const x=center+Math.round(sway*(event?3:1)+lean)
     const bob=reduced?0:Math.round(Math.sin(time*2+v)*1.1-lift-3*accent+2*pulse+(v===3?5*pulse:v===4?-4*sustained:0))
     const y=34+bob+[0,5,2,-4,6,1][v]+(on?0:3)
     const blink=!reduced&&((time+v*.74)%4<.14||event&&age>.45&&event.n>71)
     c.globalAlpha=1
     const fur=['#92959e','#a49c8b','#8c9e9b','#797e92','#ada0a5','#ab8974'][v]
     const pal={'#':ink,a:fur,b:'#50505e',c:'#eee2cd',e:blink?ink:'#fff',p:'#cc8588'}
     if(!enabled[v]){
       // Curled up with nose on paws and a striped tail over the flank.
       const floor=101, lift=reduced?0:Math.round(1.3*Math.sin(time*2+v))
       const left=center-15, top=floor-36+lift
       box(center-33,floor-2,68,6,ink)
       box(center-7,top+9,39,27-lift,ink)
       box(center-4,top+5,32,28,ink)
       box(center-5,top+11,35,21,fur)
       box(center-3,top+7,28,23,fur)
       box(center+1,top+10,17,3,pal.c)
       box(center-4,top+12,6,22,color)
       head.forEach((row,j)=>[...row].forEach((ch,i)=>{
         if(pal[ch])box(left-21+i*2,top+j*2,2,2,ch==='e'?ink:pal[ch])
       }))
       for(const eye of [-9,9]){
         box(left+eye-4,top+20,9,1,pal.c)
         box(left+eye-3,top+21,7,1,pal.c)
         box(left+eye-5,96,10,5,pal.b)
         box(left+eye-3,96,1,3,pal.c)
       }
       for(let k=0;k<7;k++){
         const tx=center+29-k*5,ty=86+Math.min(k*3,10)
         box(tx-5,ty-5,10,12,ink)
         box(tx-4,ty-4,8,10,k%2?pal.b:fur)
       }
       for(let k=0;k<2;k++){
         const z=center-5+k*10, h=top-10-k*12+(reduced?0:Math.round(2*Math.sin(time*2+k)))
         box(z,h,7,2,light);box(z,h+6,7,2,light)
         for(let j=0;j<4;j++)box(z+5-j*1.5,h+2+j,2,1,light)
       }
       continue
     }
     // Ringed tails follow the sway. Keep the microphone anchored to the stage.
     const side=v%2?-1:1
     for(let j=0;j<6;j++){
       const tx=center+side*(15+Math.min(15,j*4))+Math.round(sway*j*.45)
       const ty=100-j*4+Math.round(sway*j*.75)
       box(tx-6,ty-2,13,10,ink);box(tx-5,ty-1,11,8,j%2?pal.b:fur)
     }
     box(x-21,75,42,31,ink);box(x-18,76,36,30,fur);box(x-10,82,20,24,pal.c)
     box(x-23,87,9,15,ink);box(x+14,87,9,15,ink)
     head.forEach((row,j)=>[...row].forEach((ch,i)=>{if(pal[ch])box(x-31+i*3,y+j*3,3,3,pal[ch])}))
     const scarf=y+49+Math.round(open*4)
     box(x-18,scarf,36,5,color);box(x+7,scarf+5,6,9,color)
     const humming=['Bom','Dum'].includes(event?.syllable)&&age>event.len*.55
     mouth(x,y+42,humming?'Mm':event?.vowel||vowel,open)
     if(performing){
       // Lead winks on the pickup. Alto arches a brow. Tenor looks
       // across the stage. Soprano squeezes both eyes shut on a held note.
       for(const eye of [-1,1]){
         const ex=x+eye*11
         if((v===0&&eye===1&&event.i%8===0&&age<.17)||(v===4&&sustained>.65)){
           box(ex-5,y+27,11,6,ink)
           box(ex-4,y+29,9,2,light);box(ex-2,y+28,5,1,light)
         }
         if(v===1||v===5){
           const by=y+23-(v===1&&eye<0?4*accent:2*sustained)
           box(ex-4,by,9,2,pal.c);box(ex+(eye>0?4:-6),by+1,3,2,pal.c)
         }
         if(v===2&&!blink)box(ex+(sway<0?-3:0),y+28,3,3,ink)
       }
     }
     if(event&&!reduced){
       const ny=Math.max(3,y-4-Math.round(Math.min(1,age*2)*12))
       box(x+25,ny,2,7,color);box(x+27,ny,3,2,color);box(x+22,ny+6,5,3,color)
     }
     for(const hand of [-1,1]){
       // Conduct, sway, clap, thump, reach and cup one headphone.
       const clap=performing&&v===2?Math.max(accent,pulse):0
       const reach=performing?[hand===1?19*accent:4*pulse,hand*sway*7+6,9*clap,10*pulse,17*sustained,hand===-1?24*sustained:8*accent][v]:0
       const px=x+hand*Math.round(on?18-13*clap+(v===5&&hand<0?9*sustained:0):9)
       const py=on?93-Math.round(4*pulse+reach):95
       if(py<86&&v!==2){
         box(px-4,py+5,9,88-py,ink);box(px-2,py+5,5,87-py,fur)
       }
       box(px-5,py,11,9,ink);box(px-4,py+1,9,5,pal.b)
       for(let k=-3;k<=3;k+=3)box(px+k,py+1,1,2,pal.c)
     }
     if(v===0||v===5){
       box(x-21,y-2,42,4,ink);for(const a of [-32,25]){box(x+a,y+15,8,18,ink);box(x+a+2,y+18,4,11,color)}
     }
     if(v===1||v===4){box(x-15,y,31,9,color);box(x-20,y+7,41,4,ink);box(x-5,y-6,10,6,color)}
     if(v===2){box(x-24,y+6,17,7,color);box(x-19,y+2,7,15,color);box(x-17,y+7,4,4,light)}
     if(v===3){for(const a of [-20,4]){box(x+a,y+23,17,13,ink);box(x+a+2,y+24,13,2,color);if(performing&&pulse>.35)box(x+a+4,y+26,3,4,light)}}
     box(center-1,94,3,20,ink);box(center-6,88,13,13,ink);box(center-4,89,9,8,'#9599a1')
     for(let k=0;k<3;k++)box(center-4,91+2*k,9,1,'#434653')
     box(center-2,102,5,2,event?color:pal.b)
     if(!on)box(center-40,0,80,114,'#10111c80')
   }
 }
}
