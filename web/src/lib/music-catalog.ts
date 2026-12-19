import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Link { id: string; kind: string; url: string; platform: string }
interface Version {
  recordingId: string | null; releaseId: string | null; projectId: string;
  lyricState: string; lyricIds: string[]; destinations: Link[];
  listenChannelIds: string[]; watchChannelIds: string[];
}
interface Song {
  id: string; title: string; writing: string | null; creditStatus: string; eligibility: string;
  recordingIds: string[]; releaseIds: string[]; projectIds: string[]; projectNames: string[];
  versions: Version[]; linkIds: string[];
}
interface Catalog {
  meta: { schemaVersion: string };
  songs: Song[];
  releases: { id: string; title: string }[];
  recordings: { id: string; title: string; artist: string; projectId: string; releaseId: string; status: string }[];
  lyrics: { id: string; state: string; publicEligible: boolean; text: string | null; songId: string; sampleTreatment: string | null }[];
  songLinks: { id: string; songId: string; status: string; url: string }[];
  playerChannels: { id: string; songId: string; recordingId: string | null; songLinkId: string }[];
}

// Build only. The published archive remains the source of identity and permissions.
function build(data: Catalog) {
  if (data.meta.schemaVersion !== 'music-archive-v04.0') throw Error('Review catalog contract');
  const songs = data.songs.filter(s => s.eligibility === 'Yes');
  const conflicts = new Set(data.lyrics.filter(l => l.state === 'conflicted').map(l => l.songId));
  // Do not resolve ambiguous platform identities by title or chronology.
  const review = new Set(['Lost Art', 'Selling Soma', 'Green', 'Red', 'Scones', 'Download',
    "Breathe In (Fred's Song)", 'Hole in the Sky']);
  return songs.map(song => {
    const slug = song.id.slice(5) + '-' + song.title.toLowerCase().normalize('NFKD')
      .replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const archive = '/music/archive/?song=' + song.id;
    const versions = song.versions.flatMap(v => {
      const rec = data.recordings.find(r => r.id === v.recordingId);
      const release = data.releases.find(r => r.id === v.releaseId);
      if (!rec || !release || !song.recordingIds.includes(rec.id) || rec.releaseId !== release.id
        || !song.releaseIds.includes(release.id) || !song.projectIds.includes(rec.projectId)
        || (v.projectId && rec.projectId !== v.projectId)
        || !rec.artist || !song.projectNames.includes(rec.artist)
        || /unresolved|do not link|candidate|linkage pending|item type pending|not confirmed|identity pending/i.test(rec.status)) return [];
      const links = v.destinations.filter(d => d.kind === 'exact' && song.linkIds.includes(d.id)
        && data.songLinks.some(l => l.id === d.id && l.songId === song.id && l.url === d.url && l.status.startsWith('Active'))
        && (/^https:\/\/[a-z0-9-]+\.bandcamp\.com\/track\//.test(d.url)
          || /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}(&|$)/.test(d.url)
          || /^https:\/\/open\.spotify\.com\/track\//.test(d.url)));
      // Multiple videos on one take require separate review before attaching either.
      if (!links.length || links.filter(link => link.platform === 'YouTube').length > 1) return [];
      const titleKey = (name: string) => name.toLowerCase().replace(/[’']/g, '').trim();
      const track = titleKey(rec.title);
      if (track !== titleKey(song.title) && !track.startsWith(titleKey(song.title) + ' (')) return [];
      const lyric = v.lyricState === 'public' && v.lyricIds.length === 1
        ? data.lyrics.find(l => l.id === v.lyricIds[0] && l.songId === song.id && l.state === 'public'
          && l.publicEligible === true && l.text?.trim() && !l.sampleTreatment && !/cover/i.test(song.writing ?? '')) : undefined;
      const player = [...v.listenChannelIds, ...v.watchChannelIds].find(id =>
        data.playerChannels.some(c => c.id === id && c.songId === song.id && c.recordingId === rec.id
          && links.some(l => l.id === c.songLinkId)));
      if (!player) return [];
      return [{ id: rec.id, artist: rec.artist, track: rec.title, release: release.title,
        releaseId: release.id, links, lyrics: lyric?.text, player: archive + '&channel=' + player }];
    });
    const publish = song.creditStatus.startsWith('Founder confirmed') && !conflicts.has(song.id)
      && !review.has(song.title) && versions.length > 0;
    return { id: song.id, title: song.title, projects: song.projectNames, archive, slug,
      writing: publish && song.writing && !/unknown|pending|cover|unresolved|uncertain/i.test(song.writing) ? song.writing : null,
      versions: publish ? versions : [], url: publish ? '/music/songs/' + slug + '/' : archive, publish };
  }).sort((a,b) => a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id, 'en'));
}

export const catalog = build(JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/music-archive/v04/archive.json'), 'utf8')));
export const pages = catalog.filter(song => song.publish);
export const routes = Object.fromEntries(pages.map(song => [song.id, song.url]));
export const jsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
