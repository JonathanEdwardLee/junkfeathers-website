import type { AppGuideConfig, AppSupportConfig } from './appGuide';
import { ORPHEUS_PLAY_STORE_URL } from './appShowcase';

export const orpheusDeckGuide: AppGuideConfig = {
  appId: 'orpheus-deck',
  appName: 'ORPHEUS DECK',
  statusStrip: 'ORPHEUS DECK 2.0 // GUIDE',
  pageTitle: 'Orpheus Deck 2.0 Guide — Recording, O-FX, Projects & Troubleshooting',
  metaDescription:
    'Record and overdub in Orpheus Deck 2.0 for Android. Set up Chronos, bounce tracks, export WAV files for REAPER and compare Free with Pro.',
  heading: 'ORPHEUS DECK GUIDE',
  lead:
    'Record your first take, build up layers and move the song into a desktop DAW. Screenshots from versions 1.3 and 1.5 show earlier controls. The steps and feature list cover 2.0.',
  showcaseLink: { label: 'ORPHEUS DECK', href: '/orpheus-deck/' },
  supportLink: { label: 'CONTACT', href: '/orpheus-deck/support/' },
  storeAction: {
    label: 'GOOGLE PLAY',
    href: ORPHEUS_PLAY_STORE_URL,
    analyticsEvent: 'orpheus_get_click',
  },
  sections: [
    {
      id: 'start-here',
      navLabel: 'START HERE',
      heading: 'START HERE',
      state: 'active',
      lead: 'The short path from an empty deck to a four-track recording.',
      entries: [
        {
          id: 'what-is-orpheus-deck',
          question: 'What is Orpheus Deck?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Orpheus Deck is a retro four-track Android recorder for musicians, songwriters, and audio creatives. It is built for getting an idea down quickly without turning recording into a complicated studio session.',
            },
          ],
        },
        {
          id: 'create-a-project',
          question: 'How do I create a project?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Open PROJECT MGMT and choose NEW PROJECT. Use VIEW PROJECTS to reopen or rename a song. A project keeps the recordings and settings for that song together.',
            },
          ],
        },
        {
          id: 'record-my-first-track',
          question: 'How do I record my first track?',
          blocks: [
            {
              kind: 'steps',
              items: [
                'Open PROJECT MGMT and choose NEW PROJECT, or open an existing project.',
                'Choose the track you want to record.',
                'Tap A to arm just that track.',
                'Press REC and play. If Count In is enabled, wait for the count to finish before you begin.',
                'Press STOP when you are finished.',
                'Play it back and adjust the track volume.',
              ],
            },
          ],
        },
        {
          id: 'record-multiple-tracks',
          question: 'How do I record multiple tracks or overdub?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Plug in wired headphones. Press STOP twice to return to the start. Leave the first take unmuted, tap A on a different track and press REC. Play along with the first take, then press STOP and listen to both tracks.',
            },
          ],
        },
        {
          id: 'play-back-and-balance',
          question: 'How do I play back and balance a recording?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                "Use each track's volume control to set the balance. MUTE hides a track from playback without deleting it. SOLO lets you hear a track by itself.",
            },
          ],
        },
      ],
    },
    {
      id: 'recording',
      navLabel: 'RECORDING',
      heading: 'RECORDING',
      state: 'active',
      lead: 'Four mono tracks, deck controls, recording levels, and timing.',
      entries: [
        {
          id: 'input-filter',
          question: 'What do the rumble filter and input limiter do?',
          blocks: [
            { kind: 'paragraph', text: 'In SETTINGS, 80 HZ RUMBLE HPF reduces low thumps and room rumble. Compare it on and off for bass or kick drum. SAFE INPUT LIMITER catches sudden peaks. Set INPUT TRIM for the loudest passage first.' },
          ],
        },
        {
          id: 'tape-scrub',
          question: 'How do I find the start of a phrase?',
          blocks: [
            { kind: 'paragraph', text: 'Tap the dial above the reels to jump, then drag across it to hear the tape move. For a closer view, zoom in EDIT and drag SCROLL. Switch off TAPE SCRUB SOUND in SETTINGS for silent seeking.' },
          ],
        },
        {
          id: 'arm-mute-solo-fx',
          question: 'How do ARM, MUTE, SOLO, and FX work?',
          blocks: [
            {
              kind: 'list',
              items: [
                'ARM — chooses the track that will record.',
                'MUTE — silences the track without deleting it.',
                'SOLO — lets you hear that track by itself.',
                "FX — opens the track's available O-FX tools.",
              ],
            },
          ],
        },
        {
          id: 'recording-format',
          question: 'What format does Orpheus record?',
          blocks: [
            {
              kind: 'paragraph',
              text: 'Orpheus Deck 2.0 records one mono track at a time at 48 kHz in 32-bit float WAV. You can layer four tracks. Export depth is a separate setting.',
            },
          ],
        },
        {
          id: 'recording-levels',
          question: 'How do I set recording and playback levels?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Start with INPUT TRIM at 0 dB in SETTINGS. Press REC and play the loudest part. Watch IN in the header. If CLIP lights, step back or lower INPUT TRIM. Its range is −12 to +12 dB. Use track volume to balance playback after recording.',
            },
          ],
        },
        {
          id: 'headphones-for-overdubbing',
          question: 'Should I use headphones when overdubbing?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Use wired headphones to keep playback out of the microphone. Bluetooth adds delay. To hear yourself during a take, start HEADPHONE MONITOR at 0% and raise it gradually with headphones connected. Build 77 mutes direct monitoring when it detects no wired or USB headphone output.',
            },
          ],
        },
        {
          id: 'wrong-microphone-or-timing',
          question: 'What if Orpheus uses the wrong microphone, or the timing feels off?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Choose MIC SOURCE in SETTINGS. With your recording setup connected, run the latency test and record a short part against the click. Listen back before tracking the full song.',
            },
          ],
        },
      ],
    },
    {
      id: 'o-fx',
      navLabel: 'O-FX',
      heading: 'O-FX',
      state: 'active',
      lead: "Orpheus Deck's family of focused audio tools.",
      entries: [
        {
          id: 'what-is-o-fx',
          question: 'Find an O-FX tool',
          blocks: [
            { kind: 'paragraph', text: 'Choose a track, open O-FX, and pick a tool. Press PLAY and turn the tool’s POWER on to hear your changes. Start with one effect so you can hear what it does. Pro controls can be previewed without changing the sound.' },
            {
              "kind": "links",
              "items": [
                {
                  "label": "CHRONOS / METRONOME",
                  "href": "#chronos-o-fx"
                },
                {
                  "label": "LEVEL",
                  "href": "#level-limit"
                },
                {
                  "label": "TONE & AUTO EQ",
                  "href": "#tone-auto-eq-tool"
                },
                {
                  "label": "PAN & AUTO PAN",
                  "href": "#pan-auto-pan-tool"
                },
                {
                  "label": "SPACE",
                  "href": "#space-echo-tool"
                },
                {
                  "label": "ECHO",
                  "href": "#echo-delay-tool"
                },
                {
                  "label": "PITCH & VOICES",
                  "href": "#pitch-voices-tool"
                },
                {
                  "label": "LOFI",
                  "href": "#lofi-bloom-tool"
                },
                {
                  "label": "EDIT / CUT",
                  "href": "#edit"
                },
                {
                  "label": "AUTO CUT",
                  "href": "#edit-auto-cut"
                }
              ]
            }
          ],
        },
      ],
      groups: [
        {
          id: 'chronos-o-fx',
          heading: 'CHRONOS METRONOME',
          state: 'active',
          lead: 'Every Chronos control is free in 2.0. Tap CLICK to toggle the metronome or hold CLICK to open Chronos.',
          entries: [
            {
              id: 'advanced-metronome-free',
              question: 'How do I set tempo, meter and a count-in?',
              blocks: [
                {
                  kind: 'list',
                  items: [
                    'Set BPM with the slider, tap the number or use TAP to match your playing.',
                    'Choose 4/4, 3/4, 6/8, 5/4 or 7/8. COUNT plays one bar before recording.',
                    'Set SOUND for the pulse and ACCENT for beat one. Hold the beat dots to adjust volume.',
                  ],
                },
                {
                  kind: 'image',
                  src: '/media/orpheus/screens/OrpheusDeck_1_3_05_Chronos_OFX.jpg',
                  alt: 'Orpheus Deck 1.3 Advanced Metronome interface labeled CHRONOS O-FX in the app',
                  caption: 'Chronos in version 1.3 · all meters are free in 2.0',
                  width: 1080,
                  height: 2104,
                },
              ],
            },
            {
              id: 'advanced-metronome-pro',
              question: 'Do I need Pro for Groove or Polyrhythm?',
              blocks: [
                {
                  kind: 'list',
                  items: [
                    'No. Use GROOVE to add swing. POLYRHYTHM places 2, 3, 4, 5 or 7 even pulses across one bar.',
                    'Try 4/4 with three counter-pulses. Pick a distinct POLY SOUND and tap the beat picture until you see Polyrhythm Orbit.',
                  ],
                },
              ],
            },
          ],
        },
        {
          id: 'level-limit',
          heading: 'LEVEL',
          state: 'active',
          lead: 'Set gain and peak ceiling on the selected track for free.',
          entries: [
            {
              id: 'how-do-i-use-level',
              question: 'How do I use LEVEL?',
              blocks: [
                {
                  kind: 'paragraph',
                  text:
                    'Open O-FX on a track and choose LEVEL. Play the loudest section, turn POWER on and adjust GAIN. Lower CEILING to hold back peaks. Toggle POWER to compare at playback.',
                },
                {
                  kind: 'image',
                  src: '/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-level-gain-ceiling.webp',
                  alt: 'Orpheus Deck 1.5 LEVEL gain and peak ceiling',
                  caption: 'LEVEL gain and peak ceiling',
                  width: 788,
                  height: 1536,
                },
              ],
            },
            {
              id: 'what-does-gain-do',
              question: 'What does GAIN do?',
              blocks: [
                {
                  kind: 'paragraph',
                  text: 'GAIN adjusts the level of this track. Listen with the other tracks playing to check the balance.',
                },
              ],
            },
            {
              id: 'how-does-limit-work',
              question: 'How does CEILING work?',
              blocks: [
                {
                  kind: 'paragraph',
                  text: 'CEILING controls peaks on this track. The separate MASTER MIX ceiling applies to the combined export.',
                },
              ],
            },
            {
              id: 'free-peak-master-choices',
              question: 'Which Peak Master choices are available for free?',
              blocks: [{ kind: 'list', items: ['-3 dB', '-2 dB', '-1 dB', '-0.5 dB'] }],
            },
          ],
        },
        {
          "id": "tone-auto-eq-tool",
          "heading": "TONE & AUTO EQ",
          "state": "active",
          "entries": [
            {
              "id": "tone-auto-eq",
              "question": "How do TONE and Auto EQ work?",
              "blocks": [
                {
                  "kind": "paragraph",
                  "text": "TONE is free. Use low cut, scoop and high cut to shape the selected track. Auto EQ analyzes the sound on your phone and cuts harshness. Tap Auto EQ again to restore the previous TONE settings."
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-tone-eq.webp",
                  "alt": "Orpheus Deck 1.5 TONE equalizer and Auto EQ",
                  "width": 788,
                  "height": 1536,
                  "caption": "TONE equalizer and Auto EQ"
                }
              ]
            }
          ]
        },
        {
          "id": "pan-auto-pan-tool",
          "heading": "PAN & AUTO PAN",
          "state": "active",
          "entries": [
            {
              "id": "pan-auto-pan",
              "question": "How do I place or move a track in stereo?",
              "blocks": [
                {
                  "kind": "paragraph",
                  "text": "PAN is Pro. Move the track left or right, or enable Auto Pan to sweep in time with the tape. Set SPEED and DEPTH to control the sweep. With depth at zero, the manual position holds."
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-pan-auto-pan.webp",
                  "alt": "Orpheus Deck 1.5 PAN and Auto Pan",
                  "width": 788,
                  "height": 1536,
                  "caption": "PAN and Auto Pan"
                }
              ]
            }
          ]
        },
        {
          "id": "space-echo-tool",
          "heading": "SPACE",
          "state": "active",
          "entries": [
            {
              "id": "space-echo",
              "question": "How do I add reverb with SPACE?",
              "blocks": [
                {
                  "kind": "paragraph",
                  "text": "SPACE is free. Try Room for a close sound, Plate for a brighter sound, or Hall for a deeper space. PRE-DELAY sets the wait before reverb starts, DECAY sets how long it rings, and MIX sets how much you hear. Start with a low MIX and raise it while the track plays."
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-space-hall-reverb.webp",
                  "alt": "Orpheus Deck 1.5 SPACE Hall reverb",
                  "width": 788,
                  "height": 1536,
                  "caption": "SPACE Hall reverb"
                }
              ]
            }
          ]
        },
        {
          "id": "echo-delay-tool",
          "heading": "ECHO",
          "state": "active",
          "entries": [
            {
              "id": "echo-delay",
              "question": "How do I add repeats with ECHO?",
              "blocks": [
                {
                  "kind": "paragraph",
                  "text": "ECHO is a Pro delay. Set TIME for the gap between repeats, or use SYNC to follow quarter, eighth, or sixteenth notes. Ping Pong alternates the repeats between left and right. When SPACE is on, the repeats also pass through its reverb."
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-echo-ping-pong.webp",
                  "alt": "Orpheus Deck 1.5 ECHO ping-pong delay",
                  "width": 788,
                  "height": 1536,
                  "caption": "ECHO ping-pong delay"
                }
              ]
            }
          ]
        },
        {
          "id": "pitch-voices-tool",
          "heading": "PITCH & VOICES",
          "state": "active",
          "entries": [
            {
              "id": "pitch-voices",
              "question": "How can I shift a track or add voices?",
              "blocks": [
                {
                  "kind": "paragraph",
                  "text": "Pro PITCH shifts up or down one octave. MIX blends the shifted and original sound. Enable up to three independent voices, each with its own MIX, PITCH and SPREAD. New voices start off and do not follow the main pitch setting."
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-pitch-voices.webp",
                  "alt": "Orpheus Deck 1.5 PITCH and its three additional voices",
                  "width": 788,
                  "height": 1536,
                  "caption": "PITCH and its three additional voices"
                }
              ]
            }
          ]
        },
        {
          "id": "lofi-bloom-tool",
          "heading": "LOFI",
          "state": "active",
          "entries": [
            {
              "id": "lofi-bloom",
              "question": "What does LOFI do?",
              "blocks": [
                {
                  "kind": "paragraph",
                  "text": "Pro LOFI colors one track. BLOOM adds a rising pitch trail, WOBBLE adds tape movement, BITCRUSH reduces resolution and DUST adds a texture that fades with the take. MIX blends from the original at 0% to the processed sound at 100%. A dash shows the older blend is still active. Older projects can retain their saved BASS sound until you move BLOOM."
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-lofi-texture.webp",
                  "alt": "Orpheus Deck 1.5 LOFI texture controls",
                  "width": 788,
                  "height": 1536,
                  "caption": "LOFI texture controls"
                },
                {
                  "kind": "image",
                  "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-lofi-mix.webp",
                  "alt": "Orpheus Deck 1.5 LOFI wet and dry MIX fader",
                  "width": 788,
                  "height": 1536,
                  "caption": "LOFI wet and dry MIX fader"
                }
              ]
            }
          ]
        },
      ],
    },
    {
      id: 'edit',
      navLabel: 'EDIT',
      heading: 'EDIT',
      state: 'active',
      lead: 'Browse waveforms for free; Pro unlocks non-destructive CUT.',
      entries: [
        {
          id: 'how-do-i-edit-a-recording',
          question: 'What can I do in EDIT?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'EDIT provides waveform browsing with ZOOM and SCROLL. Pro unlocks CUT for non-destructive edit decisions.',
            },
            {
              kind: 'image',
              src: '/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-edit-cut-auto-cut.webp',
                  alt: 'Orpheus Deck 1.5 EDIT with CUT and AUTO CUT',
                  caption: 'EDIT with CUT and AUTO CUT',
                  width: 788,
                  height: 1536,
            },
          ],
        },
        {
          "id": "edit-auto-cut",
          "question": "How do I use AUTO CUT?",
          "blocks": [
            {
              "kind": "paragraph",
              "text": "In Pro EDIT, set START and END, then tap APPLY. RATE controls how often the track ducks (half, quarter, or eighth notes). WIDTH controls the length of each dip, and DEPTH ranges from no reduction to silence. Older projects keep their saved timing until you change RATE or WIDTH. EDIT POWER bypasses CUT and AUTO CUT while preserving the source audio."
            },
            {
              "kind": "image",
              "src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-edit-cut-auto-cut.webp",
              "alt": "Orpheus Deck 1.5 EDIT with CUT and AUTO CUT",
              "width": 788,
              "height": 1536,
              "caption": "EDIT with CUT and AUTO CUT"
            }
          ]
        },
        {
          id: 'how-do-i-make-a-cut',
          question: 'How does CUT work?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'CUT is a Pro feature. Cuts are stored as metadata instead of changing the original recorded audio. You can make multiple cuts; each cut becomes a silent gap and does not ripple later audio earlier.',
            },
          ],
        },
        {
          id: 'does-edit-change-my-original-recording',
          question: 'Does EDIT change my original recording?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'EDIT keeps the original recording. Turn EDIT POWER off to compare playback without CUT or AUTO CUT. Turn it on again to hear the saved edits.',
            },
          ],
        },
        {
          id: 'how-do-i-undo-a-cut',
          question: 'How do I undo or clear cuts?',
          blocks: [
            {
              kind: 'list',
              items: [
                'UNDO CUT reverses the latest cut.',
                'CLEAR CUTS removes the current edit decisions.',
                'EDIT POWER bypasses or reapplies the current cut layout.',
              ],
            },
          ],
        },
        {
          id: 'how-does-undo-rec-work',
          question: 'What does UNDO REC restore?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'One-level UNDO REC restores the prior recording or clip state together with its prior cut layout.',
            },
          ],
        },
        {
          id: 'edit-end-limitation',
          question: 'Can CUT land exactly at the end of a recording?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'You can set the end marker at the end of the recording. Play through the boundary to check where the silence begins.',
            },
          ],
        },
      ],
    },
    {
      id: 'files-projects',
      navLabel: 'FILES / PROJECTS',
      heading: 'FILES / PROJECTS',
      state: 'active',
      lead: 'Where songs live, how audio is stored, and what each export choice does.',
      entries: [
        {
          id: 'bounce-four-to-one',
          question: 'How do I record a fifth part when all four tracks are full?',
          blocks: [
            { kind: 'steps', items: [
              'Export any takes you want to keep separately and save copies outside the app. A bounce replaces the working tracks.',
              'Play the section and check balance, mute, solo and O-FX. BOUNCE 4-TO-1 prints the audible mix to one mono track.',
              'Stop playback. Only when the mix is ready, open EXPORT and select BOUNCE 4-TO-1.',
              'Listen to Track 1. Tracks 2–4 are cleared for new takes. Arm Track 2 to record the next layer.',
            ] },
          ],
        },
        {
          id: 'wav-depth',
          question: 'Which WAV depth should I use?',
          blocks: [
            { kind: 'paragraph', text: 'In SETTINGS under EXPORT, choose EXPORT WAV DEPTH. Use 16-BIT for smaller listening copies, 24-BIT for a desktop mix or 32-BIT F to retain float headroom in compatible software. Some phone players cannot open float files.' },
          ],
        },
        {
          id: 'reaper-export',
          question: 'How do I move individual tracks into REAPER?',
          blocks: [
            { kind: 'steps', items: [
              'Choose 24-BIT for a typical mix session. With Pro, stop the transport and choose EXPORT ALL TRACKS to write one WAV per recorded track.',
              'For one part on the free deck, solo the track and export a RAW MIX. Repeat for each part. Switch off effects you want to recreate in REAPER.',
              'Transfer the WAVs to your computer. Drag them into REAPER on separate tracks at the same starting position. Check the first downbeat and the timing of any late entrances before mixing.',
              'Use a RAW MIX as a reference. Mute the reference while listening to the separate tracks so you do not double the mix.',
            ] },
          ],
        },
        {
          id: 'project-backup',
          question: 'Will my songs survive uninstalling the app?',
          blocks: [
            { kind: 'paragraph', text: 'Uninstalling can remove local projects. Before you uninstall or switch phones, export the mixes and separate takes you need, copy them off the device and play the copies. WAV files preserve audio but do not restore editable project settings.' },
          ],
        },
        {
          id: 'how-do-i-manage-projects',
          question: 'How do I manage projects?',
          blocks: [
            { kind: 'paragraph', text: 'In PROJECT MGMT, choose NEW PROJECT for a fresh tape or VIEW PROJECTS to open, rename or delete a song.' },
          ],
        },
        {
          id: 'where-are-my-recordings',
          question: 'Where are my recordings?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Orpheus is local-first. Projects and recordings stay on the device unless you intentionally export or share them. Orpheus does not automatically upload your recordings.',
            },
          ],
        },
        {
          id: 'what-audio-format-does-orpheus-use',
          question: 'What audio format does Orpheus use?',
          blocks: [
            {
              kind: 'paragraph',
              text: 'New takes use 48 kHz, 32-bit float WAV. Changing export depth leaves the recorded takes alone.',
            },
          ],
        },
        {
          id: 'what-can-i-import',
          question: 'Can I import a WAV file?',
          blocks: [{ kind: 'paragraph', text: 'Yes. Import WAV is a Pro feature.' }],
        },
        {
          "id": "export-share",
          "question": "How do I share an export?",
          "blocks": [
            {
              "kind": "paragraph",
              "text": "Check the exported WAV filename, then use the Android share sheet to send a copy to another app. Listen to the export before sharing when stereo effects or edits are active."
            }
          ]
        },
        {
          id: 'what-can-i-export',
          question: 'What can I export?',
          blocks: [
            {
              kind: 'list',
              items: [
                'Raw Mix — Free',
                'Master Mix — Free',
                'Export All Tracks — Pro',
              ],
            },
            {
              kind: 'paragraph',
              text:
                'Raw Mix renders the track balance and active effects. Master Mix also applies the selected peak ceiling during export. Listen back to the WAV before sharing, especially when stereo effects or edits are active.',
            },
            {
              kind: 'image',
              src: '/media/orpheus/screens/OrpheusDeck_1_3_08_Files_Export.jpg',
              alt: 'Orpheus Deck 1.3 Files and Export choices',
              caption: 'Files and Export choices',
              width: 1080,
              height: 2104,
            },
          ],
        },
      ],
    },
    {
      id: 'free-pro',
      navLabel: 'FREE + PRO',
      heading: 'FREE + PRO',
      state: 'active',
      lead: 'The free four-track deck and the optional Pro additions.',
      entries: [
        {
          id: 'lifetime',
          question: 'Can I use Orpheus Deck without a subscription?',
          blocks: [
            { kind: 'paragraph', text: 'Yes. Keep recording and exporting mixes for free, or buy a one-time Lifetime unlock instead of paying monthly. Google Play shows the current price for your region. Manage Pro in SETTINGS.' },
          ],
        },
        {
          id: 'do-i-need-pro-to-record',
          question: 'Do I need Pro to record?',
          blocks: [
            { kind: 'paragraph', text: 'You can record and overdub four tracks, use LEVEL, TONE, Auto EQ and SPACE, and export a mix for free.' },
          ],
        },
        {
          id: 'what-is-included-free',
          question: 'What is included for Free?',
          blocks: [
            {
              kind: 'list',
              items: [
                'Four tracks with 48 kHz, 32-bit float recording, input controls and live metering',
                'Tape scrubbing, headphone monitoring and BOUNCE 4-TO-1',
                'LEVEL, TONE, Auto EQ, and SPACE reverb',
                'Raw Mix export',
                'Master Mix export',
                'EDIT waveform browsing with ZOOM and SCROLL',
                'All Chronos meters, Groove, Polyrhythm, sounds and count-in',
              ],
            },
          ],
        },
        {
          id: 'what-does-orpheus-pro-add',
          question: 'What does Orpheus Pro add?',
          blocks: [
            {
              kind: 'list',
              items: [
                'Import WAV',
                'Export All Tracks',
                'Track-name templates',
                'Non-destructive EDIT CUT and AUTO CUT',
                'PAN and Auto Pan, ECHO, PITCH voices, and LOFI with BLOOM and MIX',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'privacy-using-the-app',
      navLabel: 'PRIVACY / USING THE APP',
      heading: 'PRIVACY / USING THE APP',
      state: 'active',
      lead: 'What Orpheus Deck does and does not do with app and recording data.',
      entries: [
        {
          id: 'does-orpheus-contain-ads',
          question: 'Does Orpheus Deck contain ads?',
          blocks: [{ kind: 'paragraph', text: 'No. There are no ads.' }],
        },
        {
          id: 'do-i-need-an-account',
          question: 'Do I need an account to use Orpheus Deck?',
          blocks: [{ kind: 'paragraph', text: 'You can record locally without a Junkfeathers account. Google Play handles Pro purchases and subscriptions.' }],
        },
        {
          id: 'does-orpheus-upload-my-recordings',
          question: 'Does Orpheus upload my recordings?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Projects and recordings are local-first. Orpheus does not automatically upload your recordings.',
            },
          ],
        },
        {
          id: 'does-orpheus-track-me',
          question: 'Does Orpheus Deck collect or share my data?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Recording is local to your device. For information about permissions, purchases and data handling, see the app privacy policy.',
            },
            {
              kind: 'links',
              items: [
                { label: 'ORPHEUS DECK PRIVACY POLICY', href: '/orpheus-deck-privacy-policy/' },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'troubleshooting',
      navLabel: 'TROUBLESHOOTING',
      heading: 'TROUBLESHOOTING',
      state: 'active',
      lead: 'Check these first when the deck is not doing what you expect.',
      entries: [
        {
          id: 'rec-no-take',
          question: 'Why does REC do nothing?',
          blocks: [
            { kind: 'paragraph', text: 'Tap A on exactly one track. Confirm microphone permission and check MIC SOURCE in SETTINGS. If COUNT is on, wait one bar for recording to begin.' },
          ],
        },
        {
          id: 'silent-effect',
          question: 'Why can I move an effect control without hearing a change?',
          blocks: [
            { kind: 'paragraph', text: 'Play a recorded track and check the effect POWER button. You can preview the controls for PAN, ECHO, PITCH and LOFI for free. Their audio processing requires Pro. LEVEL, TONE and SPACE work on the free deck.' },
          ],
        },
        {
          id: 'orpheus-cant-hear-my-microphone',
          question: "Why can't Orpheus hear my microphone?",
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Check the Android microphone permission, then open SETTINGS and confirm the intended microphone is selected.',
            },
          ],
        },
        {
          id: 'i-cant-hear-playback',
          question: "Why can't I hear playback?",
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Check phone or headphone volume, track volume, MUTE and SOLO state, and the active output path. If the problem continues, report the project type and what you expected to hear.',
            },
            {
              kind: 'links',
              items: [{ label: 'REPORT IT', href: '/orpheus-deck/support/' }],
            },
          ],
        },
        {
          id: 'my-recording-feels-early-or-late',
          question: 'Why does my recording feel early or late?',
          blocks: [
            { kind: 'paragraph', text: 'Open SETTINGS and review the latency adjustment.' },
          ],
        },
        {
          id: 'cut-is-not-available',
          question: 'Why is CUT not available?',
          blocks: [{ kind: 'paragraph', text: 'Non-destructive EDIT CUT is a Pro feature.' }],
        },
        {
          id: 'master-mix-playback-different',
          question: 'Why does the Master Mix export differ from deck playback?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Master Mix applies the selected peak ceiling during export. It is an export render, not a permanent mastered playback mode.',
            },
          ],
        },
      ],
    },
    {
      id: 'support',
      navLabel: 'SUPPORT',
      heading: 'SUPPORT',
      state: 'active',
      lead: 'If the answer is not here, tell me directly.',
      entries: [
        {
          id: 'how-do-i-contact-junkfeathers',
          question: 'How do I contact Junkfeathers about Orpheus Deck?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                'Open the Orpheus Deck support channel. Report a bug, ask a question, or just say hi — it all goes to the same secure channel.',
            },
            {
              kind: 'links',
              items: [{ label: 'ORPHEUS DECK SUPPORT', href: '/orpheus-deck/support/' }],
            },
          ],
        },
      ],
    },
    {
      id: 'about-junkfeathers',
      navLabel: 'ABOUT JUNKFEATHERS',
      heading: 'ABOUT JUNKFEATHERS',
      state: 'active',
      entries: [
        {
          id: 'who-makes-orpheus-deck',
          question: 'Who makes Orpheus Deck?',
          blocks: [
            {
              kind: 'paragraph',
              text:
                "Orpheus Deck is made by Junkfeathers Tech — strange music technology built with a musician's point of view.",
            },
            {
              kind: 'links',
              items: [
                { label: 'JUNKFEATHERS TECH', href: '/tech/' },
                {
                  label: 'JUNKFEATHERS TECH ON YOUTUBE',
                  href: 'https://www.youtube.com/@JunkfeathersTech',
                  external: true,
                },
                { label: 'MUSIC ARCHIVE', href: '/music/archive/' },
              ],
            },
          ],
        },
      ],
    },
  ],
};

