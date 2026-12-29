export const TOOLS = [
  {
    slug: 'hantei',
    title: '確定申告いる？いらない？判定',
    short: '申告の要否を判定',
    lead: '副業の収入と経費から、所得税の確定申告と住民税の申告が必要かどうかを判定します。',
  },
  {
    slug: 'zeigaku',
    title: '副業の税金はいくら増える？計算',
    short: '増える税金を計算',
    lead: '源泉徴収票の2つの数字を使って、副業で増える所得税と住民税の目安を出します。',
  },
  {
    slug: 'iryohi',
    title: '医療費控除、申告したら得する？計算',
    short: '医療費控除の損得を計算',
    lead: '20万円以下の副業がある人が医療費控除で申告すると、戻るのか、逆に増えるのかを比べます。',
  },
] as const;
export type ToolSlug = (typeof TOOLS)[number]['slug'];
export const toolBySlug = (slug: ToolSlug) => TOOLS.find((t) => t.slug === slug)!;
