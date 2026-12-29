// ビルド結果(dist)の検査。リンク切れ、SEO必須項目、広告表記、個人情報の混入を調べる。
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('../dist/', import.meta.url).pathname;
const files = readdirSync(root, { recursive: true }).map(String);
const pages = files.filter((f) => f.endsWith('.html'));
const errors = [];
const seen = { title: new Map(), description: new Map() };
const release = Boolean(JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8')).url);

for (const f of pages) {
  const html = readFileSync(join(root, f), 'utf8');
  const err = (m) => errors.push(`${relative(root, join(root, f))}: ${m}`);
  const pick = (re) => html.match(re)?.[1];
  const title = pick(/<title>([^<]*)<\/title>/);
  const description = pick(/<meta name="description" content="([^"]*)"/);
  for (const [k, v] of Object.entries({ title, description })) {
    if (!v) err(`${k} がない`);
    else if (seen[k].has(v)) err(`${k} が ${seen[k].get(v)} と重複`);
    else seen[k].set(v, f);
  }
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) err('h1 が1つではない');
  for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const target = href.endsWith('/') ? `${href}index.html` : href;
    if (!existsSync(join(root, target))) err(`リンク切れ ${href}`);
  }
  const hasAd = /rel="sponsored/.test(html);
  if (hasAd && !/class="adnote"/.test(html)) err('広告があるのに冒頭の広告表記がない');
  for (const [tag] of html.matchAll(/<a [^>]*href="https?:[^>]*>/g))
    if (/a8\.net|moshimo|afi-b|accesstrade|valuecommerce|rentracks/.test(tag) && !/rel="sponsored nofollow noopener"/.test(tag)) err(`広告リンクに rel がない ${tag}`);
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(html.replace(/@(type|context|media|id)/g, ''))) err('メールアドレスらしき文字列');
  if (/undefined|NaN|TODO|準備中/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')) && release) err('公開前に直す文字列が残っている');
  const noindex = /name="robots" content="noindex"/.test(html);
  if (f !== '404.html' && noindex === release) err(release ? '公開設定なのに noindex' : '未公開設定なのに noindex がない');
}
if (release && !files.includes('og.png')) errors.push('og.png がない');
console.log(`${pages.length}ページを検査: ${errors.length ? `${errors.length}件の問題` : '問題なし'}${release ? '(公開設定)' : '(未公開設定)'}`);
errors.forEach((e) => console.log(' -', e));
process.exit(errors.length ? 1 : 0);
