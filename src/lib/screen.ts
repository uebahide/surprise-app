/** 受け取る人の画面の設定（surprise.calendars.screen）。贈る人が設定画面で選ぶ */
export type Fall = "none" | "snow" | "hearts" | "sparkle";
export type Theme = "auto" | "xmas" | "plain";
export type Screen = { fall?: Fall; theme?: Theme; note?: string };

export const FALLS: { id: Fall; name: string }[] = [
  { id: "none", name: "なし" },
  { id: "snow", name: "雪" },
  { id: "hearts", name: "ハート" },
  { id: "sparkle", name: "きらきら" },
];
export const THEMES: { id: Theme; name: string; hint: string }[] = [
  { id: "auto", name: "おまかせ", hint: "12/20〜12/26 だけクリスマスの見た目" },
  { id: "xmas", name: "いつもクリスマス", hint: "ずっと深い緑とリボンの見た目" },
  { id: "plain", name: "ふつう", hint: "クリスマスの見た目にしない" },
];
export const NOTE_MAX = 60;

/** 何も選んでいないときは、クリスマスの週だけ雪を降らせる（今までどおりの見た目＋雪） */
export function screenOf(s: Screen | null | undefined, xmasWeek: boolean) {
  const theme: Theme = s?.theme === "xmas" || s?.theme === "plain" ? s.theme : "auto";
  const xmas = theme === "xmas" || (theme === "auto" && xmasWeek);
  const fall: Fall = s?.fall && FALLS.some((f) => f.id === s.fall) ? s.fall : xmas ? "snow" : "none";
  const note = (s?.note ?? "").slice(0, NOTE_MAX).trim();
  return { theme, xmas, fall, note };
}
