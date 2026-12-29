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

| 環境変数 | 内容 |
|---|---|
| `SITE_URL` | 公開URL。未設定の間は全ページが `noindex` になり、`robots.txt` も巡回を拒否する |
| `CONTACT_URL` | お問い合わせフォームのURL |

ビルドコマンドは `npm test && npm run build && npm run check:site`、出力先は `dist`、Node.js は `.node-version` の版を使う。

## 更新するとき

- 税率・控除・期限: `src/lib/tax.ts` と `src/config/site.ts`。根拠は国税庁の資料で確認し、テストも直す
- 記事: `src/content/articles/*.md`。`updated` と `sources` を必ず更新する
- 広告: `src/config/ads.ts` の `url` にASPが発行したURLを入れると表示される。空なら何も出ない
