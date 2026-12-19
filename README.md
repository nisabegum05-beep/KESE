# KESE

Ahilikteki dayanışma sandığından esinlenen, tek dönemlik ortak borç destek kasası. Monad testnet üzerinde çalışır.

Üyeler kasaya birer kez katkı koyar. Fiyat düşüp bir üyenin borç pozisyonu tasfiye sınırına yaklaşınca herkes `kurtar()` çağırabilir. Kimin yardım alacağına sözleşme karar verir. Teminat satılmaz; kasa borcun bir kısmını doğrudan borç havuzuna öder, üye de 7 gün içinde kasaya geri öder.

> Bu bir testnet demosudur. Tokenlar değersiz test tokenlarıdır (tUSD). KESE sigorta veya garanti değildir.

## Nasıl çalışır

| Kural | Değer | Kaynak |
|---|---|---|
| Üye katkısı | 100 tUSD, bir kez | `KATKI` |
| Kurtarma penceresi | 1,00 ≤ HF < 1,05 | `HF_ALT`, `HF_UST` |
| Yardım sonrası hedef HF | 1,10 | `HF_HEDEF` |
| Geri ödeme | alınan tutar + %1, 7 gün içinde | `VADE`, `ode()` |
| Çağırana bahşiş | yardımın %0,5'i | `tip = principal / 200` |
| Tekrar yardım eşiği | daha önce yardım alan üye, kasa başlangıç kasasının (K0) yarısının altındayken bekler | `TEKRAR_ESIK` |
| Ortak risk bütçesi | K0 / 10 | `riskButcesi` |
| Çağrı başına en çok yardım | 3 | `AZAMI_BASARI` |

`kurtar()` parametre almaz ve kimin çağırdığına bakmaz. Aynı kararı elle basılan düğme de bekçi süreci de verir. Sözleşme adayları sırayla değerlendirir; her yardım kasadan düşülür ve sonraki aday kalan kasaya göre değerlendirilir. Yardım alamayan üye için zincire bir sebep yazılır (örneğin `TEKRAR_ESIK`).

## Repo

```
contracts/          Foundry · Kese.sol ve test mock'ları (TestToken, TestOracle, TestHavuz)
packages/shared/    ABI, zincir ayarları, durum okuma (web ve bekçi ortak)
services/keeper/    Bekçi: HF'yi izler, pencere açılınca kurtar() gönderir
apps/web/           Next.js arayüzü ve sunucu uçları (/api/state, /api/action, /api/proof, /api/dogrula)
data/               Ana ağdan salt okunur alınmış tarihsel örnek
docs/               Testnet provası ve ekran görüntüleri
```

## Çalıştırma

Gerekenler: Node 20+, Foundry.

```bash
npm install
cp .env.example .env        # değerleri yalnız yerelde doldur; .env repoya girmez
npm run dev                 # arayüz: http://localhost:3000
npm run keeper              # bekçi (ayrı terminal)
```

`.env.example` yalnız değişken adlarını içerir: `RPC_URL`, `CHAIN_ID`, `DEMO_PK`, `BEKCI_PK`, `KEEPER_POLL_MS`. Özel anahtarlar yalnız yerel sunucuda okunur; tarayıcıya gönderilmez.

**RPC notu.** Herkese açık Monad testnet RPC'leri istek sınırına sık takılır. Web sunucusu `RPC_URL`'den sonra bilinen testnet RPC'lerini sırayla yedek olarak dener (`apps/web/lib/server/rpcUrls.ts`); `RPC_URL` virgülle ayrılmış liste de olabilir. Bekçiyi web'den farklı bir RPC ile çalıştırmak gönderim hatalarını azaltır:

```bash
RPC_URL=https://rpc-testnet.monadinfra.com npm run keeper
```

`monad-testnet.drpc.org` okuma için iyidir ama gas tahminini reddeder; işlem göndermek için kullanılmaz.

## Arayüz

- **Fiyatı %10 düşür / Fiyatı %5 yükselt:** Test oracle'ına gerçek bir `fiyatAyarla` işlemi gönderir. HF ekranda hesaplanmaz, işlemden sonra havuzdan okunur.
- **KESEYİ AÇ:** `kurtar()` çağrısı gönderir ve makbuzdaki olayları gösterir.
- **Öde:** Açık kaydı olan ve cüzdanında yeterli tUSD bulunan üye adına `ode()` çağrısı gönderir.
- **Bekçi kuklası:** Üye kartına sürüklenince o üyenin zincirdeki durumunu anlatır; işlem göndermez.
- **Kanıtlar:** Yedi salt okunur doğrulama (ağ, karar yetkisi, teminat, borç, kasa defteri, bekçi adresi, tarihsel hesap). Hiçbiri işlem göndermez.

