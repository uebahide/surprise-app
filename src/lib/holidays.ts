/** 特別な日の扉。日付（月-日）だけで決まり、毎年同じデザインになる */
export type Special = { key: "xmaseve" | "xmas" | "nye" | "newyear" | "valentine" | "whiteday" | "halloween"; name: string };

const DAYS: Record<string, Special> = {
  "12-24": { key: "xmaseve", name: "クリスマスイブ" },
  "12-25": { key: "xmas", name: "クリスマス" },
  "12-31": { key: "nye", name: "大晦日" },
  "01-01": { key: "newyear", name: "元日" },
  "02-14": { key: "valentine", name: "バレンタイン" },
  "03-14": { key: "whiteday", name: "ホワイトデー" },
  "10-31": { key: "halloween", name: "ハロウィン" },
};

export const specialDay = (date: string): Special | null => DAYS[date.slice(5, 10)] ?? null;
