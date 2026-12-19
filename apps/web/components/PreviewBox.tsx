import { formatHf, formatTusd } from "@kese/shared/format";
import type { MemberDTO, StateDTO } from "@/lib/types";
import { ELIGIBLE } from "@kese/shared/reasons";
import { nameOf, previewTreasury, reasonDetail } from "@/lib/view";

/**
 * Contract preview: tara() returns candidates in priority order with the decision kurtar() would take now.
 * Shown inside a dashed frame, explicitly marked as "not a transaction yet".
 */
export function PreviewBox({ s, members }: { s: StateDTO; members: MemberDTO[] }) {
  const p = s.preview;
  const atEval = previewTreasury(p, s.treasury);
  return (
    <section className="preview">
      <div className="preview-head">
        <span className="eyebrow">Beklenen · tara()</span>
        {p ? <span className="muted">{p.applicable} uygulanabilir</span> : null}
      </div>
      {p === null ? (
        <p className="muted">Fiyat bayat: sözleşme önizleme vermiyor.</p>
      ) : p.entries.length === 0 ? (
        <p className="muted">Yardım penceresinde (1,00 ≤ HF &lt; 1,05) aday yok. Kese açılırsa boş tur olur.</p>
      ) : (
        <ol className="preview-list">
          {p.entries.map((e, i) => (
            <li key={e.member} className={e.reason === ELIGIBLE ? "go" : "hold"}>
              <span className="rank num">{i + 1}</span>
              <span className="who">{nameOf(members, e.member)}</span>
              <span className="num muted">HF {formatHf(e.hf)}</span>
              <span className="outcome">
                {e.reason === ELIGIBLE
                  ? `alır · ${formatTusd(e.amount)} tUSD`
                  : `bekler · ${reasonDetail(e.reason, (atEval.get(e.member.toLowerCase()) ?? BigInt(s.treasury)).toString(), s.k0)}`}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="preview-foot">Henüz işlem değil</p>
    </section>
  );
}
