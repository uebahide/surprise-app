import Link from "next/link";
import { redirect } from "next/navigation";
import UseTicket from "@/components/UseTicket";
import { createClient } from "@/lib/supabase/server";
import type { Ticket } from "@/lib/types";

export const dynamic = "force-dynamic";

/** 受け取る人の QR を贈る人がカメラで読むと開くページ（ログイン必須。自分のチケットしか見えない） */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/t/${encodeURIComponent(code)}`);
  const { data } = /^[0-9a-f]{16,128}$/.test(code)
    ? await supabase.from("tickets").select("*").eq("code", code).maybeSingle()
    : { data: null };
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand"><h1>サプライズカレンダー</h1></div>
        <Link className="btn ghost" href="/tickets">🎟️ チケット一覧</Link>
      </header>
      <UseTicket initial={(data as Ticket | null) ?? null} />
    </div>
  );
}
