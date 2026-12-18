// コードブロック（実行例、スクリプト）のウィンドウ風の見た目に必要な加工
import { plain } from '../text';

/**
 * ```terminal のブロック（実行例）に色を付ける。行頭の `$ ` はプロンプト、行頭の `#` はコメント。
 * bash のブロックは Astro がビルド時に色を付けるので、ここでは触らない
 */
export const highlightTerminal = (html: string) =>
  html.replace(/(<pre\b[^>]*data-language="plaintext"[^>]*><code>)([\s\S]*?)(<\/code><\/pre>)/g, (_, open: string, body: string, close: string) => {
    const lines = body.replace(/<span class="line"><span>([\s\S]*?)<\/span><\/span>/g, (all, text: string) => {
      if (/^\$(?: |$)/.test(text)) return `<span class="line"><span><span class="t-prompt">$</span>${text.slice(1)}</span></span>`;
      // 操作を表す行（「※ ここで Ctrl+c を押す。」）は、「※」をキーを押すアイコンに見せる（文字は残す。「※」の後ろの空白は、アイコンの余白に置き換える）
      if (text.startsWith('※')) return `<span class="line"><span><span class="t-key">※</span>${text.slice(1).replace(/^[ 　]+/, '')}</span></span>`;
      if (text.startsWith('#')) return `<span class="line"><span class="t-comment">${text}</span></span>`;
      return all;
    });
    return open + lines + close;
  });

/**
 * Shiki の bash のコメントの色（#6A737D）は、黒い背景で暗くて読みにくい。ターミナルのコメントと同じ色にする
 */
export const brightenShikiComments = (html: string) => html.replace(/color:#6A737D/gi, 'color:#b4bec9');

/**
 * コードブロックの直前にある「※ …」の注記の段落（「※ pipe_bug.sh の while 部分のみ書き換え」など）は、
 * 本文に置かず、そのブロックのタイトルバーに出す。ここでは、ブロックの属性（data-caption）に移す
 */
export const captionNotes = (html: string) =>
  html.replace(/<p class="note">((?:(?!<\/?p>)[^])*)<\/p>\s*<pre\b/g, (_, text: string) => `<pre data-caption="${text.replace(/"/g, '&quot;')}"`);

/**
 * コードブロックの上に、タブでタイトルを付ける。タイトルは次の順で決める。
 *   1. ブロックの直前の「※ …」の注記（captionNotes が data-caption に移したもの）
 *   2. md の直前に <!-- file: name.sh --> と書いてあれば、それ
 *   3. 直前の段落に「(atmark.sh)」のようにファイル名があれば、それ
 *   4. ブロックの中に「$ 」のプロンプトの行があれば Terminal（実行例）
 *   5. どれでもなければ Code
 */
export const addCodeTabs = (html: string) =>
  html.replace(/<pre\b[^>]*data-language="([\w-]+)"[\s\S]*?<\/pre>/g, (pre: string, language: string, index: number, whole: string) => {
    const before = whole.slice(0, index).trimEnd();
    const written = before.match(/<!--\s*file:\s*([\w.-]+)\s*-->$/)?.[1];
    // 直前の 1 段落だけを見る
    const previous = before.endsWith('</p>') ? before.slice(before.lastIndexOf('<p>')) : '';
    // ファイル名は、スクリプトのブロックにだけ付ける（実行例の Terminal には付けない）
    const inText = language === 'plaintext' ? undefined : [...plain(previous).matchAll(/\(([\w.-]+\.[A-Za-z]\w*)\)/g)].at(-1)?.[1];
    const prompt = /^\$(?: |$)/m.test(pre.replace(/<[^>]+>/g, ''));
    // 注記は、タイトルバーの題名にする（末尾の「。」は付けない）
    const caption = pre.match(/ data-caption="([^"]*)"/)?.[1]?.replace(/。$/, '');
    const title = caption ?? written ?? inText ?? (prompt ? 'Terminal' : 'Code');
    return `<figure class="code"><figcaption><span>${title}</span></figcaption>${pre.replace(/ data-caption="[^"]*"/, '')}</figure>`;
  });

/**
 * コードブロックの直後の「→ 説明」（md では **→ 説明**）を、ブロックの下のステータスバーにする。
 * 太字を含む段落など、1 つの強調だけで終わらないものはそのままにする
 */
export const attachStatusBar = (html: string) =>
  html.replace(
    /<\/pre><\/figure>\s*<p>(?:<strong>(→(?:(?!<\/?(?:p|strong)>)[\s\S])*)<\/strong>|(→(?:(?!<\/?p>)[\s\S])*))<\/p>/g,
    (_, bold?: string, plain?: string) => `</pre><div class="status">${bold ?? plain}</div></figure>`,
  );
