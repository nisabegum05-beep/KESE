import { formatTusd } from "@kese/shared/format";
import type { StateDTO } from "@/lib/types";

function pct(part: bigint, whole: bigint): number {
  if (whole <= 0n) return 0;
  return Number((part * 10000n) / whole) / 100;
}

/** Treasury bar with the K0/2 repeat-rescue line, and a separate shared-risk budget bar. */
export function TreasuryPanel({ s }: { s: StateDTO }) {
  const k0 = BigInt(s.k0);
  const treasury = BigInt(s.treasury);
  const scale = (k0 > treasury ? k0 : treasury) + k0 / 10n;
  const half = k0 / 2n;
  const used = BigInt(s.openRisk) + BigInt(s.realisedRisk);
  const budget = BigInt(s.riskBudget);
  const belowHalf = treasury < half;
  return (
    <section className="card treasury">
      <div className="row-between">
        <h3>Kasa</h3>
        <span className="big">{formatTusd(treasury)} tUSD</span>
      </div>
      <div className="bar" role="img" aria-label={`Kasa ${formatTusd(treasury)} tUSD, yarı çizgi ${formatTusd(half)}`}>
        <div className={`fill ${belowHalf ? "low" : ""}`} style={{ width: `${pct(treasury, scale)}%` }} />
        <div className="halfline" style={{ left: `${pct(half, scale)}%` }}>
          <span>yarı çizgi {formatTusd(half)}</span>
        </div>
      </div>
      <p className="hint">
        Başlangıç sermayesi {formatTusd(k0)} tUSD. Daha önce destek almış üyeye yeni destek için kasa yarı çizginin
        üstünde olmalı.
      </p>
      <div className="row-between risk-head">
        <h3>Ortak risk bütçesi</h3>
        <span>
          {formatTusd(used)} / {formatTusd(budget)} tUSD
        </span>
      </div>
      <div className="bar thin">
        <div className="fill risk" style={{ width: `${pct(used, budget)}%` }} />
      </div>
      <p className="hint">Katkıyı aşan yardımların toplamı. Kasada nakit olsa bile dolarsa yeni yardım bekler.</p>
    </section>
  );
}
