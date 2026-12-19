import "server-only";
import {verifyHistory} from "./verifyHistory";
import {createPublicClient,fallback,http,getAbiItem,parseEventLogs} from "viem";
import {formatFixed,formatTusd} from "@kese/shared/format";
import {memberNameOf} from "@kese/shared/deployment";
import {DISPLAY_NAME as MEMBER_LABELS} from "@/lib/names";
import {keseAbi,lendingPoolAbi} from "@kese/shared/abi";
import {chainFor,addressUrl,txUrl} from "@kese/shared/chains";
import {loadRootEnv} from "@kese/shared/env";
import {loadDeployment} from "@kese/shared/deployment";
import {storedEvents} from "./eventLog";
import type {Claim,Evidence} from "../claims";

export async function verify(id:Claim):Promise<Evidence> {
  if(id==="g")return verifyHistory();
  loadRootEnv();
  const network=Number(process.env.CHAIN_ID??10143);
  const dep=loadDeployment(network), chain=chainFor(network);
  const urls=[...new Set([network===31337?process.env.LOCAL_RPC_URL:process.env.RPC_URL,...chain.rpcUrls.default.http,...(network===10143?["https://rpc-testnet.monadinfra.com","https://rpc.ankr.com/monad_testnet"]:[])].filter((u):u is string=>!!u))];
  const client=createPublicClient({chain,transport:fallback(urls.map(u=>http(u,{batch:true,retryCount:0,timeout:6000})),{retryCount:1}),batch:{multicall:true}});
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
  if(id==="c" || id==="d" || id==="e"){
    const helps=parseEventLogs({abi:keseAbi,eventName:"Yardim",logs});
    const count=await read("kayitSayaci");
    if(BigInt(new Set(helps.map(h=>h.args.kayitNo)).size)!==count)throw new Error("Eksik yardım kaydı");
    const name=(addr:string)=>{const key=memberNameOf(dep,addr);return key?MEMBER_LABELS[key]:addr;};
    const link=(hash:string)=>{const url=txUrl(chainId,hash);if(url && !links.some(l=>l.url===url))links.push({label:`İşlem ${hash.slice(0,8)} ↗`,url});};
    if(id==="e"){
      const repays=parseEventLogs({abi:keseAbi,eventName:"Odendi",logs});
      const [open,members,active,k0,cash]=await Promise.all([read("acikSayisi"),read("uyeSayisi"),read("aktifSayisi"),read("K0"),read("kasa")]);
      if(BigInt(repays.length)!==count-open-(members-active))throw new Error("Eksik geri ödeme kaydı");
      let balance=k0;
      lines.push(`Başlangıç K0: ${formatTusd(k0)} tUSD`);
      const entries=[
        ...helps.map(h=>({log:h,delta:-(h.args.r+h.args.bahsis),text:`${name(h.args.uye)}: −${formatTusd(h.args.r)} yardım −${formatTusd(h.args.bahsis)} bahşiş`})),
        ...repays.map(r=>({log:r,delta:r.args.tutar,text:`${name(r.args.uye)}: +${formatTusd(r.args.tutar)} geri ödeme`})),
      ].sort((a,b)=>Number(a.log.blockNumber-b.log.blockNumber)||a.log.logIndex-b.log.logIndex);
      for(const item of entries){balance+=item.delta;lines.push(`${item.text} → ${formatTusd(balance)} tUSD`);link(item.log.transactionHash);}
      lines.push(`Hesaplanan ${formatTusd(balance)} · zincirdeki kasa ${formatTusd(cash)} tUSD`);
      return result(balance===cash);
    }
    if(!helps.length){lines.push("Henüz Yardım olayı yok.");return result(false);}
    const pool=await client.readContract({address:dep.kese,abi:keseAbi,functionName:"havuz",blockNumber});
    let ok=true;
    if(id==="c"){
      const amounts=await Promise.all(helps.map(h=>client.readContract({address:pool,abi:lendingPoolAbi,functionName:"teminat",args:[h.args.uye],blockNumber})));
      helps.forEach((h,i)=>{
        const same=h.args.teminat===amounts[i];
        lines.push(`${same?"✓":"✗"} ${name(h.args.uye)} · olay ${formatFixed(h.args.teminat,18,2,18)} · şimdi ${formatFixed(amounts[i]!,18,2,18)} WMON`);
        link(h.transactionHash);ok=ok && same;
      });
    }else{
      const payments=parseEventLogs({abi:lendingPoolAbi,eventName:"Geriodendi",logs:receipts.flatMap(r=>r.logs.filter(l=>l.address.toLowerCase()===pool.toLowerCase()))});
      for(const h of helps){
        const i=payments.findIndex(p=>p.transactionHash===h.transactionHash && p.args.odeyen.toLowerCase()===dep.kese.toLowerCase() && p.args.kullanici.toLowerCase()===h.args.uye.toLowerCase() && p.args.tutar===h.args.r);
        const payment=i>=0?payments.splice(i,1)[0]:undefined;
        lines.push(`${payment?"✓":"✗"} ${name(h.args.uye)} · R ${formatTusd(h.args.r)} · havuz ödemesi ${payment?formatTusd(payment.args.tutar)+" tUSD":"eşleşmedi"}`);link(h.transactionHash);ok=ok && !!payment;
      }
    }
    return result(ok);
  }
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
