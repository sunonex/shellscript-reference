import type { APIRoute } from 'astro';
import { getPages, url } from '../lib/pages';
import { withBase } from '../lib/site.mjs';
import { escapeXml, xmlResponse } from '../lib/xml';

/** 検索エンジンに知らせるページの一覧。URL は移行前の sitemap.xml と同じ（トップは /index.html） */
export const GET: APIRoute = async ({ site }) => {
  const entry = (path: string, lastmod?: string) =>
    `<url><loc>${escapeXml(new URL(path, site).href)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
  const pages = await getPages();
  const entries = [entry(withBase('/index.html')), ...pages.map((page) => entry(url(page), page.data.date))];

  return xmlResponse(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`);
};
