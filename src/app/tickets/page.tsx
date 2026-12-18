import Link from "next/link";
import { redirect } from "next/navigation";
import TicketList from "@/components/TicketList";
import { createClient } from "@/lib/supabase/server";
import type { Ticket } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.from("tickets").select("*").order("gift_date").order("created_at");
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand"><h1>サプライズカレンダー</h1></div>
        <Link className="btn ghost" href="/">← 一覧へ</Link>
      </header>
      <TicketList initial={(data ?? []) as Ticket[]} loadError={error?.message ?? null} />
    </div>
  );
}
