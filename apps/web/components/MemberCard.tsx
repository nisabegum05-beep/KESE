import { memo } from "react";
import { formatFixed, formatHf, formatTusd } from "@kese/shared/format";
import { MEMBER_LABELS } from "@kese/shared/members";
import type { MemberDTO } from "@/lib/types";
import type { MemberStatus } from "@/lib/view";

const ALLOWANCE = 500_000000n;

interface Props {
  member: MemberDTO;
  status: MemberStatus;
  initialCollateral: string | null;
  canRepay: boolean;
  repaying: boolean;
  onRepay: () => void;
}

function MemberCardImpl({ member: m, status, initialCollateral, canRepay, repaying, onRepay }: Props) {
  const remaining = ALLOWANCE - BigInt(m.usedAllowance);
  const collateralUnchanged = initialCollateral === null || initialCollateral === m.collateral;
  return (
    <article className={`card member tone-${status.tone}`}>
      <header className="member-head">
        <h2>{MEMBER_LABELS[m.name]}</h2>
        <span className="badge">{m.rescueCount > 0 ? `${m.rescueCount}. destek geçmişi` : "İlk kez"}</span>
      </header>
      <div className="hf">
        <span className="label">Sağlık</span>
        <span className="hf-value">{formatHf(m.hf)}</span>
      </div>
      <dl className="facts">
        <div>
          <dt>Borç</dt>
          <dd>{formatTusd(m.debt)} tUSD</dd>
        </div>
        <div>
          <dt>Teminat</dt>
          <dd>
            {formatFixed(m.collateral, 18, 2, 2)} WMON
            <span className={collateralUnchanged ? "lock ok" : "lock warn"}>
              {collateralUnchanged ? "🔒 satılmadı" : "değişti"}
            </span>
          </dd>
        </div>
        <div>
          <dt>Kalan hak</dt>
          <dd>{formatTusd(remaining)} tUSD</dd>
        </div>
      </dl>
      <div className="status">
        <strong>{status.title}</strong>
        {status.detail ? <p>{status.detail}</p> : null}
      </div>
      {canRepay ? (
        <button className="btn secondary" onClick={onRepay} disabled={repaying}>
          {repaying ? "Ödeniyor…" : "Öde"}
        </button>
      ) : null}
    </article>
  );
}

export const MemberCard = memo(MemberCardImpl);
