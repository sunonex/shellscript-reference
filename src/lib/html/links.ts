// リンクとカード
import { basePath, ownOrigin } from '../site.mjs';

const external = new RegExp(`\\shref="(?!${ownOrigin})https?://`, 'i');

/** 本文中の `/` 始まりのリンクと画像（href、src）に、サイトのフォルダ名（basePath）を付ける */
export const addBasePath = (html: string) =>
  html.replace(/(\s(?:href|src)=")\/(?!\/)/g, (_, head) => `${head}${basePath}/`);

/** 外部のサイトへのリンクは、新しいタブで開くようにする */
export const openExternalInNewTab = (html: string) =>
  html.replace(/<a\s[^>]*>/g, (tag) => {
    if (!external.test(tag)) return tag;
    const rel = new Set(tag.match(/\srel="([^"]*)"/)?.[1].split(/\s+/)).add('noopener');
    return tag.replace(/\s(?:target|rel)="[^"]*"/g, '').replace(/>$/, ` target="_blank" rel="${[...rel].join(' ')}">`);
  });

/**
 * 本文中のリンクカード。`<!-- cards -->` の直後の箇条書きを、記事末尾の関連リンクと同じカード（`.links`）にする。
 * 書き方: `- [題名](URL)` の次の行に、字下げして説明。リンク切れは `- ~~[題名](URL)~~`
 */
export const markCards = (html: string) =>
  labelHosts(html.replace(/<!-- cards -->\s*<ul>([\s\S]*?)<\/ul>/g, '<div class="links"><ul>$1</ul></div>'));

/**
 * カードの題名のリンクに、リンク先のドメイン名（data-host）を付ける。CSS が題名の下に出す。
 * 題名のリンクは、`<li>` の直後の `<a>`（リンク切れの `<li><del><a>` には付けない）
 */
export const labelHosts = (html: string) =>
  html.replace(/(<li>\s*<a)(\s[^>]*\bhref="https?:\/\/([^/"?#:]+)[^"]*"[^>]*>)/g, (_, head: string, rest: string, host: string) =>
    `${head} data-host="${host}"${rest}`,
  );
