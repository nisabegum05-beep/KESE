export const claims = {
  a:"Monad testnet’te çalışıyor",
  b:"Kararı sözleşme verir",
  c:"Teminat satılmadı",
  d:"Borç gerçekten azaldı",
  e:"Kasa hesabı tutuyor",
  f:"Bekçi ayrı adres",
  g:"Tarihsel hesap",
};
export type Claim = keyof typeof claims;
export interface Evidence {
  ok: boolean;
  block: string;
  time: string;
  lines: string[];
  links: {label:string;url:string}[];
}
