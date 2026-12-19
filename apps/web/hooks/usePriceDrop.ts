"use client";
import { useEffect, useRef, useState } from "react";
import { createPublicClient, getAbiItem, http, type Address } from "viem";
import { chainFor } from "@kese/shared/chains";
import { oracleAbi } from "@kese/shared/abi";
import type { ApiState } from "@/lib/types";
import { hfBand } from "@/lib/view";
import type { Notice } from "./useNarration";

/** Polling supplies block boundaries. Only an oracle log can announce an external price drop. */
export function usePriceDrop(data: ApiState | null) {
  const previous = useRef<ApiState | null>(null);
  const [drop, setDrop] = useState<Notice | null>(null);
  useEffect(() => {
    if (!data) return;
    const old = previous.current;
    if (old && old.addresses.oracle === data.addresses.oracle && BigInt(data.state.blockNumber) <= BigInt(old.state.blockNumber)) return;
    previous.current = data;
    if (!old || old.addresses.oracle !== data.addresses.oracle || old.network.chainId !== data.network.chainId) {
      setDrop(null);
      return;
    }
    if (data.state.price8 === old.state.price8) return;
    const client = createPublicClient({chain:chainFor(data.network.chainId),transport:http()});
    void client.getLogs({
      address:data.addresses.oracle as Address,
      event:getAbiItem({abi:oracleAbi,name:"FiyatGuncellendi"}),
      fromBlock:BigInt(old.state.blockNumber)+1n, toBlock:BigInt(data.state.blockNumber),
      strict:true,
    }).then(logs => {
      let before = BigInt(old.state.price8);
      for (const log of logs) {
        const after = log.args.fiyat8;
        if (after < before && previous.current?.addresses.oracle === data.addresses.oracle) {
          const pct = Number((before-after)*10000n/before)/100;
          const entered = data.state.members.some(m => hfBand(m.hf)==="window" && old.state.members.some(o=>o.address===m.address && hfBand(o.hf)!=="window"));
          setDrop({key:log.transactionHash,txHash:log.transactionHash,target:"price",
            text:`Test fiyatı %${pct.toLocaleString("tr-TR")} düştü.${entered && logs.length===1 ? " Sağlıklar yardım penceresine girdi." : ""}`});
        }
        before=after;
      }
    }).catch(() => { /* No log means no external announcement. */ });
  },[data]);
  return drop;
}
