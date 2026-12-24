import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { BRANDS, newCard, newTicket } from "@/lib/gifts";
import type { Calendar, Gift, GiftCard } from "@/lib/types";
import { db, listCalendars, listGifts, owner } from "./store";
import { todayIn } from "@/lib/gifts";
import { specialDays, toOshiLite } from "@/lib/oshiDates";

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD で指定してください");

const cardSchema = z.object({
  brand: z.string().describe(`カードの名前。よく使うもの: ${BRANDS.map((b) => b.name).join(" / ")}。手作りチケットなら自由な名前（例: 肩もみ券）`),
  amount: z.string().optional().describe("金額の表示（例: 5000 Ft, 500円）"),
  code: z.string().optional().describe("ギフトコード"),
  pin: z.string().optional().describe("PIN・セキュリティコード"),
  url: z.string().optional().describe("受け取りリンク（https://…）"),
  style: z.enum(["a", "b", "c", "d", "e", "f", "g"]).optional().describe("QRチケットのデザイン。a 半券 / b 映画チケット / c パステル / d レトロ回数券 / e クリスマス / f シンプル / g ゴールド（高級）。省略すると 12/24・25 は e、それ以外は a"),
  ticket: z.boolean().optional().describe("true で QRチケットにする（brand がチケット名。例: 肩もみ券）。扉を開けると受け取る人の『わたしのチケット』に入り、会ったときに贈る人が QR を読んで使用済みにする。amount/code/pin/url は使わない"),
});

const giftSchema = z.object({
  date: DATE.describe("ドアの日付（この日になると開けられる）"),
  emoji: z.string().optional().describe("ドアの中身の絵文字。新規で省略すると 🎁"),
  title: z.string().optional(),
  message: z.string().optional().describe("開けたときに出るメッセージ。改行可"),
  cards: z.array(cardSchema).optional().describe("埋め込むギフトカード・チケット。指定すると、その日のカードをこの内容で置き換える（同じブランド・コードのカードの画像は残す）"),
  active: z.boolean().optional().describe("false にすると、その日は受け取る人のカレンダーに出ず開けられない（中身は残る）。新規で省略すると true"),
  reveal: z.enum(["plain", "scratch", "ribbon", "quiz", "shake", "envelope", "key", "balloon", "gacha", "frost", "memory", "catch", "slide", "timing", "whack", "maze", "numbers", "simon"]).optional().describe("開け方。plain タップ / scratch 指でこすって削る / ribbon 長押しでリボンがほどける / quiz 合言葉（quiz も指定する） / shake スマホをふる / envelope 封筒のシールをはがす / key 鍵を鍵穴にさす / balloon 風船をタップで割る / gacha ガチャを回す / frost くもりガラスを指でふく。ミニゲーム（クリアで開く）: memory 神経衰弱 / catch ハートキャッチ / slide スライドパズル / timing タイミング / whack もぐらたたき / maze 迷路 / numbers 数字タッチ / simon 順番おぼえ"),
  effect: z.enum(["confetti", "snow", "sparkle", "hearts"]).optional().describe("開いた瞬間に降らせるもの。confetti 紙吹雪 / snow 雪 / sparkle 金のきらめき / hearts ハート"),
  quiz: z.object({
    question: z.string().describe("質問（例: はじめてデートした場所は？）"),
    answers: z.array(z.string()).min(1).describe("正解。ひらがな/カタカナ・全角/半角・大文字/小文字・空白の違いは無視される。いくつでも"),
    hint: z.string().optional().describe("3回まちがえると出るヒント"),
    after: z.boolean().optional().describe("true にすると reveal が quiz 以外でも、演出（ミニゲームなど）のあとに「サンタからのメッセージ」として question を出し、answers（認証番号）を入れないと開かない"),
  }).optional().describe("reveal が quiz のときの合言葉。答えは受け取る人には届かない"),
});

const secretSchema = z.object({
  emoji: z.string().optional(),
  title: z.string().optional(),
  message: z.string().optional(),
  cards: z.array(cardSchema).optional().describe("ひみつの扉に入れるギフトカード・QRチケット。指定すると置き換える"),
});

const ok = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const fail = (msg: string) => ({ content: [{ type: "text" as const, text: msg }], isError: true });
const mask = (s: string) => (s ? (s.length <= 4 ? "••••" : `••••${s.slice(-4)}`) : "");

