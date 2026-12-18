import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { basePath, siteOrigin } from './src/lib/site.mjs';

export default defineConfig({
  site: siteOrigin,
  base: basePath,
  // URL は移行前と同じ /awk.html の形（Hugo の uglyURLs）。ページごとに .html のファイルを作る
  build: {
    format: 'file',
    // CSS は HTML に埋め込み、読み込みの待ち時間をなくす
    inlineStylesheets: 'always',
  },
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  markdown: {
    // 引用符などの自動変換はしない（本文を md のとおりに出力する）
    processor: satteri({ features: { smartPunctuation: false } }),
  },
});
