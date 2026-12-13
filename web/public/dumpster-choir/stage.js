import {diphthongs} from './music.js?v=230'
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

const furPal=['#92959e','#a49c8b','#8c9e9b','#797e92','#ada0a5','#ab8974']
const ink='#10111c', light='#fff0cb'

// Crisp 3x5 pixel-art bitmap font (scaled 2x -> 6x10 px per glyph) so singing syllables
// like LA, ZIP, DOO, WAH, BOM are 100% razor-sharp on a pixelated 480x114 canvas.
const pxFont={
 A:['010','101','111','101','101'],
 B:['110','101','110','101','110'],
 C:['011','100','100','100','011'],
 D:['110','101','101','101','110'],
 E:['111','100','110','100','111'],
 F:['111','100','110','100','100'],
 G:['011','100','101','101','011'],
 H:['101','101','111','101','101'],
 I:['111','010','010','010','111'],
 J:['001','001','001','101','010'],
 K:['101','101','110','101','101'],
 L:['100','100','100','100','111'],
 M:['101','111','101','101','101'],
 N:['110','101','101','101','101'],
 O:['010','101','101','101','010'],
 P:['110','101','110','100','100'],
 R:['110','101','110','101','101'],
 S:['011','100','010','001','110'],
 T:['111','010','010','010','010'],
 U:['101','101','101','101','011'],
 V:['101','101','101','101','010'],
 W:['101','101','101','111','101'],
 X:['101','101','010','101','101'],
 Y:['101','101','010','010','010'],
 Z:['111','001','010','100','111']
}

// Use the audio clock for each syllable, including repeated pitches and rests.
export function articulation(event,t){
 if(!event)return 0
 const age=t-event.t
 const short=['Zip','Zap'].includes(event.syllable)
 const breath=event.phraseEnd&&!['Chip','Robot'].includes(event.persona)?Math.min(.045,event.len*.09):0
 const left=(short?Math.min(.24,event.len*.75):event.len-breath)-age
 if(age<=0||left<=0)return 0
 const attack=Math.min(1,age/Math.min(.048,event.len*.25))
 const release=Math.min(1,left/Math.min(.085,event.len*.3))
 return attack*release*(.8+.2*Math.exp(-age*10)+.055*Math.sin(age*30))
}

// Shared by the wide alley and portrait recording. All motion follows the note clock.
export function gesture(e,t){
 const age=t-e.t,phase=Math.max(0,Math.min(1,age/e.len))
 const leap=Math.sign(e.interval||0)*Math.min(1,Math.abs(e.interval||0)/7)
 const held=Math.min(1,e.len/.7)*Math.sin(Math.PI*phase)
 const punch=Math.max(0,1-age/.19)
 const end=e.phraseEnd?Math.max(0,(phase-.66)/.34):0
 return {leap,held,punch,end}
}

