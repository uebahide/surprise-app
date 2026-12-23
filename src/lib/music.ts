/**
 * 受け取る人の画面で流す曲。どれも著作権の切れた定番のクリスマスソングで、
 * 音のファイルは持たず、Web Audio でオルゴール風に鳴らす。
 * 音符は [音名, 拍]。音名が "-" は休み。
 */
type Note = [string, number];
export type Tune = { id: string; name: string; bpm: number; notes: Note[] };

const J1: Note[] = [["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["D5", 1], ["G4", 1.5], ["A4", 0.5], ["B4", 4]];
const J2: Note[] = [["C5", 1], ["C5", 1], ["C5", 1.5], ["C5", 0.5], ["C5", 1], ["B4", 1], ["B4", 1], ["B4", 0.5], ["B4", 0.5]];

export const TUNES: Tune[] = [
  {
    id: "jingle", name: "ジングルベル", bpm: 168,
    notes: [...J1, ...J2, ["B4", 1], ["A4", 1], ["A4", 1], ["B4", 1], ["A4", 2], ["D5", 2], ...J1, ...J2, ["D5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["G4", 4]],
  },
  {
    id: "silent", name: "きよしこの夜", bpm: 132,
    notes: [
      ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["D5", 2], ["D5", 1], ["B4", 3], ["C5", 2], ["C5", 1], ["G4", 3],
      ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["D5", 2], ["D5", 1], ["F5", 1.5], ["D5", 0.5], ["B4", 1], ["C5", 3], ["E5", 3],
      ["C5", 1], ["G4", 1], ["E4", 1], ["G4", 1.5], ["F4", 0.5], ["D4", 1], ["C4", 6],
    ],
  },
  {
    id: "joy", name: "もろびとこぞりて", bpm: 112,
    notes: [
      ["D5", 2], ["C#5", 1.5], ["B4", 0.5], ["A4", 3], ["G4", 1], ["F#4", 2], ["E4", 2], ["D4", 3],
      ["A4", 1], ["B4", 3], ["B4", 1], ["C#5", 3], ["C#5", 1], ["D5", 4],
      ["D5", 1], ["D5", 1], ["C#5", 1], ["B4", 1], ["A4", 1], ["A4", 1.5], ["G4", 0.5], ["F#4", 1],
      ["D5", 1], ["D5", 1], ["C#5", 1], ["B4", 1], ["A4", 1], ["A4", 1.5], ["G4", 0.5], ["F#4", 1],
      ["F#4", 1], ["F#4", 1], ["F#4", 1], ["F#4", 1], ["F#4", 0.5], ["G4", 0.5], ["A4", 3],
      ["G4", 0.5], ["F#4", 0.5], ["E4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["F#4", 0.5], ["G4", 3],
      ["F#4", 0.5], ["E4", 0.5], ["D4", 1], ["D5", 2], ["B4", 1], ["A4", 1.5], ["G4", 0.5], ["F#4", 1], ["G4", 1], ["F#4", 2], ["E4", 2], ["D4", 4],
    ],
  },
  {
    id: "wish", name: "We Wish You a Merry Christmas", bpm: 150,
    notes: [
      ["D4", 1], ["G4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F#4", 0.5], ["E4", 1], ["E4", 1], ["E4", 1],
      ["A4", 1], ["A4", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F#4", 1], ["D4", 1], ["D4", 1],
      ["B4", 1], ["B4", 0.5], ["C5", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 1], ["E4", 1], ["D4", 0.5], ["D4", 0.5],
      ["E4", 1], ["A4", 1], ["F#4", 1], ["G4", 3],
    ],
  },
];

export const tuneOf = (id?: string | null) => TUNES.find((t) => t.id === id) ?? null;

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(name: string) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 0;
  const n = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (+m[3] + 1) * 12; // MIDI 番号
  return 440 * 2 ** ((n - 69) / 12);
}

/** オルゴールの1音：基音＋2倍音、すぐ立ち上がってゆっくり消える */
function chime(ctx: AudioContext, out: AudioNode, f: number, at: number, len: number) {
  const g = ctx.createGain();
  const decay = Math.min(1.8, Math.max(0.6, len * 1.6));
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.5, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  g.connect(out);
  for (const [mul, vol, type] of [[1, 1, "sine"], [2, 0.32, "sine"], [4, 0.08, "triangle"]] as const) {
    const o = ctx.createOscillator();
    const v = ctx.createGain();
    o.type = type;
    o.frequency.value = f * mul;
    v.gain.value = vol;
    o.connect(v).connect(g);
    o.start(at);
    o.stop(at + decay + 0.05);
  }
}

/** 曲をくり返し鳴らすプレーヤー。start は必ずタップの中で呼ぶ（iPhone の決まり） */
export class MusicBox {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private i = 0;
  private next = 0;
  constructor(private tune: Tune, private volume = 0.22) {}

  get playing() { return !!this.timer; }

  start() {
    if (this.timer) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      // やわらかい響き（短いエコー）
      const d = this.ctx.createDelay();
      const fb = this.ctx.createGain();
      d.delayTime.value = 0.22;
      fb.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      this.master.connect(d).connect(fb).connect(d);
      fb.connect(this.ctx.destination);
    }
    void this.ctx.resume();
    this.i = 0;
    this.next = this.ctx.currentTime + 0.1;
    const beat = 60 / this.tune.bpm;
    const tick = () => {
      const ctx = this.ctx!;
      while (this.next < ctx.currentTime + 0.4) {
        if (this.i >= this.tune.notes.length) { this.i = 0; this.next += beat * 3; continue; } // 1周したら少し休む
        const [n, b] = this.tune.notes[this.i++];
        const f = n === "-" ? 0 : freq(n);
        if (f) chime(ctx, this.master!, f, this.next, b * beat);
        this.next += b * beat;
      }
    };
    tick();
    this.timer = setInterval(tick, 120);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.suspend();
  }

  close() {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
