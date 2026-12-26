// ビルド結果 (dist/) を md と照合する。Astro の変換処理は使わずに調べる。
//   - 移行前の URL（scripts/legacy-urls.txt）が、すべて出力されている
//   - 移行前の見出しのアンカー（scripts/legacy-anchors.json）が、すべて残っている
//   - 記事の md ごとにページがあり、題名・見出し・本文・目次・関連リンクが載っている
//   - 記事のすべてがトップページの目次に載り、サイトマップにも載っている
//   - サイト内のリンクと画像、ページ内のリンク（#見出し）が切れていない
//   - 外部リンクは新しいタブで開く
//   - JavaScript は、画面の切り替えと Google Analytics だけ（検索ページだけ、検索用のスクリプトが 1 つ）
//   - 検索（Pagefind）: search.html と pagefind/ の配信物がある。検索ページは noindex でサイトマップに入れず、読み込む先は自分のサイトの pagefind/ だけ。記事に検索のスクリプトはない
//   - 構造化データ（JSON-LD）は記事ページだけに1つあり、題名・日付・URL が md と合っている
//   - 外部の CSS、フォント、スクリプトを読み込んでいない
//   - 依存パッケージのバージョンが固定されている
//   - 404 ページがある
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { decode } from '../src/lib/entities.mjs';
import { basePath, indexGroups, ownOrigin, siteName, siteUrl } from '../src/lib/site.mjs';

const problems = [];
const report = (where, message) => problems.push(`${where}: ${message}`);

const stripTags = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<\/?[a-zA-Z][^>]*>/g, '');
// 空白や記号の違いを無視し、文字と数字だけを比べる
const letters = (s) => decode(s).normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');

/** サイトの URL が指すファイルの、dist/ の中の場所 */
const fileOf = (url) => {
  const path = decodeURIComponent(new URL(decode(url), siteUrl).pathname).slice(basePath.length + 1);
  return path === '' || path.endsWith('/') ? `${path}index.html` : path;
};

/** md の本文を、ページに順に現れるはずの文字列の並びにする */
function expectedChunks(body) {
  const chunks = [];
  // 奇数番目はコードブロック。中の < > はタグではないのでそのまま比べる
  body.split(/^[ \t]*(?:```|~~~).*$/m).forEach((part, i) => {
    let text = part;
    if (i % 2 === 0) {
      // インラインコードの中の < > はタグではないので、先に文字参照にしておく
      const code = part.replace(/(`+)(.+?)\1/g, (_, __, c) => c.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
      text = stripTags(code)
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // 画像
        .replace(/\]\((?:[^()]|\([^()]*\))*\)/g, ']') // リンク先
        .replace(/^\s*\[[^\]^]+\]:\s.*$/gm, '') // 参照リンクの定義
        .replace(/^\s*(?:(?:>|[-*+])\s+)*\d+[.)]\s/gm, ''); // 番号付きリストの番号
    }
    chunks.push(...text.split('\n').map(letters).filter(Boolean));
  });
  return chunks;
}

/** md を、front matter と本文に分ける */
function readMarkdown(path) {
  const raw = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const [, head = '', body] = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) ?? [];
  if (body === undefined) return { meta: {}, body: raw };
  return { meta: parse(head) ?? {}, body };
}

const read = (file) => readFileSync(join('dist', file), 'utf8');
const htmlFiles = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.html')).map((f) => f.replaceAll('\\', '/'));

// 移行前の URL
const legacy = readFileSync('scripts/legacy-urls.txt', 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
for (const file of legacy) if (!existsSync(join('dist', file))) report(file, '移行前の URL が出力されていない');

// 移行前の見出しのアンカー
const legacyAnchors = JSON.parse(readFileSync('scripts/legacy-anchors.json', 'utf8'));
const idsOf = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decode(m[1]).normalize('NFC')));
for (const [file, ids] of Object.entries(legacyAnchors)) {
  if (!existsSync(join('dist', file))) continue;
  const now = idsOf(read(file));
  for (const id of ids) if (!now.has(id.normalize('NFC'))) report(file, `移行前のアンカーがない: #${id}`);
}

// 記事
const mdFiles = readdirSync('content').filter((f) => f.endsWith('.md'));
const slugs = [];
const indexHtml = read('index.html');
const sitemap = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => fileOf(m[1])));

