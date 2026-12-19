import { addressUrl } from "@kese/shared/chains";
import { shortAddress } from "@kese/shared/format";

/** Shortened address, linked to the explorer on testnet. */
export function AddressLink({ chainId, address }: { chainId: number; address: string }) {
  const url = addressUrl(chainId, address);
  return url ? (
    <a className="mono addr" href={url} target="_blank" rel="noreferrer" title={address}>
      {shortAddress(address)} ↗
    </a>
  ) : (
    <span className="mono addr" title={address}>
      {shortAddress(address)}
    </span>
  );
}
