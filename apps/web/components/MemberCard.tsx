import { memo } from "react";
import { formatFixed, formatHf, formatTusd } from "@kese/shared/format";
import { DISPLAY_NAME as MEMBER_LABELS } from "@/lib/names";
import { repaymentDue } from "@kese/shared/math";
import type { EventDTO, MemberDTO } from "@/lib/types";
import { ALLOWANCE, BAND_LABEL, CALLER_LABEL, dueIn, hfBand, pct, type CallerKind, type Chip } from "@/lib/view";
import { TxLink } from "./TxLink";

type Rescued = Extract<EventDTO, { kind: "rescued" }>;

interface Props {
  chainId: number;
  member: MemberDTO;
  chip: Chip;
  rescue: Rescued | null;
  rescueCaller: CallerKind | null;
  repaid: Extract<EventDTO, { kind: "repaid" }> | null;
  now: number;
  busy: boolean;
  repaying: boolean;
  onRepay: () => void;
}

function MemberCardImpl({ chainId, member: m, chip, rescue, rescueCaller, repaid, now, busy, repaying, onRepay }: Props) {
  const band = hfBand(m.hf);
  const used = BigInt(m.usedAllowance);
  const due = m.record.open ? repaymentDue(BigInt(m.record.amount)) : 0n;
  const canPay = m.record.open && BigInt(m.walletTusd) >= due;
  // Evidence-based only: compare the collateral recorded in the Yardım event with the current one.
  const collateralSame = rescue ? rescue.collateral === m.collateral : null;

  return (
    <article className={`card member band-${band}`} data-member={m.name}>
      <div className="member-head">
        <div className="member-name">
          <h2>{MEMBER_LABELS[m.name]}</h2>
          <span className="member-no">#{m.number}</span>
        </div>
        <span className={`chip chip-${chip.tone}`}>{chip.text}</span>
      </div>
      <div className="member-left">
        <div className="hf-block">
          <span className="hf-value num">{formatHf(m.hf)}</span>
          <span className="hf-cap">HF · {BAND_LABEL[band]}</span>
        </div>
        <div className="hf-change num">
          {rescue ? (
            <>
              önce {formatHf(rescue.hfBefore)} → sonra <strong>{formatHf(rescue.hfAfter)}</strong>
            </>
          ) : (
            <span className="muted">henüz yardım almadı</span>
          )}
        </div>
        {collateralSame === true ? <span className="lock">🔒 teminat miktarı değişmedi</span> : null}
        {collateralSame === false ? <span className="lock warn">teminat miktarı değişti</span> : null}
      </div>

      <div className="member-right">
        {chip.detail ? <p className="chip-detail">{chip.detail}</p> : null}
        <dl className="facts">
          <div>
            <dt>Borç</dt>
            <dd className="num">{formatTusd(m.debt)} tUSD</dd>
          </div>
          <div>
            <dt>Teminat</dt>
            <dd className="num">
              {formatFixed(m.collateral, 18, 2, 2)} WMON
            </dd>
          </div>
        </dl>

        <div className="allowance">
          <div className="allowance-head">
            <span>Kullanılan hak</span>
            <span className="num">
              {formatTusd(used)} / {formatTusd(ALLOWANCE)}
            </span>
          </div>
          <div className="meter">
            <div className="meter-fill copper" style={{ width: `${pct(used, ALLOWANCE)}%` }} />
          </div>
        </div>

        <div className="lasthelp">
          {rescue ? (
            <>
              KESE <strong className="num">{formatTusd(rescue.amount)} tUSD</strong> ödedi · çağıran:{" "}
              <span className={`callchip ${rescueCaller ?? "other"}`}>{CALLER_LABEL[rescueCaller ?? "other"]}</span> ·{" "}
              <TxLink chainId={chainId} hash={rescue.txHash} compact />
            </>
          ) : (
            <span className="muted">Son yardım yok</span>
          )}
        </div>

        {m.record.open ? (
          <div className="due">
            <span className="num">
              Vade <strong>{dueIn(m.record.dueAt, now)}</strong>
            </span>
            {canPay ? null : <span className="nofunds">bakiye yetmiyor</span>}
            <button
              className="btn small"
              onClick={onRepay}
              disabled={busy || !canPay}
              title={canPay ? undefined : `Cüzdan bakiyesi ${formatTusd(m.walletTusd)} tUSD, yetmiyor`}
            >
              {repaying ? "makbuz bekleniyor…" : "Öde"}
            </button>
          </div>
        ) : null}
        {!m.record.open && repaid ? (
          <div className="repaid-line">
            ✓ sandığa geri ödedi · <span className="num">{formatTusd(repaid.amount)} tUSD</span> ·{" "}
            <TxLink chainId={chainId} hash={repaid.txHash} compact />
          </div>
        ) : null}
      </div>
    </article>
  );
}

export const MemberCard = memo(MemberCardImpl);
