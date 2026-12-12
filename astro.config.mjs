import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://profile.sakirashker.com',
  output: 'static',
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
