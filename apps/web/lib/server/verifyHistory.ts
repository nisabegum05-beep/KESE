import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createPublicClient, http, parseAbi, type Address, type Hash } from "viem";
import { parseFixed, requiredPrincipal } from "@kese/shared/math";
import { formatFixed } from "@kese/shared/format";
import type { Evidence } from "../claims";

interface RecordFile {
  pool:Address;
  cases:{tx:Hash;logIndex:number;block:number;observations:{block:number;hf18:string;debt_token:Address;debt_USDC:number}[]}[];
}
export async function verifyHistory():Promise<Evidence>{
  const record:RecordFile=JSON.parse(readFileSync(join(process.cwd(),"../../data/kese_mainnet.json"),"utf8"));
  const entry=record.cases.find(c=>c.observations.some(o=>o.block===127990982));
  const observation=entry?.observations.find(o=>o.block===127990982);
  if(!entry || !observation) throw Error("Ek 1 kaydı eksik");
  const blockNumber=BigInt(observation.block);
  const client=createPublicClient({transport:http("https://rpc.monad.xyz",{batch:true,retryCount:2,timeout:9000})});
  const [chain,receipt,block]=await Promise.all([client.getChainId(),client.getTransactionReceipt({hash:entry.tx}),client.getBlock({blockNumber})]);
  const log=receipt.logs.find(l=>l.address.toLowerCase()===record.pool.toLowerCase() && l.logIndex===entry.logIndex);
  const topic=log?.topics[3];
  if(chain!==143 || receipt.status!=="success" || !topic || log?.topics[0]!=="0xe413a321e8681d831f4dbccbca790d2952b56f977908e45be37335533e005286")throw Error("Tarihsel olay doğrulanamadı");
  const user=("0x"+topic.slice(-40)) as Address;
  const [account,debt]=await Promise.all([
    client.readContract({address:record.pool,abi:parseAbi(["function getUserAccountData(address) view returns (uint256,uint256,uint256,uint256,uint256,uint256)"]),functionName:"getUserAccountData",args:[user],blockNumber}),
    client.readContract({address:observation.debt_token,abi:parseAbi(["function balanceOf(address) view returns (uint256)"]),functionName:"balanceOf",args:[user],blockNumber}),
  ]);
  const recordedDebt=parseFixed(observation.debt_USDC,6),recordedHF=BigInt(observation.hf18);
  const computed=requiredPrincipal(recordedHF,recordedDebt);
  return {ok:recordedHF===account[5] && debt===recordedDebt && computed===126665087n,
    block:String(blockNumber),time:new Date(Number(block.timestamp)*1000).toISOString(),
    lines:[`Monad mainnet · HF18 ${account[5]}`,`Arşiv borcu ${formatFixed(debt,6,6,6)} USDC`,`Ek 1 hesabı ${formatFixed(computed,6,6,6)} USDC · hedef 126,665087 USDC`],
    links:[{label:"Neverland işlemi ↗",url:`https://monadscan.com/tx/${entry.tx}`}]};
}
