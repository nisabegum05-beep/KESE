import {formatTusd} from "@kese/shared/format";
import {pct} from "@/lib/view";
import type {StateDTO} from "@/lib/types";

/**
 * Treasury pouch. The artwork (public/kese-pouch.webp) is the supplied design with its printed text
 * removed; the figures below are live chain reads laid over it.
 */
export function KeseMerkez({s}:{s:StateDTO}){
  const half=BigInt(s.k0)/2n, cash=BigInt(s.treasury), scale=cash>BigInt(s.k0)?cash:BigInt(s.k0);
  return <div className="story-pouch pos-price">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="pouch-art" src="/kese-pouch.webp" alt="" width={1120} height={568}/>
    <div className="pouch-live"><span className="eyebrow">Ortak kasa</span>
      <strong>{formatTusd(cash)} <small>tUSD</small></strong>
      <div className="story-meter"><i style={{width:pct(cash,scale)+"%"}}/><b style={{left:pct(half,scale)+"%"}}/></div>
      <small>Yarı çizgi · {formatTusd(half)} tUSD</small></div>
  </div>;
}
