# はじめての副業申告

会社員の副業について、確定申告の要否と税額の目安を計算する静的サイト。Astro製。

## 開発

```bash
npm ci
npm run dev          # http://localhost:4321
npm test             # 税額計算のテスト
npm run build && npm run check:site   # ビルドと検査(リンク切れ、広告表記、noindexなど)
```

## 公開設定

`site.config.json` で設定する。

| 項目 | 内容 |
|---|---|
| `url` | 公開URL。空の間は全ページが `noindex` になり、`robots.txt` も巡回を拒否する |
| `contactEmail` | お問い合わせ用のメールアドレス |
| `googleSiteVerification` | Google Search Console の確認コード |

公開先は Cloudflare Workers(静的ファイル)。`npx wrangler deploy` が、テスト、ビルド、検査を実行してから公開する。リポジトリをCloudflareにつなぐと、`main` への反映ごとに自動で公開される。

## 更新するとき

- 税率・控除・期限: `src/lib/tax.ts` と `src/config/site.ts`。根拠は国税庁の資料で確認し、テストも直す
- 記事: `src/content/articles/*.md`。`updated` と `sources` を必ず更新する
- 広告: `src/config/ads.ts` の `url` にASPが発行したURLを入れると表示される。空なら何も出ない
