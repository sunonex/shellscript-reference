// 本文の文章まわりの加工（キー、見出しの id、表、画像）

const keyify = (text: string) => {
  const key = (name: string) => `<kbd>${name}</kbd>`;
  return text
    .replace(/\[(Ctrl|Alt|Shift)\]\+\[([A-Za-z])\]/g, (_, mod: string, k: string) => `${key(mod)}+${key(k)}`)
    .replace(/\b(Ctrl|Alt|Shift)\+([A-Za-z\\]|F\d{1,2})(?![A-Za-z])/g, (_, mod: string, k: string) => `${key(mod)}+${key(k)}`)
    .replace(/\b(Enter|Del|Esc|Tab)(?= ?キー)/g, (_, k: string) => key(k));
};

/**
 * 本文の中のキーの名前（Ctrl+c、[Ctrl]+[v]、Enter キー など）を、キーの形（kbd）にする。
 * コード（pre、code）の中は、そのまま。見た目は CSS
 */
export const markKeys = (html: string) =>
  html
    .split(/(<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>|<kbd\b[\s\S]*?<\/kbd>|<[^>]+>)/)
    .map((part, i) => (i % 2 === 1 ? part : keyify(part)))
    .join('')
    // 実行例の中の「※ …」の行（「※ ここで Ctrl+c を押す。」など）も、キーの形にする
    .replace(/(<span class="t-key">※<\/span>)([^<]*)/g, (_, mark: string, text: string) => mark + keyify(text));

/**
 * 記号だけの見出し（`>` など）は、アンカーが空（id=""、id="-1"）になる。
 * 移行前の Hugo と同じ heading、heading-1 … に置き換える（外から #heading で開かれているかもしれない）
 */
export const fixEmptyHeadingIds = (html: string) => {
  let count = 0;
  return html.replace(/(<h[1-6]\b[^>]*?\sid=")(?:-\d+)?(")/g, (_, before: string, after: string) =>
    `${before}${count++ === 0 ? 'heading' : `heading-${count - 1}`}${after}`,
  );
};

/** 表を、横にはみ出したときだけスクロールする枠で包む。表そのものは、本文の幅いっぱいに広げる */
export const wrapTables = (html: string) => html.replace(/<table\b[\s\S]*?<\/table>/g, (table) => `<div class="table-wrap">${table}</div>`);

/** 画像は、画面に近づいてから読み込む */
export const lazyImages = (html: string) => html.replace(/<img /g, '<img loading="lazy" ');

/**
 * 見出し（h2〜h4）の終わりに、その見出しへのリンク（#）を付ける。マウスを乗せたとき（スマホでは常に薄く）出す。
 * 中身は空で、「#」は CSS が描く（目次や現在位置の文字に混ざらない）。囲みの題名（callout-title）には付けない
 */
export const addHeadingAnchors = (html: string) =>
  html.replace(
    /<h([2-4]) id="([^"]+)">([\s\S]*?)<\/h\1>/g,
    (_, level: string, id: string, text: string) => `<h${level} id="${id}">${text}<a class="anchor" href="#${id}" aria-label="この見出しへのリンク"></a></h${level}>`,
  );

/**
 * 引用の出典。引用の最後の段落が「── 」で始まるとき、その段落を出典（footer）にする。
 * 書き方: 引用の最後に `> ── [ページの題名](URL)`。「──」は見た目（CSS）で付けるので、ここでは外す
 */
export const markQuoteSources = (html: string) =>
  html.replace(/<p>──\s*([\s\S]*?)<\/p>(\s*)<\/blockquote>/g, '<footer class="quote-source">$1</footer>$2</blockquote>');
