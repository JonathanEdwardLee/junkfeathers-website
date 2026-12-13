// The score stays in concert pitch. Apply tape speed only at playback/render time.
export function playbackSong(song,fx,round=0,ramp=false){
  const speed=ramp ? .8+.2*Math.min(7,round)/7 : 1
  return {...song,bpm:Math.round(song.bpm*speed*(fx?.slow ? .88 : 1))}
}
export const playbackNote=(note,fx)=>fx?.slow?{...note,n:note.n-2}:note
