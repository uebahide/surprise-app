"use client";

import Link from "next/link";
import { fmtDate, fmtTime } from "./UseTicket";
import { TicketArt } from "./TicketArt";
import type { Ticket } from "@/lib/types";

/** 贈る人のチケット一覧。発行されたもの（扉を開けたもの）だけが並ぶ */
export default function TicketList({ initial, loadError }: { initial: Ticket[]; loadError: string | null }) {
  const unused = initial.filter((t) => !t.used_at);
  const used = initial.filter((t) => t.used_at).sort((a, b) => b.used_at!.localeCompare(a.used_at!));
  return (
    <article className="sheet tickets">
      <h2>🎟️ チケット</h2>
      <p className="status">相手が扉を開けると、ここにチケットが増えます。使うときは、相手が見せた QR をスマホのカメラで読むと、使用済みにする画面が開きます。</p>
      {loadError && <p className="banner err">読み込めませんでした：{loadError}</p>}
      <h3 className="gsub">まだ使っていない（{unused.length}）</h3>
      {unused.length ? (
        <div className="tlist">
          {unused.map((t) => (
            <Link key={t.id} className="tart-btn" href={`/t/${t.code}`} aria-label={`${t.name}（${fmtDate(t.gift_date)}）`}>
              <TicketArt name={t.name} date={t.gift_date} style={t.style} stub={<span className="tart-stub-t">OPEN ›</span>} />
            </Link>
          ))}
        </div>
      ) : <p className="status">ありません</p>}
      {used.length > 0 && (
        <>
          <h3 className="gsub">使用済み（{used.length}）</h3>
          <div className="tlist">
            {used.map((t) => (
              <div key={t.id} className="tused">
                <TicketArt name={t.name} date={t.gift_date} style={t.style} stub={<span className="tart-stub-t">USED</span>} used />
                <small>{fmtTime(t.used_at!)} に使用</small>
              </div>
            ))}
          </div>
        </>
      )}
    </article>
  );
}
