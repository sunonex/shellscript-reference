import { getCollection, type CollectionEntry } from 'astro:content';
import { withBase } from './site.mjs';

export type Page = CollectionEntry<'pages'>;

/** 記事の URL。移行前と同じ /slug.html（basePath 付き） */
export const url = (page: Page) => withBase(`/${page.data.slug}.html`);

/** 全記事。slug と ID（ファイル名）が食い違っていたら、URL が変わるので止める */
export async function getPages(): Promise<Page[]> {
  const pages = await getCollection('pages');
  for (const page of pages) {
    if (page.id !== page.data.slug) throw new Error(`slug とファイル名が違う: ${page.id} / ${page.data.slug}`);
  }
  return pages.sort((a, b) => a.id.localeCompare(b.id));
}