function makeHelpers(c){
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
 const shapes={Ah:[8,10],Oh:[6,9],Oo:[4,7],Ee:[10,5],Mm:[6,2]}
 function mouth(x,y,vowel,amount,event,age){
   let [width,height]=shapes[vowel]||shapes.Ah
   const morph=diphthongs[event?.syllable]
   if(morph){
     const [a,b,duration]=morph
     const f=Math.min(1,Math.max(0,age/Math.min(event.len*.55,duration*(event.persona==='Human-ish'?1.2:1))))
     width=shapes[a][0]+(shapes[b][0]-shapes[a][0])*f
     height=shapes[a][1]+(shapes[b][1]-shapes[a][1])*f
   }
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
 // Crisp pixel-art speech bubble using the 3x5 bitmap font at 2x scale
 function drawBubble(x,y,text,color){
   if(!text)return
   const chars=[...text.toUpperCase()].filter(ch=>pxFont[ch])
   if(!chars.length)return
   const scale=2, gw=3*scale, gap=2
   const tw=chars.length*gw+(chars.length-1)*gap
   const padX=4, padY=3
   const bw=tw+padX*2, bh=5*scale+padY*2
   const bx=Math.max(2,Math.min(c.canvas.width-bw-2,Math.round(x-bw/2)))
   const by=Math.max(2,Math.round(y))
   // Solid black backing + crisp colored pixel frame + pointer tail
   box(bx-1,by-1,bw+2,bh+2,ink)
   box(bx,by,bw,bh,'#000000')
   box(bx,by,bw,1,color)
   box(bx,by+bh-1,bw,1,color)
   box(bx,by,1,bh,color)
   box(bx+bw-1,by,1,bh,color)
   const tailX=Math.max(bx+3,Math.min(bx+bw-6,Math.round(x)-1))
   box(tailX,by+bh,3,2,color)
   // Draw razor-sharp pixel glyphs
   let cx=bx+padX
   for(const ch of chars){
     const rows=pxFont[ch]
     for(let r=0;r<5;r++){
       for(let col=0;col<3;col++){
         if(rows[r][col]==='1')box(cx+col*scale,by+padY+r*scale,scale,scale,'#ffffff')
       }
     }
     cx+=gw+gap
   }
 }
 function drawSinger(v,center,baseY,active,enabled,mix,time,t,vowel,beat,pulse,reduced,selectedVoice=-1,soloVoice=-1,hasClash=false){
   const color=colors[v], on=mix[v]>0
   const event=on?active[v]:null, age=event?t-event.t:0
   const open=articulation(event,t)
   const accent=!reduced&&event?Math.max(0,1-age*6):0
   const lift=event?Math.min(5,Math.max(0,(event.n-49)/6)):0
   const smooth=Math.sin((beat===null?time*.9:beat*Math.PI/2)+v*.75)
   const robotic=event?.persona==='Robot'
   const sway=reduced?0:robotic?Math.round(smooth):smooth
   const performing=event&&!reduced
   const sustained=performing?Math.min(1,age*4,(event.len-age)*5):0
   const {leap,held,punch,end}=performing?gesture(event,t):{leap:0,held:0,punch:0,end:0}
   const belt=performing&&event.persona==='Opera'?held:0
   const bounce=performing&&event.persona==='Chip'?punch:0
   const glide=performing&&event.persona==='Ghost'?held:0
   const listener=!event&&on&&!reduced?active.findIndex((e,i)=>i<6&&e&&mix[i]>0):-1
   const glance=listener<0?0:Math.sign(listener-v)
   const soloBoost=soloVoice===v?-2:0
   const lean=performing?[accent*3,sway*3,-accent*4,0,sway*2,-sway*3][v]:0
   const x=center+Math.round(Math.max(-7,Math.min(7,sway*(event?3:1)+lean+glance*3+leap*2*punch)))
   const bob=reduced?0:Math.round(Math.sin(time*2+v)*1.1-lift-3*accent+2*pulse+(v===3?5*pulse:v===4?-4*sustained:0))
   const y=baseY+34+bob+Math.round(3*end-5*leap*punch-4*belt-4*bounce-5*glide)+soloBoost+[0,5,2,-4,6,1][v]+(on?0:3)
   const blink=!reduced&&((time+v*.74)%4<.14||event&&age>.45&&event.n>71)
   const fur=furPal[v]
   const pal={'#':ink,a:fur,b:'#50505e',c:'#eee2cd',e:blink?ink:'#fff',p:'#cc8588'}

   // Active editor / solo spotlight on floor
   if(soloVoice===v){
     box(center-38,baseY+107,76,4,'#ffffff')
   }else if(selectedVoice===v){
     box(center-36,baseY+108,72,3,color)
   }

   if(!enabled[v]){
     const floor=baseY+101, sLift=reduced?0:Math.round(1.3*Math.sin(time*2+v))
     const left=center-15, top=floor-36+sLift
     box(center-33,floor-2,68,6,ink)
     box(center-7,top+9,39,27-sLift,ink)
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
       box(left+eye-5,baseY+96,10,5,pal.b)
       box(left+eye-3,baseY+96,1,3,pal.c)
     }
     for(let k=0;k<7;k++){
       const tx=center+29-k*5,ty=baseY+86+Math.min(k*3,10)
       box(tx-5,ty-5,10,12,ink)
       box(tx-4,ty-4,8,10,k%2?pal.b:fur)
     }
     for(let k=0;k<2;k++){
       const z=center-5+k*10, h=top-10-k*12+(reduced?0:Math.round(2*Math.sin(time*2+k)))
       box(z,h,7,2,light);box(z,h+6,7,2,light)
       for(let j=0;j<4;j++)box(z+5-j*1.5,h+2+j,2,1,light)
     }
     return
   }
   const side=v%2?-1:1
   for(let j=0;j<6;j++){
     const tx=center+side*(15+Math.min(15,j*4))+Math.round(sway*j*.45)
     const ty=baseY+100-j*4+Math.round(sway*j*.75)
     box(tx-6,ty-2,13,10,ink);box(tx-5,ty-1,11,8,j%2?pal.b:fur)
   }
   box(x-21,baseY+75,42,31,ink);box(x-18,baseY+76,36,30,fur);box(x-10,baseY+82,20,24,pal.c)
   box(x-23,baseY+87,9,15,ink);box(x+14,baseY+87,9,15,ink)
   head.forEach((row,j)=>[...row].forEach((ch,i)=>{if(pal[ch])box(x-31+i*3,y+j*3,3,3,pal[ch])}))
   const scarf=y+49+Math.round(open*4)
   box(x-18,scarf,36,5,color);box(x+7,scarf+5,6,9,color)
   const humming=['Bom','Dum'].includes(event?.syllable)&&age>event.len*.55
   mouth(x,y+42,humming?'Mm':event?.vowel||vowel,Math.min(1,open*(1+.24*belt)),event,age)
   if(performing){
     for(const eye of [-1,1]){
       const ex=x+eye*11
       if(leap>.6&&punch>.4){
         box(ex-3,y+25,7,7,light);box(ex-1,y+27,3,4,ink)
       }else if(belt>.5||(v===0&&eye===1&&event.i%8===0&&age<.17)||(v===4&&sustained>.65)){
         box(ex-5,y+27,11,6,ink)
         box(ex-4,y+29,9,2,light);box(ex-2,y+28,5,1,light)
       }
       if(v===1||v===5){
         const by=y+23-(v===1&&eye<0?4*accent:2*sustained)
         box(ex-4,by,9,2,pal.c);box(ex+(eye>0?4:-6),by+1,3,2,pal.c)
       }
       if(v===2&&!blink)box(ex+(sway<0?-3:0),y+28,3,3,ink)
     }
   }else if(glance&&!blink){
     for(const eye of [-1,1]){
       const ex=x+eye*11
       box(ex-4,y+26,9,7,ink);box(ex-3+glance*2,y+27,6,5,light)
       box(ex-1+glance*4,y+28,2,3,ink)
     }
   }else if(!reduced&&!blink&&Math.sin(time*0.7+v*2.1)>0.85){
     // Subtle idle glance sideways during rests
     for(const eye of [-1,1])box(x+eye*11-2,y+28,3,3,ink)
   }
   if(event&&!reduced){
     const ny=Math.max(baseY+3,y-4-Math.round(Math.min(1,age*2)*12))
     box(x+25,ny,2,7,color);box(x+27,ny,3,2,color);box(x+22,ny+6,5,3,color)
   }
   for(const hand of [-1,1]){
     const clap=performing&&v===2?Math.max(accent,pulse):0
     const reach=performing?[hand===1?19*accent:4*pulse,hand*sway*7+6,9*clap,10*pulse,17*sustained,hand===-1?24*sustained:8*accent][v]:0
     const px=x+hand*Math.round(on?18-13*clap+(v===5&&hand<0?9*sustained:0):9)
     const cue=performing&&event.phraseStart&&hand===side?9*punch:0
     const flourish=performing&&event.j===32?10*held:0
     const py=on?baseY+93-Math.round(4*pulse+reach+cue+flourish+9*belt-4*end):baseY+95
     if(py<baseY+86&&v!==2){
       box(px-4,py+5,9,baseY+88-py,ink);box(px-2,py+5,5,baseY+87-py,fur)
     }
     box(px-5,py,11,9,ink);box(px-4,py+1,9,5,pal.b)
     for(let k=-3;k<=3;k+=3)box(px+k,py+1,1,2,pal.c)
   }
   if(v===0||v===5){
     box(x-21,y-2,42,4,ink);for(const a of [-32,25]){box(x+a,y+15,8,18,ink);box(x+a+2,y+18,4,11,color)}
   }
   if(v===1||v===4){
     const hat=y-Math.round(4*punch+3*bounce)
     box(x-15,hat,31,9,color);box(x-20,hat+7,41,4,ink);box(x-5,hat-6,10,6,color)
   }
   if(v===2){box(x-24,y+6,17,7,color);box(x-19,y+2,7,15,color);box(x-17,y+7,4,4,light)}
   if(v===3){
     // Grom's shades: drop slightly with an unimpressed sideways glare when someone goes off-key!
     const glareDrop=hasClash&&!reduced?4:0
     for(const a of [-20,4]){
       if(glareDrop){
         box(x+a+2,y+22,12,4,'#ffffff')
         box(x+a+3,y+23,4,3,ink)
       }
       box(x+a,y+23+glareDrop,17,12,ink)
       box(x+a+2,y+24+glareDrop,13,2,color)
       if(performing&&pulse>.35&&!glareDrop)box(x+a+4,y+26,3,4,light)
     }
   }
   box(center-1,baseY+94,3,20,ink);box(center-6,baseY+88,13,13,ink);box(center-4,baseY+89,9,8,'#9599a1')
   for(let k=0;k<3;k++)box(center-4,baseY+91+2*k,9,1,'#434653')
   box(center-2,baseY+102,5,2,event?color:pal.b)
   // Razor-sharp pixel-art syllable speech bubble
   if(event&&event.syllable&&age<Math.min(0.42,event.len)&&!reduced){
     const by=Math.max(baseY+2,y-19-Math.round(age*10))
     drawBubble(center,by,event.syllable,color)
   }
   if(!on)box(center-40,baseY,80,114,'#10111c80')
 }
 return {box,drawSinger}
}

