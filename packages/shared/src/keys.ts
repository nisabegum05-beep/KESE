import { encodePacked, keccak256, toHex, type Hex } from "viem";

const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

/**
 * Derives a demo member's test key exactly like Sahne.s.sol:
 * uint256(keccak256(abi.encodePacked(demoPk, name))) % (N - 1) + 1.
 * Test-only: lets the server sign `ode()` from the member's own address with a single secret in .env.
 */
export function deriveMemberKey(demoPk: Hex, name: string): Hex {
  const h = BigInt(keccak256(encodePacked(["uint256", "string"], [BigInt(demoPk), name])));
  return toHex((h % (SECP256K1_N - 1n)) + 1n, { size: 32 });
}
