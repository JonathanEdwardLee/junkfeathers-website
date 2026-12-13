// The score stays in concert pitch. Apply tape speed only at playback/render time.
export function playbackSong(song,fx){
  return {...song,bpm:Math.round(song.bpm*(fx?.slow ? .88 : 1))}
}
export const playbackNote=(note,fx)=>fx?.slow?{...note,n:note.n-2}:note
