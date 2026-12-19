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
  const { data: gifts } = await supabase.from("gifts").select("*").eq("calendar_id", id).order("date");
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
