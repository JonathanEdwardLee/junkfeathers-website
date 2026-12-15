import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
const directory = read('llms.txt');
const sitemap = read('sitemap-0.xml');
const origin = 'https://junkfeathers.com';
assert.ok(directory.startsWith('# Junkfeathers'));
assert.ok(!sitemap.includes(origin + '/play/'));
const routes = Array.from(directory.matchAll(/\]\((https:\/\/junkfeathers\.com\/[^)]+)\)/g), m => new URL(m[1]).pathname);
assert.ok(routes.length >= 9);
const apps = new Map([
  ['/orpheus-deck/', 'SoftwareApplication'],
  ['/guitar-practice/', 'WebApplication'],
  ['/dumpster-choir/', 'WebApplication'],
]);
for (const path of apps.keys()) assert.ok(routes.includes(path), path);
for (const path of ['/', '/tech/', ...routes]) {
  const html = read(path.slice(1) + 'index.html');
  const url = origin + path;
  assert.ok(sitemap.includes('<loc>' + url + '</loc>'), url);
  for (const link of ['/about/', '/contact/', '/privacy/']) {
    assert.ok(html.includes('href="' + link + '"'), path + ' missing ' + link);
  }
  const nodes = Array.from(html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    m => JSON.parse(m[1])).flatMap(data => data['@graph'] ?? [data]);
  const publisher = nodes.find(node => node['@type'] === 'Organization');
  assert.equal(publisher?.['@id'], origin + '/#publisher', path);
  if (apps.has(path)) {
    const app = nodes.find(node => node['@type'] === apps.get(path));
    assert.equal(app?.['@id'], url + '#app', path);
    assert.equal(app.publisher['@id'], publisher['@id']);
  }
}
console.log('Verified product identities, directory, sitemap and navigation.');

const deck = read('orpheus-deck/index.html');
const guide = read('orpheus-deck/guide/index.html');
for (const page of [deck, guide]) {
  assert.ok(page.includes('32-bit float'));
  assert.doesNotMatch(page, /48 kHz PCM16|Additional Advanced Metronome time signatures|What does Pro add to the Advanced Metronome/);
}
assert.ok(deck.includes('Free vs. Pro'));
for (const feature of ['BOUNCE 4-TO-1', 'EXPORT WAV DEPTH', 'Every Chronos control is free', 'REAPER']) {
  assert.ok(guide.includes(feature), feature);
}
assert.ok(read('dumpster-choir/index.html').includes('three-part harmony'));
assert.ok(read('guitar-practice/index.html').includes('alternate picking for 15 minutes'));
console.log('Verified 2.0 guide, comparison and practice lessons.');

const markdown = read('home.md');
assert.ok(markdown.startsWith('# Junkfeathers'));
for (const path of apps.keys()) assert.ok(markdown.includes(origin + path));
assert.ok(read('index.html').includes('list_junkfeathers_music_tools'));
assert.ok(read('index.html').includes('href="/home.md"'));
assert.ok(read('about/index.html').includes('learn harmony with digital raccoons'));
assert.ok(read('.htaccess').includes('RewriteRule ^$ home.md'));
assert.ok(read('robots.txt').includes('Content-Signal: search=yes, ai-input=yes'));
assert.ok(read('index.html').split('</head>')[0].includes('name="msvalidate.01"'));
