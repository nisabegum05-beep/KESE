import { formatFixed,formatHf,formatTusd } from "@kese/shared/format";
import { repaymentDue } from "@kese/shared/math";
import { DISPLAY_NAME } from "@/lib/names";
import { dueIn, memberChip } from "@/lib/view";
import type { MemberDTO, StateDTO } from "@/lib/types";

export function MemberCard({m,s,now,pay,busy}:{m:MemberDTO;s:StateDTO;now:number;pay:()=>void;busy:boolean}) {
  const chip=memberChip(m,s.preview,s.k0,s.treasury);
  const state=m.record.open ? "Destek aldı · 7 gün içinde öder" : chip.text.replace("Tekrar eşiği · bekliyor","Bekliyor: tekrar eşiği");
  return <article className="story-member" data-member={m.name}>
    <div className="member-line"><h2>{DISPLAY_NAME[m.name]}</h2><strong className="story-hf">{formatHf(m.hf)} <small>HF</small></strong></div>
    <p>{state}</p>
    <details><summary>Detay</summary><dl>
      <dt>Borç</dt><dd>{formatTusd(m.debt)} tUSD</dd><dt>Teminat</dt><dd>{formatFixed(m.collateral,18,2,2)} WMON</dd>
      <dt>Kullanılan hak</dt><dd>{formatTusd(m.usedAllowance)} / 500 tUSD</dd><dt>Vade</dt><dd>{m.record.open?dueIn(m.record.dueAt,now):"Açık kayıt yok"}</dd>
    </dl></details>
    {m.record.open && <button className="member-pay" disabled={busy || BigInt(m.walletTusd)<repaymentDue(BigInt(m.record.amount))} onClick={pay}>Öde</button>}
  </article>;
}
