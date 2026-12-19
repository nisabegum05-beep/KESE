import { shortAddress } from "@kese/shared/format";
import { txUrl } from "@kese/shared/chains";

/** Explorer link on testnet; plain hash on the local chain (no explorer). */
export function TxLink({ chainId, hash, label = "işlem", compact = false }: { chainId: number; hash: string; label?: string; compact?: boolean }) {
  const url = txUrl(chainId, hash);
  const text = compact ? label : `${label} ${shortAddress(hash)}`;
  return url ? (
    <a className="txlink" href={url} target="_blank" rel="noreferrer" title={hash}>
      {text} ↗
    </a>
  ) : (
    <span className="txlink mono" title={hash}>
      {text}
    </span>
  );
}
