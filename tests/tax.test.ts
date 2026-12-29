import { describe, expect, it } from 'vitest';
import {
  about, basicDeduction, extraTax, incomeTax, incomeTaxWithSurtax, judgeFiling,
  medicalDeduction, parseYen, sideIncome, taxableIncome, type JudgeInput,
} from '../src/lib/tax';

describe('所得税(国税庁 No.2260)', () => {
  it('国税庁の計算例と一致する', () => {
    expect(incomeTax(7_000_000)).toBe(974_000);
    expect(incomeTaxWithSurtax(7_000_000)).toBe(974_000 + 20_454);
  });
  it.each([
    [0, 0], [1_949_000, 97_450], [1_950_000, 97_500], [3_299_000, 232_400], [3_300_000, 232_500],
    [6_949_000, 962_300], [6_950_000, 962_500], [8_999_000, 1_433_770], [9_000_000, 1_434_000],
    [17_999_000, 4_403_670], [18_000_000, 4_404_000], [40_000_000, 13_204_000],
  ])('課税所得 %i → %i', (t, tax) => expect(incomeTax(t)).toBe(tax));
  it('1,000円未満は切り捨て、マイナスは0', () => {
    expect(taxableIncome(3_000_999, 1_000_000)).toBe(2_000_000);
    expect(taxableIncome(500_000, 1_000_000)).toBe(0);
  });
});

describe('基礎控除 令和8年分(国税庁 No.1199)', () => {
  it.each([
    [0, 1_040_000], [1_320_000, 1_040_000], [4_890_000, 1_040_000], [4_890_001, 670_000],
    [6_550_000, 670_000], [6_550_001, 620_000], [23_500_000, 620_000], [23_500_001, 480_000],
    [24_000_001, 320_000], [24_500_001, 160_000], [25_000_001, 0],
  ])('合計所得 %i → %i', (t, d) => expect(basicDeduction(t)).toBe(d));
});

describe('申告要否(国税庁 No.1900)', () => {
  const base: JudgeInput = {
    jobs: 'one', yearEndAdjusted: true, salaryOver20m: false, special: false,
    revenue: 0, expense: 0, otherIncome: 0, unadjustedSalary: 0, refundClaim: false,
  };
  const j = (p: Partial<JudgeInput>) => judgeFiling({ ...base, ...p });
  it('ちょうど20万円は不要、1円でも超えると必要', () => {
    expect(j({ revenue: 200_000 })).toMatchObject({ status: 'notRequired', resident: 'required' });
    expect(j({ revenue: 200_001 })).toMatchObject({ status: 'required', resident: 'covered' });
  });
  it('収入ではなく所得で判定する', () =>
    expect(j({ revenue: 500_000, expense: 300_000 })).toMatchObject({ status: 'notRequired', total: 200_000 }));
  it('副業とその他の所得を合算する', () =>
    expect(j({ revenue: 150_000, otherIncome: 60_000 }).status).toBe('required'));
  it('2か所給与は年末調整されなかった給与の収入を足す', () => {
    expect(j({ jobs: 'multi', unadjustedSalary: 200_001 }).status).toBe('required');
    expect(j({ jobs: 'one', unadjustedSalary: 999_999 }).status).toBe('notRequired');
  });
  it('還付申告をするなら20万円以下も含める', () =>
    expect(j({ revenue: 100_000, refundClaim: true })).toMatchObject({ status: 'include', resident: 'covered' }));
  it('給与2,000万円超・特別な事情は金額にかかわらず必要', () => {
    expect(j({ salaryOver20m: true }).status).toBe('required');
    expect(j({ special: true }).status).toBe('required');
  });
  it('年末調整なし・給与なしは断定しない', () => {
    expect(j({ yearEndAdjusted: false }).status).toBe('check');
    expect(j({ jobs: 'none', revenue: 5_000_000 }).status).toBe('check');
  });
  it('赤字は0として扱う', () =>
    expect(j({ revenue: 10, expense: 500 })).toMatchObject({ side: 0, resident: 'none' }));
});

