import { parseYen } from '../lib/tax';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const text = (id: string, s: string) => { $(id).textContent = s; };
export const picked = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
export const list = (id: string, items: string[]) =>
  $(id).replaceChildren(...items.map((s) => Object.assign(document.createElement('li'), { textContent: s })));

/** 金額欄を読む。読めない値は欄にエラーを出し、null を返す */
export function money(id: string): number | null {
  const el = $<HTMLInputElement>(id);
  const n = parseYen(el.value);
  el.setAttribute('aria-invalid', String(n === null));
  $(`${id}-err`).hidden = n !== null;
  return n;
}
/** 複数の金額欄をまとめて読む。1つでも読めなければ null */
export function moneys<K extends string>(...ids: K[]): Record<K, number> | null {
  const entries = ids.map((id) => [id, money(id)] as const);
  return entries.some(([, n]) => n === null) ? null : (Object.fromEntries(entries) as Record<K, number>);
}

export function bind(run: () => void) {
  document.querySelectorAll('.form input').forEach((el) => el.addEventListener('input', run));
  document.querySelectorAll<HTMLInputElement>('.yen input').forEach((el) => {
    el.addEventListener('focus', () => el.select());
    el.addEventListener('blur', () => {
      const n = parseYen(el.value);
      if (n !== null) el.value = n.toLocaleString('ja-JP');
    });
  });
  run();
}
