// 表記ゆれの検査。prh.yml の規則で content/*.md の地の文を調べる（検出だけ。本文は書き換えない）。
//   除外: コードブロック、インラインコード、URL、HTML タグ・コメント、見出しの行
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const rules = parse(readFileSync('prh.yml', 'utf8')).rules.map((rule) => ({
  expected: rule.expected,
  message: rule.prh,
  regexps: [rule.pattern, ...(rule.patterns ?? [])]
    .filter(Boolean)
    .map((p) => {
      const m = /^\/(.*)\/$/.exec(p);
      return m ? new RegExp(m[1], 'g') : new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    }),
}));

const problems = [];
const dirs = ['content', 'content/links', 'content/home'];
for (const dir of dirs) {
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    const file = join(dir, name);
    let fence = null;
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      const f = /^\s*(`{3,}|~{3,})/.exec(line);
      if (f) {
        if (!fence) fence = f[1][0];
        else if (f[1][0] === fence) fence = null;
        return;
      }
      if (fence || /^#{1,6}\s/.test(line)) return;
      const text = line
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<\/?[a-zA-Z][^>]*>/g, '')
        .replace(/`[^`]*`/g, '')
        .replace(/\]\([^)]*\)/g, ']')
        .replace(/https?:\/\/\S+/g, '');
      for (const rule of rules) {
        for (const re of rule.regexps) {
          for (const m of text.matchAll(re)) {
            problems.push(`${file}:${i + 1}: 「${m[0]}」→「${rule.expected}」${rule.message ? `（${rule.message}）` : ''}`);
          }
        }
      }
    });
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`表記ゆれ ${problems.length} 件`);
  process.exit(1);
}
console.log('表記ゆれ 0 件');