function pick(list: Calendar[], key?: string) {
  if (key) {
    const k = key.trim();
    const hit = list.find((c) => c.id === k) ?? list.find((c) => c.title === k || c.recipient_name === k) ?? list.find((c) => c.title.includes(k) || c.recipient_name.includes(k));
    if (!hit) throw new Error(`「${key}」というカレンダーが見つかりません。list_calendars で確認してください`);
    return hit;
  }
  if (list.length === 1) return list[0];
  if (!list.length) throw new Error("カレンダーがまだありません。アプリで作ってください");
  throw new Error("カレンダーが複数あるので、calendar に名前か id を指定してください");
}

function cardsView(cards: GiftCard[], show: boolean) {
  return cards.map((c) => ({
    ...(c.ticket ? { ticket: true, ...(c.style ? { style: c.style } : {}) } : {}),
    brand: c.brand, amount: c.amount,
    code: show ? c.code : mask(c.code), pin: show ? c.pin : mask(c.pin),
    url: c.url ? (show ? c.url : "（設定済み）") : "", hasImage: !!c.image,
  }));
}

function view(g: Gift, show: boolean) {
  return {
    date: g.date, emoji: g.emoji, title: g.title, message: g.message,
    opened: !!g.opened_at, opened_at: g.opened_at, active: g.active,
    reveal: g.reveal || "plain", effect: g.effect || "confetti",
    ...((g.reveal === "quiz" || g.quiz?.after) && g.quiz ? { quiz: { question: g.quiz.q, answers: g.quiz.a, hint: g.quiz.hint, ...(g.quiz.after ? { after: true } : {}) } } : {}),
    cards: cardsView(g.cards, show),
    photos: g.photos?.length ?? 0, // 写真はアプリの準備画面で入れる。ここでは枚数だけ
  };
}

const calendarArg = z.string().optional().describe("カレンダーの名前・贈る相手の名前・id のどれか。1つしかなければ省略可");

