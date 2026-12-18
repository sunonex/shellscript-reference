// 記事の本文（HTML）の加工。Markdown から出た HTML を、記事ページに表示する形にする
import { markCallouts, markNotes } from './callouts';
import { addCodeTabs, attachStatusBar, brightenShikiComments, captionNotes, highlightTerminal } from './code';
import { addBasePath, markCards, openExternalInNewTab } from './links';
import { addHeadingAnchors, fixEmptyHeadingIds, lazyImages, markKeys, markQuoteSources, wrapTables } from './prose';

/**
 * 加工の順番。上から順に、前の結果を次に渡す。順番を変えると結果が変わる所は、理由を書く。
 */
const steps: ((html: string) => string)[] = [
  openExternalInNewTab,
  markCallouts, // 囲みにする（注記の判定より前。囲みの中の最初の段落は、注記にしない）
  markCards,
  markNotes, // 「※」の段落を注記にする（囲みを作ったあと）
  markQuoteSources, // 引用の最後の「── 出典」の段落を出典にする
  fixEmptyHeadingIds,
  addHeadingAnchors, // 見出しの id が決まったあと（囲みの題名には付かない）
  captionNotes, // コードの直前の注記をタイトルに移す（markNotes のあと。タイトルは addCodeTabs が付ける）
  highlightTerminal,
  addCodeTabs,
  attachStatusBar, // タイトルバー付きの figure ができたあと
  wrapTables,
  lazyImages,
  markKeys, // コードの中を除いて、キーの形にする（コードの加工が終わったあと）
  brightenShikiComments,
  addBasePath,
];

export const forPage = (html: string) => steps.reduce((current, step) => step(current), html);
