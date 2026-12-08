import { timingSafeEqual } from "node:crypto";
import { mcpHandler } from "@/lib/mcp/server";
import { mcpEnv } from "@/lib/mcp/store";

export const dynamic = "force-dynamic";

/** URL に含めた秘密の文字列（MCP_SECRET）が合っているときだけ MCP に通す。違えば存在しないふりをする */
function allowed(secret: string) {
  const env = mcpEnv();
  if (!env.ready) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(env.secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Ctx = { params: Promise<{ secret: string }> };

async function handle(req: Request, { params }: Ctx) {
  const { secret } = await params;
  if (!allowed(secret)) return new Response("Not Found", { status: 404 });
  return mcpHandler(req);
}

export { handle as GET, handle as POST, handle as DELETE };
