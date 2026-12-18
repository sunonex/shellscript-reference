// サイトごとに変わる値。ここを直せば、ページ、サイトマップ、確認スクリプトに反映される
/** 公開先（GitHub Pages のプロジェクトページ）。サイトの URL は origin + basePath */
export const siteOrigin = 'https://sunonex.github.io';
/** サイトの URL の先頭にあるフォルダ名。ページ内のリンクと画像の `/` 始まりのパスには、これを付ける */
export const basePath = '/shellscript-reference';
export const siteUrl = siteOrigin + basePath;
export const siteHost = new URL(siteUrl).hostname;
/** `/` 始まりのパスに basePath を付ける */
export const withBase = (path) => basePath + path;
export const siteName = 'UNIX & Linux コマンド・シェルスクリプト リファレンス';
/** 狭い画面で出す短い名前 */
export const siteShortName = 'シェルスクリプト リファレンス';
export const siteDescription = 'SUNONE による、UNIX & Linux のコマンドおよびシェルスクリプト (bash) のリファレンス・サイトです。';
export const author = 'SUNONE';
/** サイトを公開した日。フッターに出す（著作権表示の最初の年もここから） */
export const since = '2005-08-21';
/** 関連書籍の Amazon アソシエイトのタグと、表示する必要がある文 */
export const amazonTag = 'sunisland-22';
export const amazonNotice = 'Amazon のアソシエイトとして、SUNONE は適格販売により収入を得ています。';
export const analyticsId = 'G-1PPK2E5KP8';
/** 共有したときに出る画像。トップページの見出し画像と同じ */
export const shareImage = '/img/shellscript_reference.png';
/** 共有の画像の大きさ（px）。画像を差し替えたら直す */
export const shareImageSize = { width: 1004, height: 1328 };
export const shareImageAlt = 'ShellScript Reference（SUNISLAND BOOKS Japan）の表紙';

/** トップページの目次。グループごとに間を空ける。deprecated は取り消し線で出す */
export const indexGroups = [
  { slugs: ['about'] },
  {
    id: 'list',
    slugs: [
      'tutorial', 'command', 'tips', 'variable', 'array', 'input_output', 'if_and_test', 'for', 'while', 'case',
      'function', 'parameter', 'exit_status', 'signal_and_trap', 'filter_sed', 'filter_etc', 'date',
      'character_code', 'debug', 'awk', 'symbols',
    ],
  },
  { slugs: ['library'], deprecated: true },
];

/** このサイトの URL の先頭に当たる正規表現（www 付きも同じサイトとみなす） */
export const ownOrigin = `https?://(?:www\\.)?${siteHost.replaceAll('.', '\\.')}(?=[/?#"]|$)`;
