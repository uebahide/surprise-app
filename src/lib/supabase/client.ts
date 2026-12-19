import { createBrowserClient } from "@supabase/ssr";
import { assertSupabaseEnv, supabaseKey, supabaseSchema, supabaseUrl } from "./env";

// 小さな書き込みは keepalive で送り、画面を閉じた直後の自動保存も途中で切れないようにする
// （keepalive は本文 64KB までなので、写真のような大きいものはふつうに送る）
const keepaliveFetch: typeof fetch = (input, init) => {
  const body = init?.body;
  const small = typeof body === "string" && body.length < 60_000;
  return fetch(input, small && init?.method && init.method !== "GET" ? { ...init, keepalive: true } : init);
};

export function createClient() {
  assertSupabaseEnv();
  return createBrowserClient(
    supabaseUrl,
    supabaseKey,
    { db: { schema: supabaseSchema }, global: { fetch: keepaliveFetch } },
  );
}
