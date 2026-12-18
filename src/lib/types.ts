/** 埋め込むギフトカード（カフェのチケット、Amazon ギフトカード、手作りチケットなど） */
export type GiftCard = {
  id: string;
  brand: string;
  amount: string;
  code: string;
  pin: string;
  url: string;
  image: string; // バーコードや eギフトのスクショ (data URL)
  ticket?: boolean;
  style?: string; // QRチケットのデザイン（lib/ticketStyles） // QRチケット：開けると受け取る人の「わたしのチケット」に入り、会ったときに QR を読んで使う
};

/** 1日分のギフト（surprise.gifts の1行） */
export type Gift = {
  id: string;
  calendar_id: string;
  date: string; // YYYY-MM-DD
  emoji: string;
  title: string;
  message: string;
  cards: GiftCard[];
  opened_at: string | null; // 入ったらもう変更できない
  active: boolean; // false の日は受け取る人のカレンダーに出ない
};

/** 準備画面のパスワード（ハッシュのみ） */
export type GiftLock = { salt: string; hash: string };

/** カレンダー（surprise.calendars の1行） */
export type Calendar = {
  id: string;
  title: string;
  recipient_name: string;
  color: string;
  timezone: string;
  share_token: string;
  gift_lock: GiftLock | null;
  created_at: string;
};

/** 受け取る人に見えるギフト。開けるまで中身は届かない */
export type RecipientGift =
  | { date: string; opened: false; ready: boolean }
  | { date: string; opened: true; opened_at: string; emoji: string; title: string; message: string; cards: GiftCard[] };

export type RecipientCalendar = { title: string; recipient_name: string; color: string; today: string; gifts: RecipientGift[] };

/** 受け取る人の「わたしのチケット」（未使用のものだけ） */
export type RecipientTicket = { code: string; name: string; emoji: string; gift_date: string; style?: string };

/** 贈る人が見るチケット（surprise.tickets の1行） */
export type Ticket = RecipientTicket & { id: string; calendar_id: string; card_id: string; used_at: string | null; created_at: string };
