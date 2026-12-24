// Site biodiverbrasil.com.br. Regras de separação do bot no README.md.
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://biodiverbrasil.com.br',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  image: {
    // D10: as fotos do catálogo (CC) são baixadas e otimizadas no build.
    domains: ['inaturalist-open-data.s3.amazonaws.com', 'static.inaturalist.org', 'upload.wikimedia.org', 'thumb.wikimedia.org', 'raw.githubusercontent.com'], // raw: fotos editadas, em dados/fotos/
  },
  integrations: [sitemap({ filter: (p) => !p.includes('/404') })],
});
