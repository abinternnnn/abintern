/**
 * 令和8年分(2026年分)の所得税・住民税の概算ロジック。
 * 数値の根拠(いずれも「令和8年4月1日現在法令等」):
 * - 税率      国税庁 No.2260
 * - 基礎控除  国税庁 No.1199
 * - 申告要否  国税庁 No.1900
 * - 医療費    国税庁 No.1120 / No.1129
 */

export const SIDE_INCOME_LIMIT = 200_000;
export const RESIDENT_TAX_RATE = 0.1;

const BRACKETS: ReadonlyArray<readonly [upTo: number, rate: number, minus: number]> = [
  [1_949_000, 0.05, 0],
  [3_299_000, 0.1, 97_500],
  [6_949_000, 0.2, 427_500],
  [8_999_000, 0.23, 636_000],
  [17_999_000, 0.33, 1_536_000],
  [39_999_000, 0.4, 2_796_000],
  [Infinity, 0.45, 4_796_000],
];

const BASIC_DEDUCTION: ReadonlyArray<readonly [upTo: number, amount: number]> = [
  [4_890_000, 1_040_000],
  [6_550_000, 670_000],
  [23_500_000, 620_000],
  [24_000_000, 480_000],
  [24_500_000, 320_000],
  [25_000_000, 160_000],
  [Infinity, 0],
];

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** 課税所得(1,000円未満切り捨て) */
export const taxableIncome = (income: number, deductions: number) =>
  Math.floor(Math.max(0, income - deductions) / 1000) * 1000;

/** 所得税(復興特別所得税を含まない) */
export function incomeTax(taxable: number): number {
  const t = Math.floor(Math.max(0, taxable) / 1000) * 1000;
  const [, rate, minus] = BRACKETS.find(([upTo]) => t <= upTo)!;
  return Math.round(t * rate - minus);
}

/** 所得税+復興特別所得税(2.1%) */
export const incomeTaxWithSurtax = (taxable: number) => {
  const base = incomeTax(taxable);
  return base + Math.floor((base * 21) / 1000);
};

/** 令和8年分の基礎控除 */
export const basicDeduction = (totalIncome: number) =>
  BASIC_DEDUCTION.find(([upTo]) => totalIncome <= upTo)![1];

/** 副業の所得。雑所得の赤字は他の所得と通算できないため0で止める */
export const sideIncome = (revenue: number, expense: number, blueDeduction = 0) =>
  Math.max(0, revenue - expense - blueDeduction);

/* ---------- 申告要否 ---------- */

export interface JudgeInput {
  jobs: 'one' | 'multi' | 'none';
  yearEndAdjusted: boolean;
  salaryOver20m: boolean;
  special: boolean;
  revenue: number;
  expense: number;
  otherIncome: number;
  unadjustedSalary: number;
  refundClaim: boolean;
}
export interface JudgeResult {
  status: 'required' | 'include' | 'notRequired' | 'check';
  resident: 'covered' | 'required' | 'check' | 'none';
  side: number;
  total: number;
  reason: 'noSalary' | 'salaryOver20m' | 'special' | 'over' | 'notAdjusted' | 'refund' | 'under' | 'zero';
}

export function judgeFiling(i: JudgeInput): JudgeResult {
  const side = sideIncome(i.revenue, i.expense) + Math.max(0, i.otherIncome);
  const unadjusted = i.jobs === 'multi' ? Math.max(0, i.unadjustedSalary) : 0;
  const total = side + unadjusted;
  const out = (
    status: JudgeResult['status'],
    reason: JudgeResult['reason'],
    resident: JudgeResult['resident'],
  ): JudgeResult => ({ status, reason, resident, side, total });

  if (i.jobs === 'none') return out('check', 'noSalary', 'check');
  if (i.salaryOver20m) return out('required', 'salaryOver20m', 'covered');
  if (i.special) return out('required', 'special', 'covered');
  if (total > SIDE_INCOME_LIMIT) return out('required', 'over', 'covered');
  if (!i.yearEndAdjusted) return out('check', 'notAdjusted', 'check');
  if (i.refundClaim) return out('include', 'refund', 'covered');
  if (side > 0) return out('notRequired', 'under', 'required');
  return out('notRequired', total > 0 ? 'under' : 'zero', unadjusted > 0 ? 'check' : 'none');
}

