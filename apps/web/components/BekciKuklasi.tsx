"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { MemberName } from "@kese/shared/members";
import { TxLink } from "./TxLink";

/**
 * Keeper puppet in the Anatolian shadow-theatre style (an original "Bekçi" figure, not Karagöz or Hacivat).
 * - Dragging is purely visual: it never sends a transaction and never passes anything to kurtar().
 * - Dropped on a member card, it speaks that member's real tara() decision (text built by puppetSpeech).
 * - It walks to a card only when a Yardım receipt signed by the keeper address is read (no timers).
 */

const W = 96;
const H = 160;

export interface KeeperRescue {
  key: string;
  member: MemberName;
  text: string;
  txHash: string;
}

interface Props {
  chainId: number;
  containerRef: RefObject<HTMLElement | null>;
  homeRef: RefObject<HTMLElement | null>;
  order: MemberName[];
  labels: Record<MemberName, string>;
  speech: (name: MemberName) => string;
  keeperRescue: KeeperRescue | null;
}

type Pos = { x: number; y: number };
type Bubble = { text: string; txHash?: string; closable: boolean } | null;

function rectIn(el: Element, container: HTMLElement): DOMRect {
  const r = el.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  return new DOMRect(r.left - c.left, r.top - c.top, r.width, r.height);
}

