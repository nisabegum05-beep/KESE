"use client";
import { useEffect, useRef, type ReactNode } from "react";
export const panels = { proofs:"Kanıtlar", flow:"Tüm karar akışı", rules:"Kural ve risk", history:"Tarihsel örnek" };
export type Panel = keyof typeof panels;

export function StoryDrawer({panel, select, close, children}:{panel:Panel; select:(id:Panel)=>void; close:()=>void; children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog className="story-drawer" ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close();}} aria-labelledby="drawer-heading">
    <div className="drawer-body"><header><h2 id="drawer-heading">{panels[panel]}</h2><button onClick={close} aria-label="Paneli kapat">×</button></header>
    <nav>{(Object.keys(panels) as Panel[]).map(id=><button key={id} aria-current={id===panel?"page":undefined} onClick={()=>select(id)}>{panels[id]}</button>)}</nav>
    {children}</div>
  </dialog>;
}