export function stage(el,moonX=238){
 const c=el.getContext('2d')
 const {box,drawSinger}=makeHelpers(c)
 const lights=[]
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
     if(i%32===16){
       lights.push([i,y+4])
       box(i,y,2,5,ink);box(i-1,y+4,4,4,'#ffbd64');box(i,y+5,2,3,light)
     }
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
 return function draw(active,enabled,mix,time,t,vowel,beat,reduced,selectedVoice=-1,soloVoice=-1,hasClash=false){
   c.putImageData(bg,0,0)
   const pulse=beat===null||reduced?0:Math.pow(Math.max(0,1-(beat%1)*2.6),2)
   if(reduced)time=0
   if(pulse>.12&&!reduced){
     for(const [lx,ly] of lights){
       box(lx-2,ly-1,6,6,'#ffbd6440')
       box(lx-1,ly,4,4,'#fff0cb99')
     }
   }
   const singingCount=active.filter((e,v)=>e&&mix[v]>0).length
   if(singingCount>=4&&!reduced){
     for(let k=0;k<6;k++){
       const sx=(k*83+Math.floor(time*18))%460+10
       const sy=10+(k*19)%34
       if((Math.floor(time*6)+k)%2===0){box(sx,sy,2,2,light);box(sx-1,sy+1,4,1,'#ffbd6488')}
     }
   }
   for(let v=0;v<6;v++){
     drawSinger(v,40+v*80,0,active,enabled,mix,time,t,vowel,beat,pulse,reduced,selectedVoice,soloVoice,hasClash)
   }
 }
}

