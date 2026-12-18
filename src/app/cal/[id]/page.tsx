import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Setup from "@/components/Setup";
import { createClient } from "@/lib/supabase/server";
import type { Calendar, Gift } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: cal } = await supabase.from("calendars").select("*").eq("id", id).maybeSingle();
  if (!cal) notFound();
  const { data: gifts } = await supabase.from("gifts").select("*").eq("calendar_id", id).order("date");
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand"><h1>サプライズカレンダー</h1></div>
        <div className="row">
          <Link className="btn sm" href="/tickets">🎟️ チケット</Link>
          <Link className="btn ghost" href="/">← 一覧へ</Link>
        </div>
      </header>
      <Setup calendar={cal as Calendar} initialGifts={(gifts ?? []) as Gift[]} />
    </div>
  );
}
