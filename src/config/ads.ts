/**
 * 広告リンクの一覧。
 * url が空のものは画面に一切出ない。ASPの提携承認後に、発行されたURLを url に貼る。
 * 文言(note)は、広告主が認めた表現と公式サイトで確認できた事実だけを書く。
 */
export interface Ad {
  id: string;
  name: string;
  note: string;
  cta: string;
  url: string;
  /** ASPが指定する計測用画像(1x1)。無ければ空 */
  pixel?: string;
}

export const ADS: Ad[] = [
  { id: 'accounting-1', name: '', note: '', cta: '公式サイトで料金と機能を見る', url: '' },
  { id: 'accounting-2', name: '', note: '', cta: '公式サイトで料金と機能を見る', url: '' },
  { id: 'accounting-3', name: '', note: '', cta: '公式サイトで料金と機能を見る', url: '' },
  { id: 'tax-accountant', name: '', note: '', cta: '公式サイトを見る', url: '' },
  { id: 'business-card', name: '', note: '', cta: '公式サイトを見る', url: '' },
];

export const activeAds = (ids: string[] = []) =>
  ids.map((id) => {
    const ad = ADS.find((a) => a.id === id);
    if (!ad) throw new Error(`未定義の広告ID: ${id}`);
    return ad;
  }).filter((ad) => ad.url !== '');
