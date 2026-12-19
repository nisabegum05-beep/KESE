export const claims = {
  a:"Monad testnet’te çalışıyor",
  b:"Kararı sözleşme verir",
  f:"Bekçi ayrı adres",
};
export type Claim = keyof typeof claims;
export interface Evidence {
  ok: boolean;
  block: string;
  time: string;
  lines: string[];
  links: {label:string;url:string}[];
}
