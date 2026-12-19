import {formatTusd} from "@kese/shared/format";
import {pct} from "@/lib/view";
import type {StateDTO} from "@/lib/types";
function PouchSvg() {
  return (
    <svg className="pouch-svg" viewBox="0 0 400 420" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id="kilimP" width="36" height="36" patternUnits="userSpaceOnUse">
          <rect width="36" height="36" fill="#a8322a" />
          <path d="M18 2l16 16-16 16L2 18z" fill="#1f2a44" />
          <path d="M18 8l10 10-10 10L8 18z" fill="#b8652f" />
          <path d="M18 13l5 5-5 5-5-5z" fill="#f6eedf" />
          <path d="M0 0l6 0-6 6zM36 0l-6 0 6 6zM0 36l6 0-6-6zM36 36l-6 0 6-6z" fill="#c89b2c" />
        </pattern>
      </defs>
      <path d="M43 24Q200 8 357 24L347 51C366 96 395 261 385 359Q382 407 200 411Q18 407 15 359C5 261 34 96 53 51Z" fill="#f3e4c8" stroke="#76573f" strokeWidth="1.6" />
      <path d="M45 27Q200 12 355 27L352 39Q200 24 48 39Z" fill="url(#kilimP)" />
      <path d="M53 48q-19 2-23 25m317-25q19 2 23 25" fill="none" stroke="#896344" strokeWidth="2" />
      <path d="m30 69-7 15 10 2zm340 0 7 15-10 2z" fill="#a85436" />
    </svg>
  );
}

export function KeseMerkez({s}:{s:StateDTO}){
  const half=BigInt(s.k0)/2n, cash=BigInt(s.treasury), scale=cash>BigInt(s.k0)?cash:BigInt(s.k0);
  return <div className="story-pouch pos-price"><PouchSvg/><div><span className="eyebrow">Ortak kasa</span>
    <strong>{formatTusd(cash)} <small>tUSD</small></strong>
    <div className="story-meter"><i style={{width:pct(cash,scale)+"%"}}/><b style={{left:pct(half,scale)+"%"}}/></div>
    <small>Yarı çizgi · {formatTusd(half)} tUSD</small></div></div>;
}
