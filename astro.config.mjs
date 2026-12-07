import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  site: 'https://calmbrainco.pages.dev',
  trailingSlash: 'always',
  compressHTML: true,
  integrations: [
    {
      // Fails the build if an em-dash reaches dist/ (Chris's rule: never an
      // em-dash, anywhere). See scripts/check-no-emdash.mjs.
      name: 'check-no-emdash',
      hooks: {
        'astro:build:done': () => {
          execFileSync(process.execPath, [fileURLToPath(new URL('./scripts/check-no-emdash.mjs', import.meta.url))], { stdio: 'inherit' });
        },
      },
    },
    sitemap({
      changefreq: undefined,
      priority: undefined,
      serialize(item) {
        // Google ignores priority/changefreq; keep the file minimal and honest.
        return item;
      },
    }),
  ],
});
