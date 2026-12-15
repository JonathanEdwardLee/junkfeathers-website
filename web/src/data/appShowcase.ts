export type AppShowcaseSectionId =
  | 'overview'
  | 'watch'
  | 'screens'
  | 'guide'
  | 'history';

export interface AppShowcaseScreenshot {
  src: string;
  alt: string;
  title: string;
  width: number;
  height: number;
}

export interface AppShowcaseVideo {
  id: string;
  title: string;
  description: string;
  youtubeId: string;
  youtubeUrl: string;
  poster: string;
  posterAlt: string;
  posterWidth: number;
  posterHeight: number;
}

export interface AppShowcaseWatch {
  heading: string;
  lead: string;
  videos: AppShowcaseVideo[];
}

export interface AppShowcaseOverviewSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export interface AppShowcaseLink {
  label: string;
  href?: string;
  external?: boolean;
}

export interface AppShowcaseStoreAction {
  label: string;
  href: string;
  /** Existing approved analytics event name, when present. */
  analyticsEvent?: string;
}

export interface AppShowcaseSection {
  id: AppShowcaseSectionId;
  label: string;
  /** When false, control is visible but inert. */
  enabled: boolean;
  /** When set, the control routes to another page instead of switching an in-machine panel. */
  href?: string;
}

export interface AppShowcaseConfig {
  id: string;
  name: string;
  statusStrip: string;
  descriptor: string;
  platform: string;
  freeLabel: string;
  proLabel: string;
  proBenefits: string[];
  overview: {
    paragraphs: string[];
    featuresTitle: string;
    features: string[];
    proLead?: string;
    closing?: string;
    detailSections?: AppShowcaseOverviewSection[];
    closingParagraphs?: string[];
    privacyFacts: string[];
  };
  watch?: AppShowcaseWatch;
  storeAction: AppShowcaseStoreAction;
  links: AppShowcaseLink[];
  sections: AppShowcaseSection[];
  screenshots: AppShowcaseScreenshot[];
  returnLink?: AppShowcaseLink;
}

export const ORPHEUS_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.junkfeathers.orpheusdeck&hl=en_US';

