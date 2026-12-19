"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "./doors";
import { COLORS } from "@/lib/gifts";
import { daysLabel } from "@/lib/oshiDates";
import { PushToggle } from "./PushToggle";
import { createClient } from "@/lib/supabase/client";
import type { Calendar } from "@/lib/types";

type Props = { calendars: Calendar[]; stats: Record<string, { gifts: number; opened: number }>; alerts?: Record<string, { text: string; days: number }[]>; email: string; loadError: string | null };

export default function Home({ calendars, stats, alerts = {}, email, loadError }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [toastEl, toast] = useToast();

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    setBusy(true);
    const { data, error } = await supabase
      .from("calendars")
      .insert({ recipient_name: n, title: n ? `${n}へのドア` : "サプライズカレンダー", color: COLORS[calendars.length % COLORS.length] })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) return toast("作れませんでした。通信状態を確認してください");
    router.push(`/cal/${data.id}`);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand"><h1>サプライズカレンダー</h1></div>
        <div className="row">
          <Link className="btn sm" href="/tickets">🎟️ チケット</Link>
          <button className="btn sm ghost" onClick={signOut} title={email}>ログアウト</button>
        </div>
      </header>

      {loadError && <p className="banner err">読み込めませんでした：{loadError}</p>}

      {calendars.length > 0 && (
        <section className="grid">
          {calendars.map((c) => {
            const s = stats[c.id] ?? { gifts: 0, opened: 0 };
            return (
              <Link key={c.id} href={`/cal/${c.id}`} className="card calcard" style={{ "--c": c.color } as React.CSSProperties}>
                <span className="mini-door big" aria-hidden><i /></span>
                <h3>{c.title || "サプライズカレンダー"}</h3>
                <div className="rel">{c.recipient_name ? `${c.recipient_name}へ` : ""}</div>
                <div className="bd">ギフト {s.gifts} ・ 開封済み {s.opened}</div>
                {(alerts[c.id] ?? []).map((a) => (
                  <div key={a.text + a.days} className="special-alert sm-alert"><b>{daysLabel(a.days)}</b>で{a.text}。扉がまだ空です</div>
                ))}
              </Link>
            );
          })}
        </section>
      )}

      {calendars.some((c) => c.oshi_id) && <PushToggle toast={toast} />}

      <form className="empty newcal" onSubmit={create}>
        <div>
          <h2>{calendars.length ? "新しいカレンダーを作る" : "毎日ひとつ、ドアを開けるサプライズ"}</h2>
          <p>贈る相手の名前を入れて作ると、日付ごとにギフトを入れられるカレンダーができます。相手には共有リンクを送るだけで、ログインなしでドアを開けられます。</p>
          <div className="row">
            <input className="field" placeholder="贈る相手の名前" aria-label="贈る相手の名前" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: "1 1 160px" }} />
            <button className="btn primary" disabled={busy}>🚪 カレンダーを作る</button>
          </div>
        </div>
      </form>
      {toastEl}
    </div>
  );
}
