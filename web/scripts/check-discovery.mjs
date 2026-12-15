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
