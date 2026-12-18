import { decode } from './entities.mjs';

/** HTML から、文字だけを取り出す */
export const plain = (html: string) =>
  decode(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

/** 共有したときや検索結果に出る説明文。本文の冒頭の見出しを除いて使う */
export function excerpt(html: string, length = 100): string {
  const body = html
    .replace(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/g, '')
    .replace(/<pre\b[\s\S]*?<\/pre>/g, '')
    // 文の途中のタグで空白が入らないようにする
    .replace(/<\/?(a|strong|em|code|del|span)\b[^>]*>/g, '');
  const chars = [...plain(body)];
  return chars.length > length ? `${chars.slice(0, length).join('')}…` : chars.join('');
}
