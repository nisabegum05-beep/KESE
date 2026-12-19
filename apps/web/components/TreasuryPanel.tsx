import { formatTusd } from "@kese/shared/format";
import type { StateDTO } from "@/lib/types";
import { pct } from "@/lib/view";

/** Treasury with K0 and the half line (repeat-rescue threshold), plus the shared risk budget. */
export function TreasuryPanel({ s }: { s: StateDTO }) {
  const k0 = BigInt(s.k0);
  const treasury = BigInt(s.treasury);
  const scale = (k0 > treasury ? k0 : treasury) + k0 / 20n;
  const half = k0 / 2n;
  const used = BigInt(s.openRisk) + BigInt(s.realisedRisk);
  const budget = BigInt(s.riskBudget);
  const belowHalf = treasury * 2n < k0;

  return (
    <section className="card treasury">
      <div className="treasury-head">
        <span className="eyebrow">Kasa</span>
        <span className="treasury-value num">
          {formatTusd(treasury)} <small>tUSD</small>
        </span>
      </div>

      <div className="tbar" role="img" aria-label={`Kasa ${formatTusd(treasury)} tUSD; yarı çizgi ${formatTusd(half)}; K0 ${formatTusd(k0)}`}>
        <div className={`tbar-fill ${belowHalf ? "below" : ""}`} style={{ width: `${pct(treasury, scale)}%` }} />
        <div className="tmark half" style={{ left: `${pct(half, scale)}%` }}>
          <span>yarı çizgisi {formatTusd(half)}</span>
        </div>
        <div className="tmark k0" style={{ left: `${pct(k0, scale)}%` }}>
          <span>K0 {formatTusd(k0)}</span>
        </div>
      </div>
      <p className="hint">Daha önce yardım alan üye, ancak kasa yarı çizgisinin üstündeyse tekrar yardım alır.</p>

      <div className="risk-head">
        <span className="eyebrow">Ortak risk</span>
        <span className="num">
          {formatTusd(used)} / {formatTusd(budget)} tUSD <span className="muted">(K0 × %10)</span>
        </span>
      </div>
      <div className="meter">
        <div className="meter-fill red" style={{ width: `${pct(used, budget)}%` }} />
      </div>
      <p className="hint">Açık + kesinleşmiş risk. Bütçe dolarsa kasada nakit olsa bile yeni yardım bekler.</p>
    </section>
  );
}