export const mcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      "list_calendars",
      { title: "カレンダーの一覧", description: "サプライズカレンダーの一覧と、ギフトの数・開封済みの数を返す。", inputSchema: z.object({}) },
      async () => {
        try {
          const cals = await listCalendars();
          const out = [];
          for (const c of cals) {
            const gifts = await listGifts(c.id);
            out.push({ id: c.id, title: c.title, recipient: c.recipient_name, gifts: gifts.length, opened: gifts.filter((g) => g.opened_at).length, passwordSet: !!c.gift_lock });
          }
          return ok(out);
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "list_gifts",
      {
        title: "ギフトの一覧",
        description: "カレンダーに入っているギフトを日付順に返す。推しノートと連携したカレンダーなら special_days（60日先までの誕生日・記念日と扉の有無）も返す。コード・PIN・リンクは show_codes が true のときだけそのまま返す（ふだんは末尾4桁以外を隠す）。",
        inputSchema: z.object({ calendar: calendarArg, from: DATE.optional(), to: DATE.optional(), show_codes: z.boolean().optional() }),
      },
      async ({ calendar, from, to, show_codes }) => {
        try {
          const c = pick(await listCalendars(), calendar);
          const gifts = (await listGifts(c.id)).filter((g) => (!from || g.date >= from) && (!to || g.date <= to));
          const secret = c.secret ? { opened: !!c.secret_opened_at, emoji: c.secret.emoji, title: c.secret.title, message: c.secret.message, cards: cardsView(c.secret.cards ?? [], !!show_codes), photos: c.secret.photos?.length ?? 0 } : null;
          const puzzle = c.puzzle ? { pieces: c.puzzle.pieces.length, grid: `${c.puzzle.cols}x${c.puzzle.rows}` } : null;
          // 推しノートと連携していれば、60日先までの誕生日・記念日と、その日に扉があるか
          let special_days: { date: string; label: string; sub: string; has_gift: boolean }[] | undefined;
          if (c.oshi_id) {
            const { data: row } = await db().schema("oshi").from("oshis").select("id, data").eq("id", c.oshi_id).eq("user_id", owner()).maybeSingle();
            const o = row && toOshiLite(row);
            if (o) {
              const all = await listGifts(c.id);
              special_days = specialDays(o, todayIn(c.timezone), 60).map((sp) => ({ date: sp.date, label: sp.label, sub: sp.sub, has_gift: all.some((g) => g.date === sp.date) }));
            }
          }
          return ok({ calendar: c.title, gifts: gifts.map((g) => view(g, !!show_codes)), secret, puzzle, ...(special_days ? { special_days } : {}) });
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "set_gifts",
      {
        title: "ギフトを入れる・書き換える",
        description: "日付ごとにギフトを入れる。その日にすでにギフトがあれば、指定した項目だけ書き換える。開封済みの日は変更できない（スキップして理由を返す）。画像はここからは入れられないので、アプリの準備画面で追加する。",
        inputSchema: z.object({ calendar: calendarArg, gifts: z.array(giftSchema).min(1).max(62) }),
      },
      async ({ calendar, gifts }) => {
        try {
          const c = pick(await listCalendars(), calendar);
          const existing = new Map((await listGifts(c.id)).map((g) => [g.date, g]));
          const results: { date: string; result: string }[] = [];
          for (const input of gifts) {
            const g = existing.get(input.date);
            if (g?.opened_at) { results.push({ date: input.date, result: "開封済みなので変更しませんでした" }); continue; }
            const patch: Record<string, unknown> = {};
            if (input.emoji !== undefined) patch.emoji = input.emoji || "🎁";
            if (input.title !== undefined) patch.title = input.title;
            if (input.message !== undefined) patch.message = input.message;
            if (input.active !== undefined) patch.active = input.active;
            if (input.reveal !== undefined) patch.reveal = input.reveal === "plain" ? "" : input.reveal;
            if (input.effect !== undefined) patch.effect = input.effect === "confetti" ? "" : input.effect;
            if (input.quiz !== undefined) patch.quiz = { q: input.quiz.question, a: input.quiz.answers, hint: input.quiz.hint ?? "", ...(input.quiz.after ? { after: true } : {}) };
            if ((input.reveal === "quiz" && !input.quiz && !g?.quiz?.a?.length)) { results.push({ date: input.date, result: "合言葉（quiz）の答えがないので変更しませんでした" }); continue; }
            if (input.cards !== undefined) {
              // 画面で入れたバーコード画像は、同じブランド・同じコードのカードにだけ引き継ぐ（別のカードに付け替わらないように）
              const old = (g?.cards ?? []).filter((o) => o.image);
              patch.cards = input.cards.map((x) => {
                const code = x.code ?? "";
                const same = old.find((o) => o.brand === x.brand && (o.code ?? "") === code);
                if (x.ticket) return newTicket(x.brand, x.style);
                return { ...newCard(x.brand), amount: x.amount ?? "", code, pin: x.pin ?? "", url: x.url ?? "", image: same?.image ?? "" };
              });
            }
            const q = g
              ? db().from("gifts").update(patch).eq("id", g.id).eq("user_id", owner())
              : db().from("gifts").insert({ ...patch, user_id: owner(), calendar_id: c.id, date: input.date });
            const { error } = await q;
            results.push({ date: input.date, result: error ? `失敗: ${error.message}` : g ? "書き換えました" : "入れました" });
          }
          return ok({ calendar: c.title, results, note: "準備画面を開いている端末では、再読み込みすると反映されます" });
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "set_secret",
      {
        title: "ひみつの扉を入れる・書き換える",
        description: "全部の扉を開けると現れる『ひみつの扉』の中身を入れる。指定した項目だけ書き換える。remove: true で外す。開けられたあとは変更できない。写真パズルの写真はアプリの準備画面で入れる。",
        inputSchema: z.object({ calendar: calendarArg, secret: secretSchema.optional(), remove: z.boolean().optional() }),
      },
      async ({ calendar, secret, remove }) => {
        try {
          const c = pick(await listCalendars(), calendar);
          if (c.secret_opened_at) return ok({ result: "ひみつの扉はもう開けられたので変更しませんでした" });
          let next = null;
          if (!remove) {
            const cur = c.secret ?? { emoji: "💎", title: "", message: "", cards: [] };
            next = {
              emoji: secret?.emoji || cur.emoji, title: secret?.title ?? cur.title, message: secret?.message ?? cur.message,
              // 画面で入れたバーコード画像は、同じブランド・同じコードのカードにだけ引き継ぐ（set_gifts と同じ）
              cards: secret?.cards ? secret.cards.map((x) => {
                if (x.ticket) return newTicket(x.brand, x.style);
                const code = x.code ?? "";
                const same = (cur.cards ?? []).find((o) => o.image && o.brand === x.brand && (o.code ?? "") === code);
                return { ...newCard(x.brand), amount: x.amount ?? "", code, pin: x.pin ?? "", url: x.url ?? "", image: same?.image ?? "" };
              }) : cur.cards,
              photos: cur.photos ?? [], // 写真は準備画面で入れたものをそのまま残す
            };
          }
          const { error } = await db().from("calendars").update({ secret: next }).eq("id", c.id).eq("user_id", owner());
          if (error) return fail(`保存できませんでした: ${error.message}`);
          return ok({ calendar: c.title, result: remove ? "ひみつの扉を外しました" : "ひみつの扉を保存しました", secret: next && { ...next, cards: cardsView(next.cards, false), photos: next.photos.length } });
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "set_active",
      {
        title: "日付をオン・オフする",
        description: "期間内のギフトをまとめてオン（受け取る人に見える）またはオフ（見えない・開けられない）にする。開封済みの日は変わらない。例: シェアした日より前を全部オフにする。",
        inputSchema: z.object({ calendar: calendarArg, from: DATE.optional().describe("この日から（省略で最初から）"), to: DATE.optional().describe("この日まで（省略で最後まで）"), active: z.boolean() }),
      },
      async ({ calendar, from, to, active }) => {
        try {
          const c = pick(await listCalendars(), calendar);
          const all = (await listGifts(c.id)).filter((g) => (!from || g.date >= from) && (!to || g.date <= to));
          const target = all.filter((g) => !g.opened_at && g.active !== active);
          if (target.length) {
            const { error } = await db().from("gifts").update({ active }).in("id", target.map((g) => g.id)).eq("user_id", owner()).is("opened_at", null);
            if (error) return fail(`切り替えられませんでした: ${error.message}`);
          }
          return ok({ calendar: c.title, changed: target.map((g) => g.date), skippedOpened: all.filter((g) => g.opened_at).map((g) => g.date), active });
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "delete_gift",
      { title: "ギフトを外す", description: "指定した日のギフトを外す。開封済みのギフトも外せる（受け取る人のカレンダーからも消え、元に戻せない）。", inputSchema: z.object({ calendar: calendarArg, date: DATE }) },
      async ({ calendar, date }) => {
        try {
          const c = pick(await listCalendars(), calendar);
          const g = (await listGifts(c.id)).find((x) => x.date === date);
          if (!g) return ok({ date, result: "その日にはギフトがありません" });
          const { error } = await db().from("gifts").delete().eq("id", g.id).eq("user_id", owner());
          return ok({ date, result: error ? `失敗: ${error.message}` : "外しました" });
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "list_tickets",
      {
        title: "QRチケットの一覧",
        description: "扉を開けて発行された QRチケットを返す（未使用・使用済み）。まだ開けていない扉のチケットはギフトの cards に ticket: true として入っている。",
        inputSchema: z.object({ calendar: calendarArg, unused_only: z.boolean().optional() }),
      },
      async ({ calendar, unused_only }) => {
        try {
          const c = pick(await listCalendars(), calendar);
          let q = db().from("tickets").select("id, gift_date, name, emoji, used_at, created_at").eq("user_id", owner()).eq("calendar_id", c.id).order("gift_date");
          if (unused_only) q = q.is("used_at", null);
          const { data, error } = await q;
          if (error) return fail(`チケットを読み込めませんでした: ${error.message}`);
          return ok({ calendar: c.title, tickets: (data ?? []).map((t) => ({ id: t.id, date: t.gift_date, name: t.name, emoji: t.emoji, used: !!t.used_at, used_at: t.used_at })) });
        } catch (e) { return fail((e as Error).message); }
      },
    );

    server.registerTool(
      "use_ticket",
      {
        title: "QRチケットを使用済みにする",
        description: "QRチケットを使用済みにする（元に戻せない）。受け取る人の『わたしのチケット』から消える。id は list_tickets で確認する。ふだんは会ったときにアプリで QR を読んで使用済みにするので、これは読めなかったとき用。",
        inputSchema: z.object({ id: z.string().uuid() }),
      },
      async ({ id }) => {
        try {
          const { data, error } = await db().from("tickets").update({ used_at: new Date().toISOString() }).eq("id", id).eq("user_id", owner()).is("used_at", null).select("name, gift_date, used_at");
          if (error) return fail(`使用済みにできませんでした: ${error.message}`);
          if (!data?.length) return ok({ id, result: "見つからないか、もう使用済みです" });
          return ok({ id, result: "使用済みにしました", ticket: data[0] });
        } catch (e) { return fail((e as Error).message); }
      },
    );
  },
  { serverInfo: { name: "surprise-calendar", version: "1.0.0" } },
);