describe('副業分の追加税額', () => {
  it('税率10%の範囲内なら 所得税10.21%+住民税10%', () => {
    const r = extraTax({ employmentIncome: 3_560_000, deductions: 1_560_000, side: 300_000, withheld: 0 });
    expect(r.incomeTax).toBe(30_630);
    expect(r.residentTax).toBe(30_000);
    expect(r.takeHome).toBe(239_370);
  });
  it('合計所得489万円をまたぐと基礎控除が37万円減る', () => {
    const r = extraTax({ employmentIncome: 4_500_000, deductions: 2_000_000, side: 600_000, withheld: 0 });
    expect([r.basicBefore, r.basicAfter]).toEqual([1_040_000, 670_000]);
    expect(r.incomeTax).toBe(116_394);
  });
  it('源泉徴収済みの税額を差し引き、多ければ還付', () => {
    const r = extraTax({ employmentIncome: 3_560_000, deductions: 1_560_000, side: 300_000, withheld: 40_840 });
    expect(r.settle).toBe(-10_210);
  });
  it('副業0円なら追加税額も0円', () =>
    expect(extraTax({ employmentIncome: 5_000_000, deductions: 2_000_000, side: 0, withheld: 0 }).total).toBe(0));
});

describe('医療費控除(国税庁 No.1120 / No.1129)', () => {
  const b = { employmentIncome: 3_560_000, deductions: 1_560_000, side: 0, paid: 0, reimbursed: 0, otc: 0, hasActivity: true };
  it('10万円を超えた分が対象', () => {
    const r = medicalDeduction({ ...b, paid: 250_000, reimbursed: 50_000 });
    expect(r).toMatchObject({ medical: 100_000, method: 'medical', residentReduction: 10_000 });
    expect(r.incomeTaxChange).toBeLessThan(0);
  });
  it('総所得200万円未満は5%基準', () =>
    expect(medicalDeduction({ ...b, employmentIncome: 1_500_000, paid: 100_000 }).threshold).toBe(75_000));
  it('上限は200万円と88,000円', () => {
    expect(medicalDeduction({ ...b, paid: 9_000_000 }).medical).toBe(2_000_000);
    expect(medicalDeduction({ ...b, otc: 500_000 }).selfMedication).toBe(88_000);
  });
  it('取組がなければセルフメディケーション税制は使えない', () =>
    expect(medicalDeduction({ ...b, otc: 50_000, hasActivity: false }).method).toBe('none'));
  it('副業が控除額を上回ると、申告で所得税が増える', () => {
    const r = medicalDeduction({ ...b, side: 180_000, paid: 130_000 });
    expect(r.applied).toBe(30_000);
    expect(r.incomeTaxChange).toBe(15_315);
    expect(r.mustFile).toBe(false);
  });
});

describe('入出力', () => {
  it('全角・カンマ・円を読める', () => {
    expect(parseYen('１，２３４円')).toBe(1234);
    expect(parseYen('')).toBe(0);
    expect(parseYen('-5')).toBeNull();
    expect(parseYen('abc')).toBeNull();
  });
  it('概算表示は100円未満切り捨て', () => {
    expect(about(12_399)).toBe('12,300円');
    expect(about(-12_399)).toBe('-12,300円');
  });
  it('青色申告特別控除は所得を超えて引けない', () => expect(sideIncome(300_000, 0, 650_000)).toBe(0));
});

describe('記事に載せた計算例', async () => {
  const { readFileSync } = await import('node:fs');
  const md = (slug: string) => readFileSync(new URL(`../src/content/articles/${slug}.md`, import.meta.url), 'utf8');
  it.each([[290_000, '231,400'], [300_000, '201,600']])('489万円の段差: 副業%i円', (side, take) => {
    const r = extraTax({ employmentIncome: 4_600_000, deductions: 2_000_000, side, withheld: 0 });
    const row = `約${about(r.incomeTax)} | 約${about(r.residentTax)} | 約${take}円`;
    expect(Math.abs(r.takeHome - Number(take.replace(',', '')))).toBeLessThan(50);
    expect(md('kisokojo-489')).toContain(row);
  });
  it.each([[50_000, 300_000, '戻る'], [180_000, 130_000, '増える']])('医療費控除: 副業%i円・医療費%i円', (side, paid, word) => {
    const r = medicalDeduction({ employmentIncome: 3_560_000, deductions: 1_760_000, side, paid, reimbursed: 0, otc: 0, hasActivity: false });
    expect(r.incomeTaxChange < 0 ? '戻る' : '増える').toBe(word);
    expect(md('iryohi-20man')).toContain(`約${about(Math.abs(r.incomeTaxChange))}${word}`);
  });
});