export const orpheusDeckSupport: AppSupportConfig = {
  appId: 'orpheus-deck',
  appName: 'ORPHEUS DECK',
  statusStrip: 'ORPHEUS DECK // SUPPORT',
  pageTitle: 'Orpheus Deck Support — Report a Bug, Ask a Question, Say Hi',
  metaDescription:
    'Contact Junkfeathers about Orpheus Deck. Report a bug, ask a question about recording or O-FX, or just say hi through the secure Junkfeathers contact channel.',
  heading: 'ORPHEUS DECK SUPPORT',
  lead:
    'Bugs, questions, or just hello — all of it is welcome here, and all of it reaches me through the same secure Junkfeathers channel.',
  intentsHeading: 'WHAT YOU CAN WRITE ABOUT',
  intents: [
    {
      id: 'report-a-bug',
      label: 'REPORT A BUG',
      summary: 'Something behaved wrong, stopped, or sounded broken.',
      hints: [
        'What you were doing when it happened.',
        'What you expected to hear, and what happened instead.',
        'Your Android version and phone model, if you know them.',
      ],
    },
    {
      id: 'ask-a-question',
      label: 'ASK A QUESTION',
      summary: 'You want to know how something works.',
      hints: [
        'Which part of the deck you are asking about.',
        'What you are trying to record or finish.',
      ],
    },
    {
      id: 'say-hi',
      label: 'SAY HI',
      summary: 'Feedback, an idea, or a song you made with the deck.',
      hints: ['Anything you want to tell me.'],
    },
  ],
  contactActionLabel: 'OPEN CONTACT CHANNEL',
  channelNote:
    'One channel handles all of it. Put the reason at the top of your message and it lands in the right place.',
  subscriptionNote:
    'Sending a message does not subscribe you to updates. Subscribing is a separate, clearly marked choice.',
  guideLink: { label: 'ORPHEUS DECK GUIDE', href: '/orpheus-deck/guide/' },
  showcaseLink: { label: 'ORPHEUS DECK', href: '/orpheus-deck/' },
  privacyLink: { label: 'PRIVACY POLICY', href: '/orpheus-deck-privacy-policy/' },
  storeAction: {
    label: 'GOOGLE PLAY',
    href: ORPHEUS_PLAY_STORE_URL,
    analyticsEvent: 'orpheus_get_click',
  },
};