export const orpheusDeckShowcase: AppShowcaseConfig = {
  id: 'orpheus-deck',
  name: 'ORPHEUS DECK',
  statusStrip: 'ANDROID // V2.0 // NOW LIVE ON GOOGLE PLAY',
  descriptor: 'Pocket 4-track cassette-style Android DAW with native low-latency audio, full FX suite, and WAV export.',
  platform: 'Android',
  freeLabel: 'FREE TO TRY',
  proLabel: 'ORPHEUS PRO ($3.33/MO OR $14.99 LIFETIME)',
  proBenefits: [
    'Non-destructive EDIT with CUT and AUTO CUT',
    'PAN + Auto Pan, ECHO, 4-voice PITCH, and LOFI (Bloom / Wobble / Bitcrush / Dust)',
    'Import WAV and one-tap all-track WAV export',
    'Track name templates',
  ],
  overview: {
    paragraphs: [
      'Orpheus Deck 2.0 is now live on Google Play — a pocket 4-track cassette-style DAW built on a native low-latency Android audio engine for songwriters, musicians, and audio creatives who want to capture ideas before they disappear.',
      'Think of it as a musical sketchbook: fast enough to catch a riff before you forget it, focused enough to stay out of your way, and familiar enough to feel like an old cassette machine brought into your phone.',
      'Record riffs, melodies, vocals, harmonies, demos, practice parts, sound experiments, and rough song sketches across four tracks. Arm, mute, solo, overdub, shape your mix with built-in FX, edit non-destructively, and export WAV files when you are ready to take an idea further.',
    ],
    featuresTitle: 'BUILT FOR MAKING MUSIC',
    features: [
      'Four tracks of 48 kHz, 32-bit float audio with low-latency overdubbing',
      'Retro cassette-inspired interface',
      'Track arm, mute, solo, and volume controls',
      'Waveform display and precision positioning',
      'Free LEVEL, TONE + Auto EQ, and SPACE Reverb',
      'Full FX suite with PAN + Auto Pan, ECHO, 4-voice PITCH, and LOFI (Bloom / Wobble / Bitcrush / Dust)',
      'Non-destructive EDIT with CUT and AUTO CUT',
      'Free Chronos metronome with all five meters, Groove, Polyrhythm and a one-bar count-in',
      'Project save and load, tape scrubbing and free 4-to-1 bounce',
      'Input trim, rumble filter, limiter, live meter and headphone monitoring',
      '16-bit, 24-bit or 32-bit float WAV mixes and Pro all-track export',
      'No ads — recordings and projects stay local unless you choose to export or share them',
    ],
    proLead: 'Free to try with core 4-track recording, LEVEL, TONE + Auto EQ, SPACE Reverb, and WAV export. Unlock Orpheus Pro for $3.33/mo or $14.99 one-time Lifetime to add:',
    detailSections: [
      {
        heading: 'EDIT WITHOUT DESTROYING THE TAPE',
        paragraphs: [
          "Orpheus Deck's EDIT machine lets you make multiple non-destructive cuts while keeping the rest of the recording aligned. Use AUTO CUT to duck a selected range in time with the project. Bypass, undo, or clear cuts while preserving the original recording.",
        ],
      },
      {
        heading: 'A MUSICAL MACHINE, NOT A STUDIO MENU',
        paragraphs: [
          'Orpheus is intentionally designed around a small set of connected music-making machines rather than a screen full of traditional DAW controls.',
          'Record first. Experiment with the built-in tools. Export when you want to continue somewhere else.',
        ],
      },
      {
        heading: 'RECORDING AND LATENCY',
        paragraphs: [
          "Phone recording hardware varies. Orpheus uses a native low-latency audio engine, but headphones and Android devices can still introduce different amounts of monitoring and overdub latency.",
          'For the best overdubbing experience:',
        ],
        items: [
          'Use wired headphones.',
          'Avoid Bluetooth headphones while overdubbing because Bluetooth adds significant delay.',
          "Use Orpheus's latency tools when needed.",
          'For larger productions, export your WAV files and continue in your DAW.',
        ],
      },
    ],
    closingParagraphs: [
      'Orpheus Deck is a creative sketchbook, not a sterile studio.',
      'Capture the idea. Keep playing. Let a few beautiful imperfections become part of the song.',
    ],
    privacyFacts: [],
  },
  watch: {
    heading: 'WATCH ORPHEUS 1.3',
    lead: 'Load a privacy-enhanced YouTube player only when you choose. Playback never starts automatically.',
    videos: [
      {
        id: 'four-track-demo',
        title: 'Four-Track Acoustic Demo + LEVEL O-FX',
        description: 'Hear the four-track “demo. hi” acoustic-guitar project and LEVEL workflow.',
        youtubeId: '4vVAtSphLz8',
        youtubeUrl: 'https://www.youtube.com/watch?v=4vVAtSphLz8',
        poster: '/media/orpheus/posters/OrpheusDeck_1_3_Thumbnail_Demo_1920x1080.jpg',
        posterAlt: 'Orpheus Deck 1.3 four-track acoustic demo video thumbnail',
        posterWidth: 1920,
        posterHeight: 1080,
      },
      {
        id: 'master-mix-export',
        title: 'Master Mix Export to WAV',
        description: 'See the Orpheus Deck 1.3 Master Mix export workflow.',
        youtubeId: 'xQChjuiTo94',
        youtubeUrl: 'https://youtu.be/xQChjuiTo94',
        poster: '/media/orpheus/posters/OrpheusDeck_1_3_Thumbnail_Export_1920x1080.jpg',
        posterAlt: 'Orpheus Deck 1.3 Master Mix export video thumbnail',
        posterWidth: 1920,
        posterHeight: 1080,
      },
    ],
  },
  storeAction: {
    label: 'GET ON GOOGLE PLAY',
    href: ORPHEUS_PLAY_STORE_URL,
    analyticsEvent: 'orpheus_get_click',
  },
  links: [
    { label: 'PRIVACY', href: '/orpheus-deck-privacy-policy/' },
    { label: 'CONTACT', href: '/orpheus-deck/support/' },
  ],
  sections: [
    { id: 'overview', label: 'OVERVIEW', enabled: true },
    { id: 'watch', label: 'WATCH', enabled: true },
    { id: 'screens', label: 'SCREENS', enabled: true },
    { id: 'guide', label: 'GUIDE', enabled: true, href: '/orpheus-deck/guide/' },
    { id: 'history', label: 'HISTORY', enabled: false },
  ],
  screenshots: [
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-level-gain-ceiling.webp", "alt": "Orpheus Deck 1.5 LEVEL gain and peak ceiling", "title": "LEVEL gain and peak ceiling", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-tone-eq.webp", "alt": "Orpheus Deck 1.5 TONE equalizer and Auto EQ", "title": "TONE equalizer and Auto EQ", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-pan-auto-pan.webp", "alt": "Orpheus Deck 1.5 PAN and Auto Pan", "title": "PAN and Auto Pan", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-space-hall-reverb.webp", "alt": "Orpheus Deck 1.5 SPACE Hall reverb", "title": "SPACE Hall reverb", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-echo-ping-pong.webp", "alt": "Orpheus Deck 1.5 ECHO ping-pong delay", "title": "ECHO ping-pong delay", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-pitch-voices.webp", "alt": "Orpheus Deck 1.5 PITCH and its three additional voices", "title": "PITCH and its three additional voices", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-lofi-texture.webp", "alt": "Orpheus Deck 1.5 LOFI texture controls", "title": "LOFI texture controls", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-lofi-mix.webp", "alt": "Orpheus Deck 1.5 LOFI wet and dry MIX fader", "title": "LOFI wet and dry MIX fader", "width": 788, "height": 1536},
    {"src": "/media/orpheus/build69/orpheus-deck-v1.5-build69-fx-edit-cut-auto-cut.webp", "alt": "Orpheus Deck 1.5 EDIT with CUT and AUTO CUT", "title": "EDIT with CUT and AUTO CUT", "width": 788, "height": 1536},

    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_02_MainDeck.jpg',
      alt: 'Orpheus Deck 1.3 main four-track deck with recorded waveforms',
      title: 'Main Deck',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_03_MainDeck_Recording.jpg',
      alt: 'Orpheus Deck 1.3 main deck while recording a track',
      title: 'Recording',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_04_FourTrack_Sketch.jpg',
      alt: 'Orpheus Deck 1.3 four-track sketch with four acoustic-guitar tracks',
      title: 'Four-Track Sketch',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_05_Chronos_OFX.jpg',
      alt: 'Orpheus Deck 1.3 Advanced Metronome interface labeled CHRONOS O-FX in the app',
      title: 'Chronos · version 1.3',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_06_Level_Limit.jpg',
      alt: 'Orpheus Deck 1.3 LEVEL controls for gain and peak ceiling',
      title: 'LEVEL',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_07_Edit.jpg',
      alt: 'Orpheus Deck 1.3 EDIT waveform interface',
      title: 'EDIT',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_08_Files_Export.jpg',
      alt: 'Orpheus Deck 1.3 Files and Export choices',
      title: 'Export',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_01_Opening.jpg',
      alt: 'Orpheus Deck 1.3 opening screen',
      title: 'Opening',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_09_Project_Management.jpg',
      alt: 'Orpheus Deck 1.3 project management screen',
      title: 'Project Management',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_10_Guide.jpg',
      alt: 'Orpheus Deck 1.3 in-app Guide screen',
      title: 'Guide',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_11_Settings.jpg',
      alt: 'Orpheus Deck 1.3 Settings screen',
      title: 'Settings',
      width: 1080,
      height: 2104,
    },
    {
      src: '/media/orpheus/screens/OrpheusDeck_1_3_12_Pro.jpg',
      alt: 'Orpheus Deck 1.3 Pro feature screen',
      title: 'Pro · version 1.3',
      width: 1080,
      height: 2104,
    },
  ],
  returnLink: {
    label: 'RETURN TO TECH',
    href: '/tech/',
  },
};
