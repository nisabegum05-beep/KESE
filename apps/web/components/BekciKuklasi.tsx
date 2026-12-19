"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { MemberName } from "@kese/shared/members";
import type { Notice } from "@/hooks/useNarration";
import { TxLink } from "./TxLink";

/**
 * Keeper puppet in the Anatolian shadow-theatre style (an original "Bekçi" figure, not Karagöz or Hacivat).
 * - Dragging is purely visual: it never sends a transaction and never passes anything to kurtar().
 * - Dropped on a member card, it speaks that member's real tara() decision (text built by puppetSpeech).
 * - It walks to a card only when a Yardım receipt signed by the keeper address is read (no timers).
 */

const W = 126;
const H = 168;

interface Props {
  chainId: number;
  containerRef: RefObject<HTMLElement | null>;
  homeRef: RefObject<HTMLElement | null>;
  order: MemberName[];
  labels: Record<MemberName, string>;
  speech: (name: MemberName) => string;
  notice?: Notice;
  onNext: () => void;
}

type Pos = { x: number; y: number };
type Bubble = { text: string; txHash?: string; closable: boolean } | null;

function rectIn(el: Element, container: HTMLElement): DOMRect {
  const r = el.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  return new DOMRect(r.left - c.left, r.top - c.top, r.width, r.height);
}

export function BekciKuklasi({ chainId, containerRef, homeRef, order, labels, speech, notice, onNext }: Props) {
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

  useEffect(() => {
    if (!notice || dragging || bubble?.closable) return;
    const container = containerRef.current;
    const target = notice.target === "price"
      ? container?.querySelector(".pos-price")
      : container?.querySelector(`[data-member="${notice.target}"]`);
    if (!container || !target) return;
    const rect = rectIn(target, container);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) {
      setAtHome(false);
      setPos({ x: rect.right - W - 8, y: Math.max(0, rect.top + (rect.height - H) / 2) });
    }
    const show = setTimeout(() => {
      setRaised(true);
      setBubble({ text: notice.text, txHash: notice.txHash, closable:false });
    }, still ? 0 : 800);
    const finish = setTimeout(onNext, still ? 4000 : 4800);
    return () => {
      clearTimeout(show);
      clearTimeout(finish);
      setRaised(false);
      setBubble(null);
      setAtHome(true);
    };
  }, [notice, dragging, bubble?.closable === true, containerRef, onNext]);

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
        <div className="kukla-bubble" onClick={() => bubble.closable ? void goHome() : onNext()} style={{ left: Math.max(8, pos.x - 250), top: Math.max(8, pos.y - 8) }} role="status">
          <span>{bubble.text}</span>
          {bubble.txHash ? (
            <>
              {" "}
              <TxLink chainId={chainId} hash={bubble.txHash} label="İşlem" compact />
            </>
          ) : null}
          {!bubble.closable && <button className="bubble-close" aria-label="Sonraki olaya geç">›</button>}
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

export function PuppetSvg() {
  const id = useId();
  return (
    <svg viewBox="0 0 130 178" width="126" height="168" className="kukla-svg" aria-hidden="true">
      <defs>
        <radialGradient id={id+"halo"}><stop stopColor="#ffce76" stopOpacity=".66"/><stop offset="1" stopColor="#ffce76" stopOpacity="0"/></radialGradient>
        <pattern id={id+"coat"} width="13" height="16" patternUnits="userSpaceOnUse">
          <rect width="13" height="16" fill="#a53631"/><path d="m6 2 2.5 3L6 8 3.5 5Z" fill="#eac388"/><circle cx="12" cy="13" r=".8" fill="#efcba1"/>
        </pattern>
      </defs>
      <ellipse cx="63" cy="94" rx="64" ry="83" fill={`url(#${id}halo)`}/>
      <g stroke="#503828" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <g className="k-body">
          <path d="M41 117q-19 20-10 34l10 12 12-1 7-18 8 17 15-1q18-20 1-43z" fill="#386383"/>
          <path d="m43 135-5 14m33-16 6 17" fill="none" stroke="#7696a1"/>
          <path d="M41 160q-7 2-17 3 0 10 27 4l3-7zm26 0 4 9q25 3 27-7-12 3-16-4z" fill="#734837"/>
          <path d="M43 65q13-7 27-1l10 33 14 41q-12 8-26-2l-10-34-7 35q-19 13-32 1l16-43z" fill={`url(#${id}coat)`}/>
          <path d="m48 67 10 29 8-30m-30 34q17 5 39-2l-1 7q-18 5-40 1z" fill="#d2a151"/>
          <path d="M40 76q-13 8-15 27l9 6 12-26" fill={`url(#${id}coat)`}/>
          <path d="M28 103q-3 10 1 14 4 4 6-2l1-7" fill="#efb786"/>
        </g>
        <g className="k-head">
          <path d="M40 35q-2 20 9 29 12 9 23-1l3-8q11-1 8-6l-7-5-1-9z" fill="#ecc197"/>
          <path d="M57 54q6 4 12-3 4 4 9 2-3 7-10 2-9 9-15 0l1-4z" fill="#433329"/>
          <path d="M64 43q4-4 8-2m-5 18q3 2 5-1" fill="none"/><circle cx="69" cy="45" r="1.5"/>
          <path d="M33 37Q19 20 34 12q1-9 17-9 16-3 24 7 12 7 8 20l-7 10q-20-5-36 3z" fill="#558064"/>
          <path d="M32 16q17 16 48 15M39 9q16 17 42 16M29 24q18 14 37 13" fill="none" stroke="#efe7cb" strokeWidth="3"/>
        </g>
        <g className="k-arm">
          <path d="M70 68q10 0 17 11l13-14 7 7-15 23q-8 6-23-13z" fill={`url(#${id}coat)`}/>
          <path d="m99 65 2-9q1-4 4-1l1 5 4-12q2-3 4 0l-2 9 5-8q3-2 4 1l-5 10 5-5q3-1 3 2l-7 10-10 6z" fill="#efb786"/>
          <circle cx="74" cy="75" r="2" fill="#e4bb72"/>
        </g>
      </g>
    </svg>
  );
}