for (const file of mdFiles) {
  const { meta, body } = readMarkdown(join('content', file));
  const slug = file.replace(/\.md$/, '');
  slugs.push(slug);
  if (meta.slug !== slug) report(file, `slug がファイル名と違う: ${meta.slug}`);
  const page = `${slug}.html`;
  if (!existsSync(join('dist', page))) {
    report(file, `ページがない: ${page}`);
    continue;
  }
  const html = read(page);
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
  if (title !== `${meta.title} | ${siteName}`) report(file, `title が違う: ${title}`);
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => letters(stripTags(m[1])));
  if (h1s.length !== 1 || h1s[0] !== letters(meta.title)) report(file, 'h1 が1つではない、または題名と違う');

  const article = html.match(/<article class="post">([\s\S]*?)<\/article>/)?.[1] ?? '';
  const text = letters(stripTags(article));
  let from = 0;
  for (const chunk of expectedChunks(body)) {
    const at = text.indexOf(chunk, from);
    if (at < 0) {
      report(file, `本文がない: ${chunk.slice(0, 40)}`);
      break;
    }
    from = at + chunk.length;
  }

  // 構造化データ（JSON-LD）。題名・日付・URL が md と合っている
  try {
    const [entry, crumbList] = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '')['@graph'];
    const pageUrl = `${siteUrl}/${page}`;
    const published = String(meta.release ?? meta.date.slice(0, 10));
    const wantedData = [slug === 'about' ? 'AboutPage' : 'TechArticle', meta.title, pageUrl, published, String(meta.update ?? published)];
    const shownData = [entry['@type'], entry.headline, entry.url, entry.datePublished, entry.dateModified];
    if (JSON.stringify(wantedData) !== JSON.stringify(shownData)) report(file, `構造化データが md と違う: 期待 ${wantedData} / 表示 ${shownData}`);
    if (!entry.description || !entry.author?.name) report(file, '構造化データに、説明文か作者がない');
    if (!existsSync(join('dist', fileOf(entry.image)))) report(file, '構造化データの画像がない');
    const wantedCrumbs = [[1, siteName, `${siteUrl}/`], [2, meta.title, pageUrl]];
    if (JSON.stringify(crumbList.itemListElement.map((c) => [c.position, c.name, c.item])) !== JSON.stringify(wantedCrumbs)) report(file, '構造化データのパンくずが違う');
  } catch (error) {
    report(file, `構造化データがない、または読めない: ${error.message}`);
  }

  // 注意書きと補足の囲み。md の「【注意】【補足】【参考】」の見出しと「注意!」の引用の数だけ、囲み（callout）ができている
  const wantedCallouts = (body.match(/^#{2,6} (?:【(?:注意|補足|参考)】|(?:注意|補足|参考) )/gm) ?? []).length + (body.match(/^> (?:注意[!！]?|(?:補足|参考)[!！])\s*$/gm) ?? []).length;
  const shownCallouts = (html.match(/<blockquote class="callout (?!download)/g) ?? []).length;
  if (wantedCallouts !== shownCallouts) report(file, `注意書き・補足の囲みの数が合わない: md ${wantedCallouts} / 表示 ${shownCallouts}`);

  // 目次は、本文の h2 と h3 と同じ並び
  const headings = [...article.split('<footer class="post-end">')[0].matchAll(/<h([23])\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => `${m[1]}#${m[2]}`);
  const toc = html.match(/<nav class="toc"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  const tocItems = [...toc.matchAll(/<li class="depth-(\d)"><a href="#([^"]+)"/g)].map((m) => `${m[1]}#${m[2]}`);
  if (JSON.stringify(headings) !== JSON.stringify(tocItems)) report(file, '目次が本文の見出しと合わない');

  // コードブロックには、すべてタブ（figcaption）が付いている
  const codeBlocks = (article.match(/<pre\b/g) ?? []).length;
  const codeTabs = (article.match(/<figure class="code"><figcaption><span>[^<]+<\/span><\/figcaption><pre\b/g) ?? []).length;
  if (codeBlocks !== codeTabs) report(file, `コードのタブが足りない: ブロック ${codeBlocks} / タブ ${codeTabs}`);

  // 関連書籍（content/books.yaml）。書いてある本が、すべてアソシエイトのリンクで出ている
  const booksYaml = parse(readFileSync('content/books.yaml', 'utf8'));
  const wanted = Object.keys(booksYaml);
  const shownBooks = [...html.matchAll(/<a href="https:\/\/www\.amazon\.co\.jp\/dp\/(\w+)\?tag=sunisland-22" target="_blank" rel="sponsored noopener" title="[^"]*">\s*<img src="(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+\.jpg)"/g)].map((m) => m[1]);
  // 表紙の画像は、books.yaml の image（SiteStripe の URL）のとおりに出ている
  for (const m of html.matchAll(/<a href="https:\/\/www\.amazon\.co\.jp\/dp\/(\w+)\?tag=sunisland-22"[^>]*>\s*<img src="([^"]+)"/g)) {
    if (booksYaml[m[1]]?.image !== m[2]) report(file, `表紙の画像が books.yaml と違う: ${m[1]}`);
  }
  // 表紙の画像は Amazon のものなので、自分のサイトに置いていない
  if (existsSync('public/img/books')) report(file, '表紙の画像を自分のサイトに置いている（public/img/books）。Amazon から読み込む決まり');
  // 並びは問わない（Astro が ASIN の順に出す）
  if (JSON.stringify([...wanted].sort()) !== JSON.stringify([...shownBooks].sort())) report(file, `関連書籍が合わない: 期待 ${wanted} / 表示 ${shownBooks}`);
  if (wanted.length && !html.includes('適格販売により収入を得ています')) report(file, 'フッターに、広告の表示がない');

  // 関連リンク
  const linksFile = join('content/links', file);
  if (existsSync(linksFile)) {
    const urls = [...readFileSync(linksFile, 'utf8').matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
    const shown = html.match(/<section class="links"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
    for (const url of urls) if (!shown.includes(`href="${url}"`)) report(file, `関連リンクがない: ${url}`);
  } else if (html.includes('class="links"')) {
    report(file, '関連リンクの md がないのに出ている');
  }

  const sameTab = [...article.matchAll(/<a\s[^>]*>/g)].find(
    ([tag]) => new RegExp(`\\shref="(?!${ownOrigin})https?://`, 'i').test(tag) && !tag.includes('target="_blank"'),
  );
  if (sameTab) report(file, `外部リンクが同じタブで開く: ${sameTab[0].slice(0, 80)}`);

  if (!indexHtml.includes(`href="${basePath}/${page}"`)) report(file, 'トップページの目次にない');
  if (!sitemap.has(page)) report(file, 'サイトマップにない');
}
for (const slug of indexGroups.flatMap((g) => g.slugs)) if (!slugs.includes(slug)) report('site.mjs', `目次にある記事の md がない: ${slug}`);
for (const page of sitemap) if (page !== 'index.html' && !existsSync(join('dist', page))) report('sitemap.xml', `ページがない: ${page}`);

if (!existsSync('dist/404.html')) report('404.html', 'ない');

// 検索（Pagefind）
for (const f of ['search.html', 'pagefind/pagefind.js', 'pagefind/pagefind-entry.json', 'pagefind/pagefind-worker.js', 'pagefind/pagefind-highlight.js']) if (!existsSync(join('dist', f))) report(f, '検索に要るファイルがない');
if (!readdirSync('dist/pagefind', { recursive: true }).some((f) => String(f).endsWith('.pf_index'))) report('pagefind/', '索引がない');
if (!readdirSync('dist/pagefind').some((f) => f.endsWith('.wasm') || f.endsWith('.pagefind'))) report('pagefind/', 'WebAssembly がない');
if (existsSync('dist/search.html')) {
  const searchHtml = read('search.html');
  if (!searchHtml.includes('<meta name="robots" content="noindex"')) report('search.html', 'noindex になっていない');
  if (sitemap.has('search.html')) report('sitemap.xml', '検索ページが入っている');
  if (searchHtml.includes('data-pagefind-body')) report('search.html', '検索ページが索引の対象になっている');
  const scriptTag = searchHtml.match(/<script\b[^>]*data-search[^>]*>/)?.[0] ?? '';
  if (!scriptTag.includes(`data-base="${basePath}/pagefind/"`)) report('search.html', '検索用のスクリプトの読み込み先が、自分のサイトの pagefind/ ではない');
}
// 記事と 404 は、検索を索引にしない。索引の対象は記事の本文だけ（検索ページ自身、404、トップページは入れない）
for (const f of ['404.html', 'index.html']) if (read(f).includes('data-pagefind-body')) report(f, '索引の対象になっている');
const pfMeta = JSON.parse(readFileSync('dist/pagefind/pagefind-entry.json', 'utf8'));
const indexedPages = Object.values(pfMeta.languages ?? {}).reduce((n, l) => n + l.page_count, 0);
if (indexedPages !== mdFiles.length) report('pagefind/', `索引の記事数が合わない: 索引 ${indexedPages} / md ${mdFiles.length}`);

// public/ のファイル（Google の確認用 HTML など）はそのまま配信するので、確認しない
const generated = htmlFiles.filter((f) => !existsSync(join('public', f)));
for (const file of generated) {
  const html = read(file);
  // OGP（404 と検索ページは検索に載せないので除く）
  if (file !== '404.html' && file !== 'search.html') {
    const meta = (attr, name) => decode(html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1] ?? '');
    for (const name of ['og:site_name', 'og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:locale', 'og:image:width', 'og:image:height', 'og:image:alt']) {
      if (!meta('property', name)) report(file, `OGP がない: ${name}`);
    }
    for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
      if (!meta('name', name)) report(file, `共有の指定がない: ${name}`);
    }
    const image = meta('property', 'og:image');
    if (image && !existsSync(join('dist', new URL(image).pathname.slice(basePath.length)))) report(file, '共有の画像がない');
    const url = meta('property', 'og:url');
    if (url && !url.startsWith(`${siteUrl}/`)) report(file, `og:url が違う: ${url}`);
  }
  const analytics = /<script data-analytics>[\s\S]*?<\/script>/g;
  if (html.match(analytics)?.length !== 1) report(file, 'Google Analytics が1つではない');
  const theme = /<script data-theme-toggle>[\s\S]*?<\/script>/g;
  if (html.match(theme)?.length !== 1) report(file, '画面の切り替えが1つではない');
  // 現在位置の追従（記事ページだけ。スクロール位置から見出しを決めるので JavaScript が要る）
  const crumbs = /<script data-crumbs>[\s\S]*?<\/script>/g;
  const booksWheel = /<script data-books-wheel>[\s\S]*?<\/script>/g;
  if ((html.match(booksWheel)?.length ?? 0) !== (html.includes('<details class="books"') ? 1 : 0)) report(file, '関連書籍のスクリプトが、関連書籍のあるページに1つだけになっていない');
  const crumbCount = html.match(crumbs)?.length ?? 0;
  if (crumbCount !== (html.includes('class="crumbs"') ? 1 : 0)) report(file, '現在位置のスクリプトが、記事ページに1つだけになっていない');
  const highlight = /<script\b[^>]*data-highlight[^>]*>[\s\S]*?<\/script>/g;
  if ((html.match(highlight)?.length ?? 0) !== (html.includes('class="crumbs"') ? 1 : 0)) report(file, '検索語のハイライトのスクリプトが、記事ページに1つだけになっていない');
  const search = /<script\b[^>]*data-search[^>]*>[\s\S]*?<\/script>/g;
  if ((html.match(search)?.length ?? 0) !== (file === 'search.html' ? 1 : 0)) report(file, '検索のスクリプトが、検索ページに1つだけになっていない');
  // 構造化データは動かないデータなので、記事ページに1つだけ認める
  const jsonLd = /<script type="application\/ld\+json">[\s\S]*?<\/script>/g;
  if ((html.match(jsonLd)?.length ?? 0) !== (html.includes('class="crumbs"') ? 1 : 0)) report(file, '構造化データが、記事ページに1つだけになっていない');
  if (/<script\b/i.test(html.replace(jsonLd, '').replace(analytics, '').replace(theme, '').replace(crumbs, '').replace(booksWheel, '').replace(search, '').replace(highlight, ''))) report(file, 'script タグがある');
  // 軽さを保つための決まり（CSS は HTML に埋め込まれる）
  const external =
    /<link\b[^>]*rel="(?:stylesheet|preconnect|preload)"[^>]*href="(?:https?:)?\/\//i.test(html) ||
    /<script\b[^>]*src="(?:https?:)?\/\//i.test(html) ||
    [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].some((m) => /(?:url\(|@import)\s*["']?(?:https?:)?\/\//i.test(m[1]));
  if (external) report(file, '外部の CSS、フォント、スクリプトを読み込んでいる');
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) report('package.json', `バージョンが固定されていない: ${name} ${version}`);
}

// サイト内のリンクと画像。#見出し があれば、行き先のページにその id があることも確かめる
const broken = new Map();
const idCache = new Map();
for (const file of htmlFiles) {
  const html = read(file);
  for (const [, ref] of html.matchAll(/<(?:a|img|link|source)\b[^>]*?\s(?:href|src)="([^"]*)"/g)) {
    const local = decode(ref).match(new RegExp(`^(?:${ownOrigin}|(?=[/#](?!/)))([^?#]*)(?:\\?[^#]*)?(?:#(.*))?$`));
    if (!local) continue;
    const [, rawPath, fragment] = local;
    if (rawPath.startsWith('/') && !rawPath.startsWith(`${basePath}/`)) { broken.set(ref, [...(broken.get(ref) ?? []), file]); continue; }
    const path = rawPath.startsWith('/') ? rawPath.slice(basePath.length) : rawPath;
    let target = path ? join('dist', decodeURIComponent(path)) : join('dist', file);
    if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
    let missing = !existsSync(target);
    if (!missing && fragment && target.endsWith('.html')) {
      if (!idCache.has(target)) idCache.set(target, idsOf(readFileSync(target, 'utf8')));
      missing = !idCache.get(target).has(decodeURIComponent(fragment).normalize('NFC'));
    }
    if (missing) broken.set(ref, [...(broken.get(ref) ?? []), file]);
  }
}
for (const [ref, files] of broken) report(files[0], `リンク切れ: ${ref}（${files.length}か所）`);

console.log(`記事 ${slugs.length} / HTML ${htmlFiles.length} / 移行前の URL ${legacy.length} / 問題 ${problems.length}`);
if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
