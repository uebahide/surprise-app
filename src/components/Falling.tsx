import type { Fall } from "@/lib/screen";

/** 画面にゆっくり降らせるもの（雪・ハート・きらきら）。位置と速さは固定の表で、毎回同じ見た目 */
const DROPS = Array.from({ length: 26 }, (_, i) => {
  const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280; // 決まった並びの乱数
  return { x: Math.round(r(1) * 100), size: 6 + Math.round(r(2) * 10), dur: 9 + Math.round(r(3) * 10), delay: -Math.round(r(4) * 18), sway: Math.round(r(5) * 40) - 20 };
});

function Shape({ kind }: { kind: Fall }) {
  if (kind === "hearts") return <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.1C1 8.4 3.2 5 6.6 5c2 0 3.6 1.1 5.4 3.1C13.8 6.1 15.4 5 17.4 5 20.8 5 23 8.4 21.5 11.9 19.5 16.4 12 21 12 21Z" fill="currentColor" /></svg>;
  if (kind === "sparkle") return <svg viewBox="0 0 24 24"><path d="M12 1.5c.7 5.4 3.1 7.8 8.5 8.5-5.4.7-7.8 3.1-8.5 8.5-.7-5.4-3.1-7.8-8.5-8.5 5.4-.7 7.8-3.1 8.5-8.5Z" fill="currentColor" /></svg>;
  return <span className="flake" />;
}

export function Falling({ kind }: { kind: Fall }) {
  if (kind === "none") return null;
  return (
    <div className={`falling f-${kind}`} aria-hidden>
      {DROPS.map((d, i) => (
        <i key={i} style={{ left: `${d.x}%`, width: d.size, height: d.size, animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s`, "--sway": `${d.sway}px` } as React.CSSProperties}>
          <Shape kind={kind} />
        </i>
      ))}
    </div>
  );
}
