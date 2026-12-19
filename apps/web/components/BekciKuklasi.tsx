"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import type { MemberName } from "@kese/shared/members";
import type { Notice } from "@/hooks/useNarration";
import { TxLink } from "./TxLink";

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
function rectIn(el: Element, container: HTMLElement) {
  const r = el.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
}

export function BekciKuklasi({ chainId, containerRef, homeRef, order, labels, speech, notice, onNext }: Props) {
  const [home, setHome] = useState<Pos | null>(null);
  const [inspect, setInspect] = useState<MemberName | null>(null);
  const [dragPos, setDragPos] = useState<Pos | null>(null);
  const [keyboard, setKeyboard] = useState<number | null>(null);
  const [reduced, setReduced] = useState(false);
  const [arrived, setArrived] = useState<string | null>(null);
  const dragOffset = useRef<Pos | null>(null);
  const watch = dragPos || inspect ? undefined : notice;

  useEffect(() => {
    const slot = homeRef.current;
    const container = containerRef.current;
    if (!slot || !container) return;
    const measure = () => {
      const r = rectIn(slot, container);
      setHome({ x: r.x + (r.w-W)/2, y:r.y + r.h-H });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    observer.observe(container);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [containerRef, homeRef]);

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setArrived(null);
    if (!watch) return;
    const walk = reduced ? 0 : 800;
    const arrival = setTimeout(() => setArrived(watch.key), walk);
    const finish = setTimeout(onNext, walk + 4000);
    return () => { clearTimeout(arrival); clearTimeout(finish); };
  }, [watch, reduced, onNext]);

  const close = () => {
    if (inspect) setInspect(null);
    else if (watch) onNext();
    setKeyboard(null);
  };
  const container = containerRef.current;
  const target = inspect ?? watch?.target;
  const selector = target === "price" ? ".pos-price" : `[data-member="${target}"]`;
  const node = target && container?.querySelector(selector);
  const rect = node && container ? rectIn(node, container) : null;
  const position = dragPos ?? (rect && !reduced
    ? {x:rect.x + rect.w - W - 6, y:Math.max(0,rect.y + (rect.h-H)/2)}
    : home);
  const name = keyboard === null ? null : order[keyboard];
  useEffect(() => {
    const card = name && container?.querySelector(`[data-member="${name}"]`);
    if (!card) return;
    card.classList.add("kukla-target");
    return () => card.classList.remove("kukla-target");
  }, [name, container]);

  if (!position) return null;
  const bubble = inspect ? speech(inspect) : watch && arrived === watch.key ? watch.text : null;
  const walking = watch && !reduced && arrived !== watch.key;
  return (
    <div className="kukla-layer" aria-live="polite">
      <div className={`kukla ${dragPos ? "dragging" : ""} ${walking ? "walking" : ""}`}
        style={{left:position.x, top:position.y, width:W, height:H}} tabIndex={0} role="button"
        aria-label="Bekçi. Üye kartına sürükle veya ok tuşlarıyla seçip Enter ile sor."
        onKeyDown={e => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            const step = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
            setKeyboard(i => i === null ? (step > 0 ? 0 : order.length-1) : (i+step+order.length)%order.length);
          } else if (e.key === "Enter" && name) {
            setInspect(name); setKeyboard(null);
          } else if (e.key === "Escape") close();
        }}
        onPointerDown={e => {
          if (!container || !e.isPrimary || e.button !== 0) return;
          const r = rectIn(e.currentTarget, container);
          dragOffset.current = {x:e.clientX-r.x, y:e.clientY-r.y};
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragPos({x:r.x,y:r.y}); setInspect(null);
        }}
        onPointerMove={e => {
          const offset = dragOffset.current;
          if (offset && e.isPrimary) setDragPos({x:e.clientX-offset.x,y:e.clientY-offset.y});
        }}
        onPointerCancel={() => {dragOffset.current=null; setDragPos(null);}}
        onPointerUp={e => {
          if (!e.isPrimary || !dragOffset.current) return;
          const card = document.elementsFromPoint(e.clientX,e.clientY)
            .map(n=>n.closest<HTMLElement>("[data-member]")).find(Boolean);
          setInspect(order.find(n=>n === card?.dataset.member) ?? null);
          dragOffset.current=null; setDragPos(null);
        }}
      ><PuppetSvg /></div>
      {bubble && (
        <div className="kukla-bubble" style={{left:Math.max(8,position.x-240),top:Math.max(8,position.y-6)}}
          onClick={close} role="status">
          <span className="speech-copy" title={bubble}>{bubble}{" "}
          {!inspect && watch && <TxLink chainId={chainId} hash={watch.txHash} compact label="İşlem" />}</span>
          <button className="bubble-close" aria-label={inspect ? "Yerine dön" : "Sonraki olaya geç"}>×</button>
        </div>
      )}
    </div>
  );
}

export function PuppetSvg() {
  const id = useId();
  return (
    <svg viewBox="0 0 130 178" width="126" height="168" className="kukla-svg" aria-hidden="true">
      <defs>
        <radialGradient id={id+"halo"}><stop stopColor="#ffce76" stopOpacity=".66"/><stop offset="1" stopColor="#ffce76" stopOpacity="0"/></radialGradient>
        <pattern id={id+"grain"} width="4" height="5" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="2" r=".48" fill="#513528" opacity=".23"/>
          <path d="m2 4 1-.4" stroke="#fff2d9" opacity=".25" strokeWidth=".6"/>
        </pattern>
        <pattern id={id+"coat"} width="13" height="16" patternUnits="userSpaceOnUse">
          <rect width="13" height="16" fill="#a53631"/><path d="m6 2 2.5 3L6 8 3.5 5Z" fill="#eac388"/><circle cx="12" cy="13" r=".8" fill="#efcba1"/><rect width="13" height="16" fill={`url(#${id}grain)`}/>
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
