import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 記事。URL は /slug.html（移行前と同じ）。下書きの symbols.md_ は拡張子が違うので読まない
const pages = defineCollection({
  loader: glob({ base: './content', pattern: '*.md' }),
  // front matter の決まり。違反するとビルドが失敗する
  schema: z.strictObject({
    title: z.string().min(1),
    slug: z.string().regex(/^[A-Za-z0-9_-]+$/),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/),
    /** 初公開と最終更新（ページには出していない。記録として残す） */
    release: z.string().optional(),
    update: z.string().optional(),
    description: z.string().optional(),
  }),
});

// 記事の末尾の「関連リンク」。ファイル名は記事の slug
const links = defineCollection({ loader: glob({ base: './content/links', pattern: '*.md' }) });

// トップページの下に出す文章（変更履歴）
const home = defineCollection({ loader: glob({ base: './content/home', pattern: '*.md' }) });

// 画面の右下に出す関連書籍（content/books.yaml）。キーは Amazon の ASIN
const books = defineCollection({
  loader: file('./content/books.yaml'),
  schema: z.strictObject({
    title: z.string().min(1),
    intro: z.string().min(1),
    // 表紙の画像。アフィリエイトリンクを作るツール（SiteStripe など）が出した URL を、そのまま書く
    image: z.string().regex(/^https:\/\/m\.media-amazon\.com\/images\/I\/[\w.%+-]+\.jpg$/),
  }),
});

export const collections = { pages, links, home, books };
