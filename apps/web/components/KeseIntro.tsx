"use client";
import { useEffect, useRef } from "react";
import { PuppetSvg } from "./BekciKuklasi";

const key = "kese.intro.closed";
export function KeseIntro() {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try { if (localStorage.getItem(key)) return; } catch { /* Storage is optional. */ }
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} id="kese-intro" aria-labelledby="intro-title" onClose={() => {
      try { localStorage.setItem(key, "1"); } catch { /* Private browsing. */ }
    }}>
      <div className="intro-scene">
        <PuppetSvg />
        <section className="intro-pouch" onClick={() => dialog.current?.close()}>
          <h2 id="intro-title">KESE nedir?</h2>
          <p>Ahilikteki dayanışma sandığından esinlenen ortak bir borç destek kasası. Her üye 100 tUSD koyar.</p>
          <p>Fiyat düşüp bir üyenin borcu tehlikeye girince herkes 'Keseyi aç' diyebilir. Kimin önce yardım alacağını akıllı sözleşme seçer. Teminat satılmaz, borç doğrudan ödenir, üye 7 gün içinde geri öder.</p>
          <p>Bu bir testnet demosudur: değersiz test tokenları, sigorta veya garanti değildir.</p>
          <button className="btn primary" autoFocus>Anladım</button>
        </section>
      </div>
    </dialog>
  );
}
