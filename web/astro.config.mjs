import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Record substantive page edits only. Omit unknown dates and never use build time.
const modified = new Map([
  ['/', '2026-12-14'],
  ['/music/', '2026-12-19'],
  ['/music/archive/', '2026-12-19'],
  ['/music/songs/', '2026-12-19'],
  ['/about/', '2026-12-14'],
  ['/contact/', '2026-12-14'],
  ['/dumpster-choir/', '2026-12-14'],
  ['/guitar-practice/', '2026-12-14'],
  ['/tech/', '2026-12-14'],
  ['/orpheus-deck/', '2026-12-14'],
  ['/orpheus-deck/guide/', '2026-12-14'],
]);
export default defineConfig({
  site: 'https://junkfeathers.com',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/play/'),
      serialize(item) {
        const date = modified.get(new URL(item.url).pathname);
        if (date) item.lastmod = date;
        return item;
      }
    })
  ]
});
