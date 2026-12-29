import config from '../../site.config.json';

export const SITE = {
  name: 'はじめての副業申告',
  tagline: '会社員の副業と確定申告を、計算ツールで確かめるサイト',
  description:
    '副業の確定申告が必要かどうか、税金がいくら増えるかを無料で計算できます。令和8年分(2026年分)の国税庁の公表資料にもとづいて作成しています。',
  year: '令和8年分(2026年分)',
  checkedOn: '2026年12月29日',
  /** site.config.json の url を設定するまでは検索エンジンに載せない */
  published: Boolean(import.meta.env.SITE),
  contactEmail: config.contactEmail,
  googleSiteVerification: config.googleSiteVerification,
};