Fiyat bir saatten eskiyse (`MAX_YAS = 3600`) sözleşme `kurtar()`'ı geri çevirir. Kanıtlar panelindeki **Fiyatı tazele** fiyatı değiştirmeden zaman damgasını yeniler.

## Zincir üstü kayıtlar (Monad testnet, chain 10143)

Güncel sahne, v3 (`contracts/deployments/10143.json`):

| Sözleşme | Adres |
|---|---|
| KESE | `0x2dC9137D7BeEa80869CF10dB1d87770eea067886` |
| Test havuzu | `0x9691c827D7dfB38c88b7d3F71679CD8bc261B57D` |
| Test oracle | `0x0981cB9CA336Dca3E00aD13B2A4aF52841F8C123` |
| tUSD | `0xA7818119249A52c67Fb9abE19D0a1A7C1dFE1449` |
| Demo (elle çağıran) | `0xF81c7D83ba4709C71003D9cfD48557c9599f7B96` |
| Bekçi | `0x000E2ba558Eb0dF399C27ecFe68b690F33217d3d` |

v3 turları (hepsi zincirden okundu):

| Tur | Tx | Sonuç |
|---|---|---|
| 1 | `0xdd660de3c56b689ab872da8e505991bd574343b61d6e37d14ab5ffee41b7dd2e` | Sude 70, Feyza 90 tUSD yardım aldı; Begüm `TEKRAR_ESIK` ile bekledi |
| — | `0x1e5336d794531926e7100868ab7a574103673345d42b945c9ba3696f0bd9815e` | Feyza 90,90 tUSD geri ödedi |
| 2 | `0x26d84816fe709ae3739113e614674e25eb6940adac04c86674b1f7f93c212da6` | Begüm 80 tUSD yardım aldı |
| 3 | `0x5cffd91a4915dd2f719d7c4f84fcc65bf430104f474f32205ee9e0b3d009e4ae` | yardım yok |
| 4 | `0xf7a58eade2e47405c09db5fcb550587338d2b4853c2eecd9d8cf9698b70b2fdc` | yardım yok (HF 0,89, pencere dışı) |

Kasa: 300 → 229,65 → 139,20 → 230,10 → 149,70 tUSD.

Bekçinin otomatik `kurtar()` gönderdiği tur, önceki sahnede (v2, KESE `0x3639Efa35F9cBDc38652af189CCd7C8f09c7A7BD`) kayıtlıdır: `0x1fa986ef7724c244b55f038ff440c7532bb3380b48b12da2075859d9f1730648`. Ayrıntılar: [docs/testnet-rehearsal-1.md](docs/testnet-rehearsal-1.md).

## Tarihsel örnek

`data/kese_mainnet.json`, Monad ana ağındaki gerçek bir borç havuzundan (chain 143) salt okunur alınmış olayları içerir. Kanıtlar panelindeki "Tarihsel hesap", ana ağ blok 127990982'deki borcu yeniden okur ve kayıtla karşılaştırır. Ana ağa hiçbir işlem gönderilmez.

## Testler

```bash
npm run test:contracts   # Foundry: 45 test
npm test                 # shared 9, keeper 5, web 15 test
```

## Bilinen sınırlar

- Fiyat, borç ve teminat test mock'larından gelir (`TestOracle`, `TestHavuz`). Oracle'ın sahibi demo adresidir; fiyat düğmeleri gerçek bir piyasayı değil, bu test oracle'ını değiştirir.
- v3'te bekçi henüz işlem göndermedi; bu yüzden "Bekçi ayrı adres" doğrulaması v3'te başarısız görünür. Bekçinin gönderdiği tur v2'dedir (yukarıda).
- v3'te Begüm ve Sude'nin açık kaydı var ve cüzdanlarında tUSD yok, bu yüzden **Öde** kapalıdır. Feyza daha önce yardım aldı ve kasa 149,70 tUSD ile yarı çizginin (150,00) altında olduğundan yeni yardım için bekler.
- Önceki denemelerden kalan v1 (`0x4ee51EED185882fa53734A09037d8046B7b93F7b`) ve kayıt dosyasına girmemiş bir KESE dağıtımı (`0x774c95E1C2da7EBb3c7F29592D5f292701c9017E`) testnet'te durur; demoda kullanılmaz.
