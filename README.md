# UNIX & Linux コマンド・シェルスクリプト リファレンス

UNIX / Linux のコマンドとシェルスクリプトの書き方をまとめたリファレンスサイトのソースです。

公開先: <https://sunonex.github.io/shellscript-reference/>

[Astro](https://astro.build/) で作った静的サイトで、記事は `content/` の Markdown です。もとは Hugo で作られていて（[旧サイト](#旧サイト)）、ページの URL（`/awk.html` の形）は移行前と同じです。

## 沿革

最初の記事の公開は 2005 年です。当時は UNIX（sh）でも動くことを意識して書いていて、その名残は「このサイトの歴史的遺産」として今も残しています。

| 年月 | できごと |
| :--- | :--- |
| 2005 | 記事の公開を始める（HTML で書いていた） |
| 2016.02 | HTML から Markdown に書き直し、[Hugo](https://gohugo.io/) で生成するようにした |
| 2017.02 | 新しいサーバに移行 |
| 2018.02 | HTTPS 化 |
| 2018.04 | Blog を Tumblr から Scrapbox に移した |
| 2026.12.18 | AI（Claude）を使って、Hugo から Astro で作り直した |
| 2026.12.19 | 閉鎖予定だったが、GitHub Pages で公開を続けることにした（URL が変わった） |

サイト上の詳しい変更履歴は、トップページの下にあります（`content/home/history.md`）。

## 旧サイト

もとは `https://shellscript.sunone.me/` で公開していた Hugo 製のサイトです。全ページを移転の案内にして、新しい URL へ 301 で転送しています。旧ドメインは、いずれ手放す予定です。

ページの URL は旧サイトと同じ形（`/awk.html` など）で、`https://shellscript.sunone.me/awk.html` は `https://sunonex.github.io/shellscript-reference/awk.html` に移っています。旧サイトで使っていた Bootstrap、jQuery、highlight.js、Google Fonts、広告の埋め込みは、移行で外しました。

## 構成

| 場所 | 内容 |
| :--- | :--- |
| `content/*.md` | 記事（YAML の front matter つきの Markdown） |
| `content/links/` | 記事ごとの「関連リンク」 |
| `content/home/history.md` | トップページの変更履歴 |
| `src/` | ページ、レイアウト、スタイル、本文の加工 |
| `scripts/check.mjs` | ビルド結果を Markdown と照合する確認（移行前の URL と見出しのアンカーも調べる） |
| `scripts/lint.mjs`、`prh.yml` | 表記ゆれの検査 |

サイトの名前や説明文などは `src/lib/site.mjs` にまとめています。

## 使い方

Node.js 22.23.4 以上が必要です。

```sh
npm install
npm run dev       # 開発用サーバー
npm run build     # dist/ に書き出す（検索の索引も作る）
npm run preview   # 書き出した結果を見る
npm run verify    # ビルド、確認、表記ゆれの検査
```

## 作り

- 外部の CSS、フォント、JavaScript のライブラリは読み込みません。
- JavaScript は、明るい/暗い画面の切り替え、目次の現在位置の追従、検索ページだけに使っています。
- 検索は [Pagefind](https://pagefind.app/) で、ビルド時に作った索引をブラウザの中で引きます。
- `main` への push のたびに、GitHub Actions がビルドと確認をして GitHub Pages に公開します。

## 記事の書き方

記事は `content/slug.md` です（slug は半角の英数字と `_` `-`）。URL は `/slug.html` になります。ファイル名と front matter の `slug` は同じにします。

```yaml
---
title: 記事の題名
slug: slug
date: 2015-12-30T02:32:07+09:00
---
```
