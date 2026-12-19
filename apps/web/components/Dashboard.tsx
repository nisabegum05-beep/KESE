"use client";
import {useCallback,useRef,useState} from "react";
import {formatPrice8,formatTusd} from "@kese/shared/format";
import { MEMBER_NAMES,type MemberName } from "@kese/shared/members";
import {useKese} from "@/hooks/useKese";
import {useProof} from "@/hooks/useProof";
import {useNarration} from "@/hooks/useNarration";
import {DISPLAY_NAME} from "@/lib/names";
import {nameOf,puppetSpeech,pct} from "@/lib/view";
import {ActionPanel} from "./ActionPanel";
import {KeseMerkez} from "./KeseMerkez";
import {MemberCard} from "./MemberCard";
import {BekciKuklasi} from "./BekciKuklasi";
import {ProofList} from "./ProofList";
import {StoryDrawer,type Panel} from "./StoryDrawer";
import {HistoryCard,type HistoryExample} from "./HistoryCard";
import {DecisionFeed} from "./DecisionFeed";
import {PreviewBox} from "./PreviewBox";
import {AddressLink} from "./AddressLink";
import {KilimBand} from "./icons";
import {LoadingScreen,ErrorScreen} from "./StateScreens";

export function Dashboard({history}:{history:HistoryExample}){
  const {data,loadError,tx,run,refresh}=useKese();
  const [panel,setPanel]=useState<Panel|null>(null);
  const pageRef=useRef<HTMLElement>(null), homeRef=useRef<HTMLDivElement>(null);
  const {proof}=useProof(data?.events.at(-1)?.txHash);
  const {notice,next}=useNarration(data,tx);
  const speech=useCallback((name:MemberName)=>{
    const m=data?.state.members.find(x=>x.name===name);
    return data && m ? puppetSpeech(m,data.state.preview,data.state.k0,data.state.treasury):"Veri okunamadı.";
  },[data]);
  if(!data)return loadError?<ErrorScreen error={loadError} onRetry={()=>void refresh()}/>:<LoadingScreen/>;
  const {state:s,addresses,events,network:{chainId}}=data;
  const now=proof?Number(proof.latestTime):Math.floor(s.readAt/1000);
  const last=events.at(-1);
  const results=tx.phase==="confirmed"?tx.events:events.filter(e=>e.txHash===last?.txHash);
  const result=results.flatMap(e=>{
    if(e.kind==="rescued")return [`${nameOf(s.members,e.member)} ${formatTusd(e.amount)} aldı`];
    if(e.kind==="deferred")return [`${nameOf(s.members,e.member)} bekliyor`];
    if(e.kind==="repaid")return [`${nameOf(s.members,e.member)} ${formatTusd(e.amount)} geri ödedi`];
    return [];
  }).join(" · ") || (tx.phase==="confirmed" && tx.action==="priceDrop"?"Fiyat %10 düştü":tx.phase==="confirmed" && tx.action==="priceRise"?"Fiyat %5 yükseldi":results.some(e=>e.kind==="roundEnded")?"Bu turda yardım yapılmadı":"");
  const risk=BigInt(s.openRisk)+BigInt(s.realisedRisk);
  return <main className="page story" ref={pageRef}><KilimBand/>
    <header className="story-top"><img src="/kese-logo.png" alt="KESE" width="156"/><span className="netbadge">{chainId===10143?"Monad testnet":"Yerel Anvil"}</span>
    <button className="story-link" onClick={()=>document.querySelector<HTMLDialogElement>("#kese-intro")?.showModal()}>KESE nedir?</button>
    <button className="btn secondary" onClick={()=>setPanel("proofs")}>Kanıtlar</button></header>
    <h1>Kasada para varken <em>Begüm</em> neden bekliyor?</h1>
    <div className="story-stage"><section className="story-members">{s.members.map(m=><MemberCard key={m.name} m={m} s={s} now={now} busy={tx.phase==="pending"} pay={()=>void run("repay",m.name)}/>)}</section>
    <section className="story-center"><KeseMerkez s={s}/><ActionPanel chainId={chainId} s={s} tx={tx} run={(a,m)=>void run(a,m)}/><p className="story-result">{result}</p></section>
    <aside className="story-keeper"><div className="story-home" ref={homeRef}/><h2>Bekçi</h2><small>Üye kartına sürükle</small></aside></div>
    <footer className="story-foot"><strong>Son olay</strong><span>{last?(last.kind==="roundEnded"?`Tur ${last.round} kapandı · ${last.successes} yardım · kasa ${formatTusd(last.treasury)} tUSD`:result):"Henüz olay yok"}</span><button onClick={()=>setPanel("flow")}>Tüm karar akışı ▸</button></footer><KilimBand/>
    <BekciKuklasi chainId={chainId} containerRef={pageRef} homeRef={homeRef} order={[...MEMBER_NAMES]} labels={DISPLAY_NAME} speech={speech} notice={notice} onNext={next}/>
    {panel && <StoryDrawer panel={panel} select={setPanel} close={()=>setPanel(null)}>
      {panel==="proofs" && <section className="proof-context"><AddressLink chainId={chainId} address={addresses.kese}/> · Blok {s.blockNumber} · WMON {formatPrice8(s.price8)} $
      {s.priceStale && <button disabled={tx.phase==="pending"||Boolean(process.env.NEXT_PUBLIC_VERCEL_ENV)} onClick={()=>void run("refreshPrice")}>Fiyatı tazele</button>}<ProofList/></section>}
      {panel==="flow" && <DecisionFeed chainId={chainId} events={events} members={s.members} k0={s.k0} addresses={addresses} proof={proof}/>}
      {panel==="history" && <HistoryCard h={history}/>}
      {panel==="rules" && <><h3>Tekrar yardım eşiği</h3><p>Kasa {formatTusd(BigInt(s.k0)/2n)} tUSD veya üzerindeyken daha önce yardım alan üyeler yeniden değerlendirilebilir.</p>
      <h3>Ortak risk bütçesi</h3><p>{formatTusd(risk)} / {formatTusd(s.riskBudget)} tUSD</p><progress max={100} value={pct(risk,BigInt(s.riskBudget))}/><PreviewBox s={s} members={s.members}/></>}
    </StoryDrawer>}
  </main>;
}
