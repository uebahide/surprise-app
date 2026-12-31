import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Setup from "@/components/Setup";
import { createClient } from "@/lib/supabase/server";
import type { Calendar, Gift } from "@/lib/types";
import { toOshiLite, type OshiLite } from "@/lib/oshiDates";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: cal } = await supabase.from("calendars").select("*").eq("id", id).maybeSingle();
  if (!cal) notFound();
  // 写真は大きい（1枚 数百KB）。開封済みの扉は写真を変えられないので送らない（iPhone で重くて落ちるのを防ぐ）
  const { data: rows0 } = await supabase.from("gifts").select("id, user_id, calendar_id, date, emoji, title, message, cards, opened_at, created_at, updated_at, active, reveal, effect, quiz").eq("calendar_id", id).order("date");
  const { data: pics } = await supabase.from("gifts").select("id, photos").eq("calendar_id", id).is("opened_at", null);
  const photoOf = new Map((pics ?? []).map((p) => [p.id as string, p.photos as string[] | null]));
  const gifts = (rows0 ?? []).map((g) => ({ ...g, photos: photoOf.get(g.id as string) ?? [] }));
  // 推しノートの推し（同じアカウント）。読めなくてもカレンダーはふつうに使える
  const { data: rows } = await supabase.schema("oshi").from("oshis").select("id, data").order("created_at");
  const oshis = (rows ?? []).map(toOshiLite).filter((o): o is OshiLite => !!o);
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand"><h1>サプライズカレンダー</h1></div>
        <div className="row">
          <Link className="btn sm" href="/tickets">🎟️ チケット</Link>
          <Link className="btn ghost" href="/">← 一覧へ</Link>
        </div>
      </header>
      <Setup calendar={cal as Calendar} initialGifts={(gifts ?? []) as Gift[]} oshis={oshis} />
    </div>
  );
}
