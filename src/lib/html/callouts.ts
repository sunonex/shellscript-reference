// 注意・補足・参考の囲み、ダウンロード、「※」の注記
import { existsSync, statSync } from 'node:fs';

/**
 * 見出しの書き方を「補足 - 題名」「参考 - 題名」にそろえたとき、移行前から使われていたアンカー（URL の # 以降）が変わったもの。
 * 新しい id → 移行前の id。見出しに、移行前の id の目印（見えない span）を添えて、古いリンクが今も同じ場所を指すようにする
 */
const legacyCalloutIds: Record<string, string> = {
  '参考---一時的に変数を設定': '参考-一時的に変数を設定',
  '補足---awk-に関して': '補足awk-に関して',
  '参考----セミコロン-に関して': '参考--セミコロン-に関して',
  '参考---数値比較条件に関して': '参考-数値比較条件に関して',
  '参考---引数とオプション': '参考-引数とオプション',
};
const aliasOf = (id: string) => (legacyCalloutIds[id] ? `<span class="alias" id="${legacyCalloutIds[id]}"></span>` : '');

/** 囲みの色の種類。注意は橙色（warn）、参考は ref、補足は info */
const variantOf = (kind?: string) => (kind === '注意' ? 'warn' : kind === '参考' ? 'ref' : 'info');

/** 引用の先頭の「注意!」「補足!」「参考!」だけの段落を、種類の札だけの帯にする（「注意」は「!」なしでもよい） */
const noticeQuotes = (html: string) =>
  html.replace(/<blockquote>(\s*)<p>(?:(注意)[!！]?|(補足|参考)[!！])<\/p>/g, (_, space: string, warn?: string, kind?: string) => {
    const label = warn ?? kind;
    return `<blockquote class="callout ${variantOf(label)}">${space}<p class="callout-title"><span class="callout-kind">${label}</span></p>`;
  });

/** ダウンロードの見出し（見出しがファイルへのリンクで、直後に引用が続くもの）を、ファイルとして保存できる囲みにする */
const downloadHeadings = (html: string) =>
  html.replace(
    /<h([2-6]) id="([^"]*)"><a href="(\.\/[^"]+\.txt)">([^<]*)<\/a><\/h\1>(\s*)<blockquote>/g,
    (_, level: string, id: string, href: string, text: string, space: string) => {
      const name = href.split('/').pop()?.replace(/\.txt$/, '') ?? '';
      const file = `public/${href.replace(/^\.\//, '')}`;
      const size = existsSync(file) ? ` (${Math.max(1, Math.round(statSync(file).size / 1024))} KB)` : '';
      return `<blockquote class="callout download">${space}<h${level} class="callout-title" id="${id}">${text}</h${level}>\n<p class="download-button"><a href="${href}" download="${name}">${name} をダウンロードする${size}</a></p>`;
    },
  );

/**
 * 「【補足】題名」「【注意】題名」「【参考】題名」「補足 - 題名」などの見出しを、囲みの題名にする。
 * 直後が引用ならその引用を、そうでなければ次の同じ階層以上の見出しの手前までを、囲みにする。
 * 題名は、元の見出しの階層（h3 など）と id を引き継ぐ（目次と移行前のアンカーが残る）
 */
const headingSections = (html: string) => {
  const heading = /<h([2-6]) id="([^"]*)">(?:【(注意|補足|参考)】|(注意|補足|参考)\s+(?:-\s+)?)\s*([\s\S]*?)<\/h\1>/g;
  let out = '';
  let last = 0;
  for (let m = heading.exec(html); m; m = heading.exec(html)) {
    const [whole, level, id, bracket, plainKind, text] = m;
    const kind = bracket ?? plainKind;
    const after = m.index + whole.length;
    const rest = html.slice(after);
    const title = `<h${level} class="callout-title" id="${id}">${aliasOf(id)}<span class="callout-kind">${kind}</span>${text}</h${level}>`;
    const open = `<blockquote class="callout ${variantOf(kind)}">`;
    const quote = rest.match(/^(\s*)<blockquote>/);
    out += html.slice(last, m.index);
    if (quote) {
      out += open + quote[1] + title;
      last = after + quote[0].length;
    } else {
      const next = rest.search(new RegExp(`<h[1-${level}]\\b`));
      const end = next < 0 ? rest.length : next;
      out += open + title + rest.slice(0, end) + '</blockquote>\n';
      last = after + end;
    }
    heading.lastIndex = last;
  }
  return out + html.slice(last);
};

/**
 * 注意書きと補足は、ウィンドウのタイトルバーのような囲みにする（見た目は CSS）。次の書き方を、同じ形にそろえる。
 *   1. 「注意!」だけの段落で始まる引用 → 札だけ
 *   2. 見出し（【補足】題名、補足 - 題名 など）→ 種類の札と題名
 *   3. ファイルへのリンクの見出し＋引用 → ダウンロードの囲み
 * 注意は橙色（warn）、補足は青（info）、参考は ref。それ以外の引用は、普通の囲み
 */
export const markCallouts = (html: string) => headingSections(downloadHeadings(noticeQuotes(html)));

/**
 * 本文の段落の先頭が「※」なら、注記として、背景をグレーにする（見た目は CSS）。段落の先頭の「※」の文字は、表示から外す
 * （背景で注記だと分かるため。Markdown の文章は直さない）。ただし、本文に「(※)」の参照があるページは、対応が分からなくなるので外さない。
 * ただし、補足・注意の囲みの中で、先頭の段落が「※」のときは、囲みそのものの中身なので、そのまま。
 * 囲みの 2 段落目以降の「※」は、囲みの内容から外れた注記なので、グレーにする。
 * コードブロックの中の「※」（実行例）は、段落ではないので対象外
 */
export const markNotes = (html: string) => {
  // 本文に「(※)」のような参照の印があるページは、注記の「※」と対応するので、「※」を外さない
  const keepMark = /[（(]※[）)]/.test(html);
  return html
    .replace(/<p>(<strong>)?※([ 　]*)/g, (_, strong?: string, space?: string) => `<p class="note">${strong ?? ''}${keepMark ? `※${space ?? ''}` : ''}`)
    .replace(/(<blockquote class="callout [a-z]+">(?:(?!<\/blockquote>)[\s\S])*?)<p class="note">/g, (m, before: string) =>
      // 囲みの最初の段落（これより前に、題名以外の段落がない）だけ、グレーにしない
      /<p(?![^>]*callout-title)[ >]/.test(before) ? m : `${before}<p>`,
    );
};
