import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const { url } = JSON.parse(readFileSync(new URL('./site.config.json', import.meta.url), 'utf8'));
const site = url || undefined;

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: site ? [sitemap()] : [],
});