// Native 240x240 two-tier alley stage for seamless 9:16 vertical videos
export function verticalStage(el){
 const c=el.getContext('2d')
 const {box,drawSinger}=makeHelpers(c)
 const lights=[]
 function alley2Tier(){
   for(let y=0;y<140;y++)box(0,y,240,1,'hsl('+(235+y*.35)+' 35% '+(12+y*.22)+'%)')
   for(let k=0;k<45;k++)box(k*97%240,k*k*5%78,1,1,'#e9dfaa')
   for(let y=-14;y<=14;y++){const x=Math.round(Math.sqrt(196-y*y));box(120-x,26+y,x*2,1,light)}
   for(let k=0;k<20;k++){
     const x=k*13-4,h=22+(k*19)%30
     for(let j=0;j<h;j+=2){const w=Math.floor(j*.28)%10+2;box(x-w,118-h+j,w*2,6,'#19242e')}
   }
   for(const x of [-18,200]){
     box(x,0,58,240,'#302638')
     for(let y=2;y<236;y+=6)for(let j=0;j<3;j++)box(x+j*18+(y%12),y,16,5,'#443344')
     for(const wy of [14,132]){
       box(x+16,wy,26,24,ink)
       for(let j=0;j<2;j++)for(let i=0;i<2;i++)box(x+18+j*11,wy+2+i*10,9,8,'#bb7652')
     }
   }
   for(let i=0;i<240;i++){
     const y=6+11*Math.sin(Math.PI*i/240)
     box(i,y,1,1,ink)
     if(i%28===14){
       lights.push([i,y+4])
       box(i,y,2,5,ink);box(i-1,y+4,4,4,'#ffbd64');box(i,y+5,2,3,light)
     }
   }
   box(0,118,240,12,'#171b26')
   box(6,118,228,4,'#587377');box(4,122,232,5,ink)
   for(let k=0;k<11;k++)box(14+k*21,112,2,10,'#3b4b54')
   box(0,127,240,113,'#171b26')
   for(let j=0;j<2;j++){
     const x=j*120
     box(x+3,190,114,42,'#284048');box(x,185,120,7,ink);box(x+2,186,116,2,'#587377')
     for(let k=0;k<5;k++)box(x+10+22*k,196,3,31,'#1e3039')
     box(x,232,120,8,'#10141c')
   }
 }
 alley2Tier()
 const bg=c.getImageData(0,0,240,240)
 return function draw(active,enabled,mix,time,t,vowel,beat,reduced){
   c.putImageData(bg,0,0)
   const pulse=beat===null||reduced?0:Math.pow(Math.max(0,1-(beat%1)*2.6),2)
   if(reduced)time=0
   if(pulse>.12&&!reduced){
     for(const [lx,ly] of lights){
       box(lx-2,ly-1,6,6,'#ffbd6444')
       box(lx-1,ly,4,4,'#fff0cb99')
     }
   }
   const singingCount=active.filter((e,v)=>e&&mix[v]>0).length
   if(singingCount>=4&&!reduced){
     for(let k=0;k<5;k++){
       const sx=(k*47+Math.floor(time*14))%210+15
       const sy=14+(k*17)%36
       if((Math.floor(time*6)+k)%2===0){box(sx,sy,2,2,light);box(sx-1,sy+1,4,1,'#ffbd6488')}
     }
   }
   for(let v=0;v<3;v++)drawSinger(v,40+v*80,14,active,enabled,mix,time,t,vowel,beat,pulse,reduced,-1,-1,false)
   for(let v=3;v<6;v++)drawSinger(v,40+(v-3)*80,126,active,enabled,mix,time,t,vowel,beat,pulse,reduced,-1,-1,false)
 }
}
