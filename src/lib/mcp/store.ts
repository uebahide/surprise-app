import { createClient } from "@supabase/supabase-js";
import { supabaseSchema, supabaseUrl } from "@/lib/supabase/env";
import type { Calendar, Gift } from "@/lib/types";

/**
 * MCP 用の DB アクセス。ログインのクッキーが無いので service role キーで読み書きし、
 * そのかわり必ず MCP_USER_ID の行だけに絞る。開封済みのギフトは DB のトリガーでも守られている。
 */
export function mcpEnv() {
  const secret = process.env.MCP_SECRET || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const userId = process.env.MCP_USER_ID || "";
  return { secret, serviceKey, userId, ready: secret.length >= 24 && !!serviceKey && !!userId && !!supabaseUrl };
}

export function db() {
  return createClient(supabaseUrl, mcpEnv().serviceKey, { db: { schema: supabaseSchema }, auth: { persistSession: false, autoRefreshToken: false } });
}

export const owner = () => mcpEnv().userId;

export async function listCalendars(): Promise<Calendar[]> {
  const { data, error } = await db().from("calendars").select("*").eq("user_id", owner()).order("created_at");
  if (error) throw new Error(`カレンダーを読み込めませんでした: ${error.message}`);
  return (data ?? []) as Calendar[];
}

export async function listGifts(calendarId: string): Promise<Gift[]> {
  const { data, error } = await db().from("gifts").select("*").eq("user_id", owner()).eq("calendar_id", calendarId).order("date");
  if (error) throw new Error(`ギフトを読み込めませんでした: ${error.message}`);
  return (data ?? []) as Gift[];
}
