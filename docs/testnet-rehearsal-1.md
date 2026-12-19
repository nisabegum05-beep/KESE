# Monad testnet rehearsal 1

Date: 2026-12-19 (Europe/Istanbul). Network: Monad testnet, chain 10143. Test tokens only (tUSD, 6 decimals).

Scene v2 (`contracts/deployments/10143.json`): KESE `0x3639Efa35F9cBDc38652af189CCd7C8f09c7A7BD`.

All receipts below were read back with `cast receipt` and show `status 1 (success)`.

| Step | Who sent it | Tx | Block | Result read from chain |
|---|---|---|---|---|
| Price −10% (1.00 → 0.90) | demo | `0x3f1efa6e82375c369c3311109171271414099732ace7698a1968fdb652007d83` | 89484273 | HF Ayşe 1.02, Zeynep 1.03, Mehmet 1.04 |
| `kurtar()` manual | demo | `0xc08eecb843b59ce6b8942acae86703f7b80448b623fc5ea59c7bfcf6ba217c23` | 89484315 | Zeynep −70, Mehmet −90 → HF 1.10; Ayşe deferred `TEKRAR_ESIK`; treasury 300 → 139.20; gasUsed 617914 |
| `ode(mehmet)` | Mehmet | `0x15b81b0715e4ff0dc5c21ae4ad65b3bbd4030c562c6b6827a07fbb062ed63e17` | 89486035 | 90.90 repaid; treasury 230.10 |
| `kurtar()` automatic | keeper `0x000E…7d3d` | `0x1fa986ef7724c244b55f038ff440c7532bb3380b48b12da2075859d9f1730648` | 89486068 | Ayşe −80 → HF 1.10; treasury 149.70; gasUsed 372197 |

The treasury path 300 → 139.20 → 230.10 → 149.70 matches spec §5.

## Findings from the rehearsal

1. **RPC rate limits.** About 34 parallel `eth_call`s per dashboard poll hit HTTP 429. Fix: reads are batched through Multicall3 (`0xcA11…CA11`) and HTTP calls retry (`packages/shared/src/client.ts`).
2. **Shared RPC between web and keeper.** When the dashboard polling and the keeper used the same endpoint, sending transactions failed with "Rate limit exceeded". In that window Mehmet's `approve` went through but `ode` did not. No funds were at risk; the retry skipped the approve. The rehearsal used separate endpoints: web on `rpc.ankr.com/monad_testnet`, keeper on `rpc-testnet.monadinfra.com`.
3. **`monad-testnet.drpc.org`** rejects gas estimation ("user-specified gas exceeds provider limit"). Do not use it for sending.
4. **Keeper reporting.** The automatic rescue succeeded, but the receipt read was rate-limited and the keeper logged a generic error. Fix: the keeper logs the hash as soon as it sends, retries the receipt read, and keeps those read failures out of its failure count. Polling interval is set with `KEEPER_POLL_MS` (default 2000 ms off Anvil).