export function BekciKuklasi({ chainId, containerRef, homeRef, order, labels, speech, keeperRescue }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [atHome, setAtHome] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [raised, setRaised] = useState(false);
  const [bubble, setBubble] = useState<Bubble>(null);
  const [reduced, setReduced] = useState(false);
  const [kbIndex, setKbIndex] = useState<number | null>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const returnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const home = useCallback((): Pos | null => {
    const c = containerRef.current;
    const h = homeRef.current;
    if (!c || !h) return null;
    const r = rectIn(h, c);
    return { x: r.left + r.width / 2 - W / 2, y: r.top + r.height - H };
  }, [containerRef, homeRef]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Stay at home across resizes and layout shifts while not moved. Runs after every render, because the
  // home slot appears only after the first chain read; setPos is skipped when nothing changed.
  useLayoutEffect(() => {
    if (!atHome || dragging) return;
    const h = home();
    if (h && (!pos || Math.abs(h.x - pos.x) > 0.5 || Math.abs(h.y - pos.y) > 0.5)) setPos(h);
  });
  useEffect(() => {
    const place = () => {
      if (atHome) setPos(home());
    };
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [atHome, home]);

  const cardSpot = (name: MemberName): Pos | null => {
    const c = containerRef.current;
    const card = c?.querySelector(`[data-member="${name}"]`);
    if (!c || !card) return null;
    const r = rectIn(card, c);
    return { x: r.right - W - 12, y: r.top + r.height / 2 - H / 2 };
  };

  /** Arc move with the Web Animations API; instant when reduced motion is requested. */
  const moveTo = useCallback(
    (target: Pos, ms = 700) =>
      new Promise<void>((resolve) => {
        const node = el.current;
        if (!node || !pos || reduced) {
          setPos(target);
          resolve();
          return;
        }
        const dx = target.x - pos.x;
        const dy = target.y - pos.y;
        const anim = node.animate(
          [
            { transform: "translate(0px, 0px)" },
            { transform: `translate(${dx / 2}px, ${dy / 2 - 70}px) rotate(-6deg)` },
            { transform: `translate(${dx}px, ${dy}px)` },
          ],
          { duration: ms, easing: "ease-in-out", fill: "forwards" },
        );
        anim.onfinish = () => {
          setPos(target);
          requestAnimationFrame(() => anim.cancel());
          resolve();
        };
      }),
    [pos, reduced],
  );

  const goHome = useCallback(async () => {
    setBubble(null);
    setKbIndex(null);
    const h = home();
    if (h) await moveTo(h);
    setAtHome(true);
  }, [home, moveTo]);

  const parkOn = useCallback(
    async (name: MemberName) => {
      const spot = cardSpot(name);
      if (!spot) return;
      setAtHome(false);
      await moveTo(spot, 450);
      setBubble({ text: speech(name), closable: true });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [moveTo, speech],
  );

  /* ───────── pointer drag (mouse and touch) ───────── */
  const onPointerDown = (e: React.PointerEvent) => {
    if (reduced || !pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (returnTimer.current) clearTimeout(returnTimer.current);
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    setDragging(true);
    setAtHome(false);
    setBubble(null);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setPos({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    const card = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((n) => n.closest<HTMLElement>("[data-member]"))
      .find(Boolean);
    const name = card?.dataset.member as MemberName | undefined;
    if (name) void parkOn(name);
    else returnTimer.current = setTimeout(() => void goHome(), 1000);
  };

  /* ───────── keyboard: arrows pick a card, Enter drops, Escape returns ───────── */
  useEffect(() => {
    const c = containerRef.current;
    c?.querySelectorAll(".kukla-target").forEach((n) => n.classList.remove("kukla-target"));
    if (kbIndex === null) return;
    c?.querySelector(`[data-member="${order[kbIndex]}"]`)?.classList.add("kukla-target");
  }, [kbIndex, order, containerRef]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      setKbIndex((i) => (i === null ? 0 : (i + 1) % order.length));
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      setKbIndex((i) => (i === null ? order.length - 1 : (i - 1 + order.length) % order.length));
    } else if (e.key === "Enter" && kbIndex !== null) {
      e.preventDefault();
      const name = order[kbIndex];
      setKbIndex(null);
      if (name) void parkOn(name);
    } else if (e.key === "Escape") {
      void goHome();
    }
  };

  /* ───────── real keeper receipts only ───────── */
  const seenKey = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (seenKey.current === undefined) {
      seenKey.current = keeperRescue?.key ?? null; // receipts already on screen at load do not trigger a walk
      return;
    }
    if (!keeperRescue || keeperRescue.key === seenKey.current) return;
    seenKey.current = keeperRescue.key;
    let cancelled = false;
    void (async () => {
      const spot = cardSpot(keeperRescue.member);
      if (!spot) return;
      setAtHome(false);
      setBubble(null);
      await moveTo(spot, 1400);
      if (cancelled) return;
      setRaised(true);
      setBubble({ text: keeperRescue.text, txHash: keeperRescue.txHash, closable: false });
      setTimeout(() => {
        setRaised(false);
        void goHome();
      }, 3000);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keeperRescue?.key]);

  if (!pos) return null;

  return (
    <div className="kukla-layer" aria-live="polite">
      <div
        ref={el}
        className={`kukla ${dragging ? "dragging" : ""} ${raised ? "raised" : ""} ${reduced ? "still" : ""}`}
        style={{ left: pos.x, top: pos.y, width: W, height: H }}
        tabIndex={0}
        role="button"
        aria-label="Bekçi kuklası. Ok tuşlarıyla bir üye kartı seçin, Enter ile bırakın, Escape ile geri gönderin. İşlem göndermez."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <PuppetSvg />
      </div>

      {bubble ? (
        <div className="kukla-bubble" style={{ left: Math.max(8, pos.x - 250), top: Math.max(8, pos.y - 8) }} role="status">
          <span>{bubble.text}</span>
          {bubble.txHash ? (
            <>
              {" "}
              <TxLink chainId={chainId} hash={bubble.txHash} compact />
            </>
          ) : null}
          {bubble.closable ? (
            <button className="bubble-close" onClick={() => void goHome()} aria-label="Kuklayı yerine gönder">
              ×
            </button>
          ) : null}
        </div>
      ) : null}

      {reduced && atHome ? (
        <select
          className="kukla-ask"
          style={{ left: pos.x - 30, top: pos.y + H + 4 }}
          value=""
          onChange={(e) => {
            const name = e.target.value as MemberName;
            if (name) setBubble({ text: speech(name), closable: true });
          }}
        >
          <option value="">Bekçiye sor…</option>
          {order.map((n) => (
            <option key={n} value={n}>
              {labels[n]}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

/** Original watchman figure: translucent "painted leather", thick contour, punched holes, lantern, control rod. */
export function PuppetSvg() {
  const holes = [
    [50, 82], [58, 80], [66, 82], [48, 92], [70, 92], [52, 112], [60, 114], [68, 112], [46, 140], [76, 140],
  ];
  return (
    <svg viewBox="0 0 120 200" width={W} height={H} aria-hidden="true" className="kukla-svg">
      <defs>
        <radialGradient id="halo" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.75" />
          <stop offset="70%" stopColor="#ffc46b" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ffc46b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="96" rx="58" ry="92" fill="url(#halo)" className="kukla-halo" />
      {/* control rod */}
      <path d="M54 118L44 200" stroke="#7a4a22" strokeWidth="3.2" strokeLinecap="round" />
      <g className="k-body" stroke="#2b1a12" strokeWidth="2.6" strokeLinejoin="round">
        {/* trousers */}
        <path d="M40 120q-6 28 2 52h16q2-20 4-36q4 18 6 36h16q6-28-6-52z" fill="rgba(31,42,68,0.72)" />
        <path d="M38 172h22l6-5M64 172h22l6-6" fill="none" />
        {/* tunic */}
        <path d="M42 70q-10 26-4 54h42q6-28-4-54q-17-9-34 0z" fill="rgba(168,50,42,0.74)" />
        <rect x="39" y="99" width="42" height="7" rx="2" fill="rgba(200,155,44,0.85)" />
        {holes.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="#f6eedf" stroke="none" />
        ))}
        {/* resting arm */}
        <path d="M44 76q-10 16-6 34" fill="none" strokeWidth="7" stroke="rgba(168,50,42,0.9)" />
      </g>
      <g className="k-head" stroke="#2b1a12" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M48 46q0-16 14-16q14 2 12 18q4 2 2 6q-4 1-6-1q-4 10-14 8q-8-3-8-15z" fill="rgba(232,190,140,0.88)" />
        <circle cx="66" cy="45" r="1.6" fill="#2b1a12" stroke="none" />
        <path d="M60 56q6 3 12-1" fill="none" />
        <path d="M50 58q4 10 12 8" fill="rgba(43,26,18,0.55)" />
        {/* tall felt cap */}
        <path d="M46 36q14-6 30 0l-8-30q-8 4-14 0z" fill="rgba(94,125,58,0.8)" />
        <path d="M46 36q14-6 30 0" fill="none" strokeWidth="4" stroke="rgba(200,155,44,0.95)" />
        <circle cx="61" cy="18" r="1.6" fill="#f6eedf" stroke="none" />
      </g>
      <g className="k-arm" stroke="#2b1a12" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M74 76q14 6 22 18" fill="none" strokeWidth="8" stroke="rgba(168,50,42,0.9)" />
        <path d="M74 76q14 6 22 18" fill="none" strokeWidth="1.2" />
        <circle cx="97" cy="95" r="4" fill="rgba(232,190,140,0.9)" />
        <g className="k-lantern">
          <path d="M97 99v6" fill="none" />
          <path d="M90 105h14l-2 4H92z" fill="rgba(31,42,68,0.85)" />
          <rect x="91" y="109" width="12" height="16" rx="2" fill="rgba(255,214,120,0.85)" />
          <path d="M97 113q3 4 0 8q-3-4 0-8z" fill="#b8652f" stroke="none" />
          <path d="M90 125h14l-2 4H92z" fill="rgba(31,42,68,0.85)" />
        </g>
      </g>
    </svg>
  );
}
