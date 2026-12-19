"use client";
import {useState} from "react";
import {claims,type Claim,type Evidence} from "@/lib/claims";
export function ProofList(){
  const [busy,setBusy]=useState<Claim|null>(null);
  const [results,setResults]=useState<Partial<Record<Claim,Evidence|string>>>({});
  const ids=Object.keys(claims) as Claim[];
  const [running,setRunning]=useState(false);
  const passed=Object.values(results).filter(r=>typeof r!=="string" && r.ok).length;
  async function check(id:Claim){
    setBusy(id);
    try{
      const response=await fetch("/api/dogrula?id="+id,{cache:"no-store"});
      const body=await response.json();
      if(!response.ok)throw Error(body.error);
      setResults(r=>({...r,[id]:body}));
    }catch{setResults(r=>({...r,[id]:"Doğrulanamadı · "+new Date().toLocaleTimeString("tr-TR")}));}
    finally{setBusy(null);}
  }
  async function all(){
    setRunning(true);setResults({});
    try{for(const id of ids)await check(id);}finally{setRunning(false);}
  }
  return <section className="proof-list"><p>Salt okunur kontroller. Hiçbiri işlem göndermez.</p><div className="verify-all"><button disabled={running || busy!==null} className="btn primary" onClick={()=>void all()}>Hepsini doğrula</button><strong aria-live="polite">{passed}/{ids.length} doğrulandı</strong></div>
  {(Object.entries(claims) as [Claim,string][]).map(([id,title])=>{
    const r=results[id];return <article key={id}><header><h3>{title}</h3><button className="verify-btn" disabled={running || busy!==null} onClick={()=>void check(id)}>{busy===id?"kontrol ediliyor…":"Doğrula"}</button></header>
    {busy!==id && r && <div aria-live="polite">{typeof r==="string"?r:<><strong>{r.ok?"✓ Doğrulandı":"✗ İddia karşılanmadı"}</strong>
    {r.lines.map((l,i)=><p key={i}>{l}</p>)}<small>Blok {r.block} · {new Date(r.time).toLocaleString("tr-TR")} · blok zamanı</small>
    <div>{r.links.map(l=><a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label} </a>)}</div></>}</div>}</article>;
  })}</section>;
}
