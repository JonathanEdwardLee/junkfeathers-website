import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://junkfeathers.com',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      customPages: ['https://junkfeathers.com/dumpster-choir/'],
      filter: (page) => !page.includes('/play/')
    })
  ]
});
