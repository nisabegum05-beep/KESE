import "server-only";
import {createPublicClient,fallback,http,getAbiItem,parseEventLogs} from "viem";
import {keseAbi} from "@kese/shared/abi";
import {chainFor,addressUrl,txUrl} from "@kese/shared/chains";
import {loadRootEnv} from "@kese/shared/env";
import {loadDeployment} from "@kese/shared/deployment";
import {storedEvents} from "./eventLog";
import type {Claim,Evidence} from "../claims";

export async function verify(id:Claim):Promise<Evidence> {
  loadRootEnv();
  const network=Number(process.env.CHAIN_ID??10143);
  const dep=loadDeployment(network), chain=chainFor(network);
  const urls=[...new Set([network===31337?process.env.LOCAL_RPC_URL:process.env.RPC_URL,...chain.rpcUrls.default.http].filter((u):u is string=>!!u))];
  const client=createPublicClient({chain,transport:fallback(urls.map(u=>http(u,{retryCount:0,timeout:7000})),{retryCount:1}),batch:{multicall:true}});
  const [chainId,head]=await Promise.all([client.getChainId(),client.getBlock()]);
  const blockNumber=head.number;
  const lines:string[]=[], links:Evidence["links"]=[];
  const addr=addressUrl(chainId,dep.kese);
  if(addr)links.push({label:"KESE ↗",url:addr});
  const result=(ok:boolean):Evidence=>({ok,block:String(blockNumber),time:new Date(Number(head.timestamp)*1000).toISOString(),lines,links});
  if(chainId!==network){lines.push(`RPC zinciri ${chainId}, dağıtım zinciri ${network}`);return result(false);}
  const read=(functionName:"tur"|"K0"|"kasa"|"kayitSayaci"|"acikSayisi"|"uyeSayisi"|"aktifSayisi")=>client.readContract({address:dep.kese,abi:keseAbi,functionName,blockNumber});
  if(id==="a"){
    const code=await client.getCode({address:dep.kese,blockNumber});
    const bytes=((code?.length??2)-2)/2;
    lines.push(`Chain ID ${chainId} · ${bytes} bayt kod`,dep.kese);
    return result(chainId===10143 && bytes>0);
  }
  if(id==="b"){
    const open=await client.readContract({address:dep.kese,abi:keseAbi,functionName:"kurulumAcik",blockNumber});
    const inputs=getAbiItem({abi:keseAbi,name:"kurtar"}).inputs.length;
    lines.push(`Proje ABI’si: kurtar() · ${inputs} parametre`,`Zincir: kurulumAcik = ${open}. ${open?"Kurulum yetkileri etkin.":"Kurucu üyeleri ve yardım geçmişini artık değiştiremez."}`);
    return result(inputs===0 && !open);
  }
  // Local index supplies transaction hashes only. All evidence comes from fresh receipts.
  const hashes=[...new Set(storedEvents(dep).filter(e=>e.blockNumber<=blockNumber).map(e=>e.txHash))];
  const receipts=(await Promise.all(hashes.map(hash=>client.getTransactionReceipt({hash})))).filter(r=>r.status==="success" && r.blockNumber<=blockNumber);
  const logs=receipts.flatMap(r=>r.logs.filter(l=>l.address.toLowerCase()===dep.kese.toLowerCase()));
  const rounds=parseEventLogs({abi:keseAbi,eventName:"TurBasladi",logs});
  const total=await read("tur");
  if(BigInt(new Set(rounds.map(r=>r.args.tur)).size)!==total)throw new Error("Makbuz dizini tüm turları kapsamıyor.");
  const keeper=rounds.filter(r=>r.args.cagiran.toLowerCase()===dep.bekci.toLowerCase() && receipts.find(x=>x.transactionHash===r.transactionHash)?.from.toLowerCase()===dep.bekci.toLowerCase());
  const separate=dep.bekci.toLowerCase()!==dep.demo.toLowerCase();
  lines.push(`Elle: ${dep.demo}`,`Bekçi: ${dep.bekci}`,`${total} tur · bekçinin gönderdiği kurtar(): ${keeper.length}`);
  if(!keeper.length)lines.push("Henüz bekçi işlemi yok.");
  for(const r of keeper){const url=txUrl(chainId,r.transactionHash);if(url)links.push({label:`Tur ${r.args.tur} ↗`,url});}
  return result(separate && keeper.length>0);
}
