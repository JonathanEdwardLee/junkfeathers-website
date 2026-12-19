import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const source = readFileSync('src/components/AnalyticsConsent.astro', 'utf8')
  .split('<script>')[1].split('</script>')[0].replace('import.meta.env.PROD', 'true');
function mount(choice, hostname = 'junkfeathers.com', search = '?utm_source=youtube&utm_medium=social&utm_campaign=music_test&token=private') {
  const listeners = {};
  const node = { setAttribute() {}, addEventListener() {}, dataset: {}, focus() {} };
  const document = {
    querySelector: selector => selector.startsWith('script') ? null : node,
    addEventListener: (name, fn) => { listeners[name] = fn; },
    createElement: () => node, head: { append() {} }, referrer: '',
  };
  const location = new URL('https://' + hostname + '/music/' + search + '#s=private');
  const window = { location, localStorage: { getItem: () => choice } };
  class Element {
    constructor(host) { this.hostname = host; this.dataset = { analyticsSong: 'SONG-0001', analyticsEvent: 'support_lab_click' }; }
    closest() { return this; }
  }
  runInNewContext(stripTypeScriptTypes(source), { document, window, URL, URLSearchParams, Element, CustomEvent, location });
  return {
    intent: (eventName, detail) => listeners['jf:analytics-intent'](new CustomEvent('jf:analytics-intent', { detail: { eventName, ...detail } })),
    click: host => listeners.click({ target: new Element(host) }),
    commands: () => Array.from(window.dataLayer ?? [], args => [...args]),
  };
}

test('silent without production consent', () => {
  for (const app of [mount(null), mount('denied'), mount('granted', 'localhost')]) {
    app.intent('choir_play');
    app.click('ko-fi.com');
    assert.deepEqual(app.commands(), []);
  }
});

test('campaign attribution and bounded event details', () => {
  const app = mount('granted');
  app.intent('choir_export', { format: 'stems', title: 'private' });
  app.intent('choir_export', { format: 'private' });
  app.intent('music_song_open', { songId: 'private' });
  app.intent('constructor');
  app.click('ko-fi.com');
  app.click('junkfeathers.bandcamp.com');
  const commands = app.commands();
  const url = commands.find(c => c[0] === 'config')[2].page_location;
  assert.equal(url, 'https://junkfeathers.com/music/?utm_source=youtube&utm_medium=social&utm_campaign=music_test');
  assert.ok(!JSON.stringify(commands).includes('private'));
  const events = commands.filter(c => c[0] === 'event');
  assert.deepEqual(events.map(c => c[1]), ['page_view', 'youtube_landing', 'choir_export', 'music_song_open', 'support_lab_click', 'music_outbound_click']);
  assert.equal(events[2][2].export_format, 'stems');
  assert.equal(events.at(-1)[2].song_id, 'SONG-0001');
  assert.equal(events.at(-1)[2].destination_type, 'bandcamp');
});

test('other campaigns and custom interactions', () => {
  const app = mount('granted', 'junkfeathers.com', '?utm_source=facebook');
  const names = ['choir_play', 'choir_share_copy', 'choir_share_prompt', 'gdm_practice_start', 'gdm_practice_complete',
    'music_archive_enter', 'music_archive_search', 'music_listen_open', 'music_watch_open', 'music_lyrics_open', 'orpheus_get_click'];
  for (const name of names) app.intent(name);
  assert.deepEqual(app.commands().filter(c => c[0] === 'event').map(c => c[1]), ['page_view', ...names]);
});
