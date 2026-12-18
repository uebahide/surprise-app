/** QRチケットのデザイン。カードの style に入れ、発行されたチケットにも引き継がれる */
export const TICKET_STYLES = [
  { id: "a", name: "半券" },
  { id: "b", name: "映画チケット" },
  { id: "c", name: "パステル" },
  { id: "d", name: "レトロ回数券" },
  { id: "e", name: "クリスマス" },
  { id: "f", name: "シンプル" },
  { id: "g", name: "ゴールド" },
] as const;

export type TicketStyle = (typeof TICKET_STYLES)[number]["id"];

const IDS = new Set<string>(TICKET_STYLES.map((s) => s.id));

/** 選ばれていなければ、クリスマス（12/24・25）はクリスマス柄、それ以外は半券 */
export function ticketStyle(style: string | undefined | null, date: string): TicketStyle {
  if (style && IDS.has(style)) return style as TicketStyle;
  const md = date.slice(5, 10);
  return md === "12-24" || md === "12-25" ? "e" : "a";
}
