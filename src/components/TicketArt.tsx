import { ticketStyle } from "@/lib/ticketStyles";

const md = (d: string) => (d ? `${+d.slice(5, 7)}月${+d.slice(8, 10)}日` : "");
const EN = ["", "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/**
 * チケットの絵。stub には QR などを入れる（なければ「TICKET」）。
 * 大きさは親の幅に合わせて変わる（文字も cqw で拡大縮小）。
 */
export function TicketArt({ name, date, style, stub, no, used = false }: { name: string; date: string; style?: string | null; stub?: React.ReactNode; no?: string; used?: boolean }) {
  const s = ticketStyle(style, date);
  const day = md(date);
  const en = date ? `${EN[+date.slice(5, 7)]} ${+date.slice(8, 10)}` : "";
  const top = { a: `${day}のドアから`, b: "ADMIT ONE", c: `${day}のドアから`, d: `No. ${no ?? date.slice(5, 10).replace("-", "")}`, e: "MERRY CHRISTMAS", f: `${day}のドアから`, g: "PREMIUM TICKET" }[s];
  const bottom = { a: "いつでも使えます", b: `${en} ・ SURPRISE CALENDAR`, c: "♡ いつでも使ってね", d: "有効期限なし ・ 1回かぎり", e: `${day}のドアから`, f: "QRを見せてね", g: `${en} ・ ONE TIME ONLY` }[s];
  return (
    <div className={`tart tart-${s}`}>
      <div className="tart-in">
        {s === "c" && <span className="tart-ribbon">FOR YOU</span>}
        {s === "f" && <span className="tart-bar" />}
        <div className="tart-main">
          <span className="tart-sm">{top}</span>
          <span className="tart-name">{name || "チケット"}</span>
          <span className="tart-sm">{bottom}</span>
          {(s === "a" || used) && <span className="tart-stamp">{used ? "使用済み" : "未使用"}</span>}
        </div>
        <div className="tart-stub">{stub ?? <span className="tart-stub-t">TICKET</span>}</div>
      </div>
    </div>
  );
}
