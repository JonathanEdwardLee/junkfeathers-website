// node --test web/tests/choir.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {gesture,articulation} from '../public/dumpster-choir/stage.js'
import {starters,chord,events} from '../public/dumpster-choir/music.js'
import {buildFromStarter,encodeShare,decodeShare} from '../public/dumpster-choir/storage.js'
import {parseMidi,phrase} from '../public/dumpster-choir/midi-import.js'
import {playbackSong,playbackNote} from '../public/dumpster-choir/transport.js'
test('v2.1 and compact links preserve all starters, manual voices and unicode',()=>{
  for(const preset of starters){
    const s=buildFromStarter(preset)
    assert.deepEqual(decodeShare(encodeShare(s)),s)
    assert.ok(encodeShare(s).length<500)
    s.title='🎵 <choir>'
    s.parts[1].manual[1]=[36,-1,90,...Array(29).fill(0)]
    s.locked[2]=true
    assert.deepEqual(decodeShare(encodeShare(s)),s)
    assert.deepEqual(decodeShare(Buffer.from(JSON.stringify(s)).toString('base64url')),s)
    assert.throws(()=>decodeShare(encodeShare(s).slice(0,-5)))
  }
})
test('true suspended tones',()=>{
  const s={key:0,scale:'Major'}
  assert.deepEqual(chord(s,2,'sus2').pc,[4,6,11])
  assert.deepEqual(chord(s,3,'sus4').pc,[5,10,0])
})
test('MIDI channels, tempo, running status, rests, holds and truncation',()=>{
  const bytes=[0,255,81,3,7,161,32,0,144,60,80,96,60,0,48,145,64,90,48,129,64,0,0,255,47,0]
  const file=Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,0,96,77,84,114,107,0,0,0,bytes.length,...bytes])
  const m=parseMidi(file.buffer)
  assert.equal(m.bpm,120)
  assert.equal(m.tracks.length,2)
  assert.deepEqual(phrase(m.tracks[0].events,0).line.slice(0,4),[60,-1,0,0])
  assert.equal(phrase(m.tracks[1].events,1).line[3],64)
  assert.throws(()=>parseMidi(file.slice(0,-1)))
})
test('practice and tape leave written tempo and pitch intact',()=>{
  const s={bpm:100},fx={slow:true}
  assert.equal(playbackSong(s,fx).bpm,88)
  assert.equal(playbackNote({n:62},fx).n,60)
  assert.equal(playbackSong(s,null).bpm,100)
  const song=buildFromStarter(starters[0])
  song.bed=200
  assert.equal(decodeShare(encodeShare(song)).bed,200)
  assert.equal(s.bpm,100)
})

test('singer gestures follow phrase boundaries and local pitch jumps',()=>{
 const s=buildFromStarter(starters[0])
 s.parts[0].lead=[60,-1,72,0,64,...Array(27).fill(0)]
 const [a,b,c]=events(s,s.parts[0]).filter(e=>e.v===0)
 assert.equal(a.phraseStart,true)
 assert.equal(a.phraseEnd,false)
 assert.equal(gesture(b,b.t).leap,1)
 assert.equal(c.interval,0)
 assert.equal(articulation(c,c.t+c.len),0)
})