/* ---------- 副業分の追加税額 ---------- */

export interface ExtraTaxInput {
  /** 源泉徴収票の「給与所得控除後の金額(調整控除後)」 */
  employmentIncome: number;
  /** 源泉徴収票の「所得控除の額の合計額」(基礎控除を含む) */
  deductions: number;
  side: number;
  withheld: number;
}
export interface ExtraTaxResult {
  incomeTax: number;
  residentTax: number;
  total: number;
  /** 申告で納める額(マイナスは還付) */
  settle: number;
  takeHome: number;
  basicBefore: number;
  basicAfter: number;
}

const deductionsWithSide = (employmentIncome: number, deductions: number, side: number) => {
  const before = basicDeduction(employmentIncome);
  const after = basicDeduction(employmentIncome + side);
  return { before, after, total: Math.max(0, deductions - before + after) };
};

export function extraTax(i: ExtraTaxInput): ExtraTaxResult {
  const d = deductionsWithSide(i.employmentIncome, i.deductions, i.side);
  const base = incomeTaxWithSurtax(taxableIncome(i.employmentIncome, i.deductions));
  const next = incomeTaxWithSurtax(taxableIncome(i.employmentIncome + i.side, d.total));
  const income = next - base;
  const residentTax = Math.floor(i.side * RESIDENT_TAX_RATE);
  return {
    incomeTax: income,
    residentTax,
    total: income + residentTax,
    settle: income - i.withheld,
    takeHome: i.side - income - residentTax,
    basicBefore: d.before,
    basicAfter: d.after,
  };
}

/* ---------- 医療費控除 ---------- */

export interface MedicalInput {
  employmentIncome: number;
  deductions: number;
  side: number;
  /** 医療費の合計(対象の市販薬を含む) */
  paid: number;
  reimbursed: number;
  /** うちセルフメディケーション税制の対象医薬品 */
  otc: number;
  hasActivity: boolean;
}
export interface MedicalResult {
  medical: number;
  selfMedication: number;
  applied: number;
  method: 'medical' | 'selfMedication' | 'none';
  threshold: number;
  /** 申告した場合の所得税の増減(マイナスは還付) */
  incomeTaxChange: number;
  residentReduction: number;
  mustFile: boolean;
}

export function medicalDeduction(i: MedicalInput): MedicalResult {
  const total = i.employmentIncome + i.side;
  const threshold = Math.min(100_000, Math.floor(total * 0.05));
  const medical = clamp(i.paid - i.reimbursed - threshold, 0, 2_000_000);
  const selfMedication = i.hasActivity ? clamp(i.otc - 12_000, 0, 88_000) : 0;
  const applied = Math.max(medical, selfMedication);
  const method = applied === 0 ? 'none' : medical >= selfMedication ? 'medical' : 'selfMedication';
  const d = deductionsWithSide(i.employmentIncome, i.deductions, i.side);
  const base = incomeTaxWithSurtax(taxableIncome(i.employmentIncome, i.deductions));
  const next = incomeTaxWithSurtax(taxableIncome(total, d.total + applied));
  return {
    medical,
    selfMedication,
    applied,
    method,
    threshold,
    incomeTaxChange: next - base,
    residentReduction: Math.floor(applied * RESIDENT_TAX_RATE),
    mustFile: i.side > SIDE_INCOME_LIMIT,
  };
}

/* ---------- 入出力 ---------- */

/** 「1,234」「１２３４円」などを数値にする。読めない値は null */
export function parseYen(text: string): number | null {
  const s = text.normalize('NFKC').replace(/[,\s円¥]/g, '');
  if (s === '') return 0;
  return /^\d{1,12}$/.test(s) ? Number(s) : null;
}
export const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')}円`;
/** 概算表示用に100円未満を切り捨てる */
export const about = (n: number) => yen(Math.sign(n) * Math.floor(Math.abs(n) / 100) * 100);
