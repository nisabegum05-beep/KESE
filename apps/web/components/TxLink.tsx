import { shortAddress } from "@kese/shared/format";
import { txUrl } from "@kese/shared/chains";

/** Explorer link on testnet; plain hash on the local chain (no explorer). */
export function TxLink({ chainId, hash }: { chainId: number; hash: string }) {
  const url = txUrl(chainId, hash);
  return url ? (
    <a className="txlink" href={url} target="_blank" rel="noreferrer">
      {shortAddress(hash)} ↗
    </a>
  ) : (
    <span className="txlink mono">{shortAddress(hash)}</span>
  );
}
