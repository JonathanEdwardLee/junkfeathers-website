// The score stays in concert pitch. Apply tape speed or rehearsal tempo only at playback/render time.
export function playbackSong(song,fx,speed=1){
  const factor=(fx?.slow ? .88 : 1)*speed
  return {...song,bpm:Math.max(40,Math.round(song.bpm*factor))}
}
export const playbackNote=(note,fx,octave=0)=>{
  const shift=(fx?.slow?-2:0)+(octave*12)
  return shift?{...note,n:note.n+shift}:note
}
