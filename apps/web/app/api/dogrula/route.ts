import {claims,type Claim} from "@/lib/claims";
import {verify} from "@/lib/server/verify";
import {jsonResponse} from "@/lib/server/json";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  const id=new URL(request.url).searchParams.get("id");
  if(!id || !Object.hasOwn(claims,id))return jsonResponse({error:"Geçersiz iddia"},400);
  try{return jsonResponse(await verify(id as Claim));}
  catch{return jsonResponse({error:"Doğrulanamadı · zincir okuması veya eksiksiz makbuz dizini alınamadı.",attemptedAt:new Date().toISOString()},502);}
}
