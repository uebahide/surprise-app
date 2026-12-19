/** 推しノート（oshi.oshis）の誕生日・記念日を、サプライズカレンダーの日付として読む */

export type OshiLite = {
  id: string;
  name: string;
  color: string;
  birthday: { y: number | null; m: number | null; d: number | null } | null;
  dates: { id: string; label: string; date: string }[];
};

export type SpecialDay = { date: string; label: string; sub: string; kind: "birthday" | "date"; days: number };

/** oshi.oshis の1行 → OshiLite（サンプルの推しは除く） */
export function toOshiLite(row: { id: string; data: Record<string, unknown> | null }): OshiLite | null {
  const d = (row.data ?? {}) as Record<string, unknown>;
  if (d.sample) return null;
  return {
    id: row.id,
    name: String(d.name ?? "") || "名前なし",
    color: String(d.color ?? ""),
    birthday: (d.birthday as OshiLite["birthday"]) ?? null,
    dates: Array.isArray(d.dates) ? (d.dates as OshiLite["dates"]) : [],
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const dayNum = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000;

/** today から days 日先までに来る、その推しの特別な日（今日を含む・近い順） */
export function specialDays(o: OshiLite, today: string, days = 366): SpecialDay[] {
  const out: SpecialDay[] = [];
  const y0 = +today.slice(0, 4);
  const add = (m: number, d: number, since: number | null, label: string, kind: SpecialDay["kind"]) => {
    for (const y of [y0, y0 + 1, y0 + 2]) {
      if (since && y < since) continue;
      const dd = m === 2 && d === 29 && !leap(y) ? 28 : d;
      const date = `${y}-${pad(m)}-${pad(dd)}`;
      const n = dayNum(date) - dayNum(today);
      if (n < 0 || n > days) continue;
      const age = since ? y - since : 0;
      const sub = kind === "birthday" ? (since ? `${age}歳の誕生日` : "誕生日") : age > 0 ? `${age}周年` : "";
      out.push({ date, label, sub, kind, days: n });
    }
  };
  const b = o.birthday;
  if (b?.m && b?.d) add(b.m, b.d, b.y ?? null, "誕生日", "birthday");
  for (const e of o.dates) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date || "");
    if (m) add(+m[2], +m[3], +m[1], e.label || "記念日", "date");
  }
  return out.sort((a, b) => a.days - b.days || a.date.localeCompare(b.date));
}

export const daysLabel = (n: number) => (n === 0 ? "今日" : n === 1 ? "明日" : `あと${n}日`);

/** 扉の準備を忘れないように知らせる日数 */
export const REMIND_DAYS = 14;
