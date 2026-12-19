# KESE · Ahilik dayanışma sandığı, Monad üzerinde

> **Monad testnet · chain 10143 · KESE [`0x5aef702751359c0133257f9b5f23E1f552414bCA`](https://testnet.monadscan.com/address/0x5aef702751359c0133257f9b5f23E1f552414bCA)**
> **Canlı arayüz (salt okunur): https://kese-beta.vercel.app**
> Bu repo Monad Blitz Kayseri v2 sırasında, 19 Aralık 2026'da yazıldı. Etkinlikten önce hazır olanlar [en sonda](#etkinlik-öncesi-ve-sırasında) açıklanıyor.

KESE, Ahilikteki dayanışma sandığından esinlenen, tek dönemlik ortak bir borç destek kasasıdır. Üyeler kasaya birer kez katkı koyar. Fiyat düşüp bir üyenin borç pozisyonu tasfiye sınırına yaklaşınca herkes `kurtar()` çağırabilir. Kime, ne kadar yardım edileceğine sözleşme karar verir. Teminat satılmaz: kasa borcun bir kısmını doğrudan borç havuzuna öder, üye de 7 gün içinde kasaya geri öder.

> Bu bir testnet demosudur. Tutarlar değersiz test tokenlarıdır (tUSD). KESE sigorta veya garanti değildir.

---

## Sorun

Borç-teminat protokollerinde sağlık faktörü (HF) 1'in altına düşen pozisyon tasfiye edilir. Aynı teminatı kullanan insanlar aynı fiyat düşüşünde birlikte zorlanır. Herkes kendi rezervini ayrı tutarsa, birinin parası yetmezken diğerininki boşta bekler.

Monad ana ağında 4 Aralık 2026 UTC, blok 127985700–127991699 aralığında 79 likidasyon olayı kaydedildi. Bunların 46'sı WMON teminat ve seçili stablecoin borç alt kümesinde; kayıtta 42 farklı adres var. Bu, günün tamamı değil, bir örnektir ([data/kese_mainnet.json](data/kese_mainnet.json)).

## KESE ne yapar

1. Üyeler katılırken birer kez 100 tUSD koyar. Kurulum kapanınca üye listesi ve başlangıç kasası **K0** sabitlenir; yönetici bundan sonra hiçbir yetkiye sahip değildir.
2. Bir üyenin HF'si **1,00 ile 1,05 arasına** girince herkes `kurtar()` çağırabilir. Fonksiyon parametre almaz; kimin çağırdığı kararı değiştirmez.
3. Sözleşme adayları kendisi okur, sıralar ve kuralları sabit bir sırayla uygular.
4. Uygun üyenin borcunu, HF'yi **1,10**'a çıkaracak kadar doğrudan borç havuzuna öder. Teminat yerinde kalır. Kasa üyeden alacaklı olur.
5. Üye 7 gün içinde aldığı tutarın **%1 fazlasını** öder. Ödemezse herkes kaydı kapatabilir; kayıp bir kez yazılır ve üye pasifleşir.
6. Dönem bitince kasa, temerrüde düşmeyen üyeler arasında **eşit** paylaşılır. Çekim sırası payı değiştirmez.

## KESE ne değildir

- **Sigorta veya garanti değildir.** Herkesi kurtarmaz. Kasa ya da ortak risk bütçesi yetmezse üye bekler.
- **Tasfiyenin kesin önleneceğini iddia etmez.** Kanıtlanan şey, yardım alan pozisyonun HF 1,10 hedefine ulaşmasıdır.
- **Gerçek bir kullanıcıyı kurtarmadı.** Demo yalnız Monad testnet'te, test tokenları ve test borç havuzuyla (`TestHavuz`) çalışır. Ana ağ verisi yalnız okunur; ana ağa işlem gönderilmez.
- **Fiyat gerçek piyasadan gelmez.** `TestOracle`'ın sahibi demo adresidir; arayüzdeki fiyat düğmeleri bu test oracle'ını değiştirir.
- Kredi ürünü, faiz stratejisi, yeni token, puan, NFT, kefil ya da çoklu varlık yoktur. Dönem içinde erken çıkış yoktur.
- Risk parametreleri (%10 ortak risk, %50 tekrar eşiği) kalibre edilmemiştir.

---

## Akış

### Bir dönemin yaşam döngüsü

```mermaid
flowchart TD
  A["Kurulum: her üye katil() ile 100 tUSD koyar"] --> B["kurulumuKapat(): K0 ve üye listesi sabitlenir, yönetici yetkisi biter"]
  B --> C["Açık dönem"]
  C --> D{"Bir üyenin HF'si 1,00 ile 1,05 arasında mı?"}
  D -- hayır --> C
  D -- evet --> E["Herkes kurtar() çağırabilir: elle veya bekçi"]
  E --> F["Sözleşme adayları sıralar ve kuralları uygular"]
  F --> G["Borç doğrudan havuza ödenir, teminat yerinde kalır, HF 1,10 olur"]
  G --> H{"7 gün içinde ode()?"}
  H -- evet --> I["Kasa R + %1 geri alır"]
  H -- hayır --> J["vadeDoldur(): kayıp bir kez yazılır, üye pasifleşir"]
  I --> C
  J --> C
  C --> K["Dönem biter, yeni yardım kapanır"]
  K --> L["Açık kayıt kalmayınca hesaplas(): eşit pay dondurulur"]
  L --> M["payCek(): her hak sahibi bir kez çeker"]
```

### `kurtar()` nasıl karar verir

```mermaid
flowchart TD
  K["kurtar()"] --> Q{"Kurulum kapalı ve dönem sürüyor mu?"}
  Q -- hayır --> REV["revert"]
  Q -- evet --> BAL{"Token bakiyesi muhasebedeki kasayı karşılıyor mu?"}
  BAL -- hayır --> GAP["BakiyeAcigi: tur yardımsız biter"]
  BAL -- evet --> S["Penceredeki üyeleri sırala: 1. hiç yardım almamış 2. düşük HF 3. düşük üye no"]
  S --> N["Sıradaki aday: R, bahşiş ve risk hesaplanır"]
  N --> C1{"Açık kaydı yok mu?"}
  C1 -- hayır --> SKIP["Atla: sebep zincire yazılır"]
  C1 -- evet --> C2{"Borç en çok 2.000 tUSD mi?"}
  C2 -- hayır --> SKIP
  C2 -- evet --> C3{"Dönemlik hak 500 tUSD'yi aşmıyor mu?"}
  C3 -- hayır --> SKIP
  C3 -- evet --> C4{"İlk yardım mı, değilse kasa × 2 ≥ K0 mı?"}
  C4 -- hayır --> SKIP
  C4 -- evet --> C5{"Kasa ≥ R + bahşiş mi?"}
  C5 -- hayır --> SKIP
  C5 -- evet --> C6{"Açık + kesin risk + e ≤ K0 / 10 mu?"}
  C6 -- hayır --> SKIP
  C6 -- evet --> PAY["havuz.repay(R): borç tam R düştü mü, teminat aynı mı, HF ≥ 1,10 mu?"]
  PAY -- hayır --> UNDO["Bu üyenin tüm etkileri geri alınır: HAVUZ_HATA"]
  PAY -- evet --> TIP["Çağırana bahşiş, Yardim olayı"]
  TIP --> MORE{"Aday kaldı ve 3 başarıya ulaşılmadı mı?"}
  SKIP --> MORE
  UNDO --> MORE
  MORE -- evet --> N
  MORE -- hayır --> END["TurBitti olayı"]
```

Bekleme sebepleri zincirde okunur: `ACIK_KAYIT`, `BORC_LIMIT`, `HAK_YETERSIZ`, `TEKRAR_ESIK`, `YETERSIZ_KASA`, `ORTAK_RISK`, `HAVUZ_HATA`, `TUR_DOLU`. Salt okunur `tara()` aynı kurallarla önizleme verir; arayüz ve bekçi bunu kullanır.

### Sistem

```mermaid
flowchart LR
  subgraph TN["Monad testnet, chain 10143"]
    KS["Kese.sol"] --> HV["TestHavuz"]
    HV --> OR["TestOracle"]
    KS --> TU["tUSD"]
  end
  U["Tarayıcı"] -->|"okuma: /api/state, /api/proof, /api/dogrula"| W["Next.js sunucusu, test anahtarları yalnız burada"]
  U -->|"/api/action: test işlemi"| W
  W -->|"RPC ve yedek RPC'ler"| KS
  BK["Bekçi süreci, ayrı adres"] -->|"tara() okur, uygunsa kurtar() gönderir"| KS
  W -.->|"salt okunur"| AR["Monad ana ağı arşivi"]
```

---

## Hesaplar

Tutarlar 6 ondalıklı tUSD, HF 18 ondalıklıdır. Bütün bölmeler sözleşmedeki gibi aşağı, R ise yukarı yuvarlanır.

### Sağlık faktörü (`TestHavuz.saglik`)

```
teminatTabanı = floor(teminatWei × fiyat8 / 1e18)
borçTabanı    = borç6 × 100
HF18          = floor( floor(teminatTabanı × 7500 / 10000) × 1e18 / borçTabanı )
```

Kısaca: **HF = teminat × fiyat × 0,75 / borç.** HF fiyatla doğru orantılıdır.

### Gereken yardım R (`Kese.gerekenR`)

```
hBps = floor(HF18 / 1e14)                     // 1,03 → 10300
R    = ceil( (11000 − hBps) × borç6 / 11000 )
```

R ödendikten sonra borç `borç × hBps / 11000` olur; teminat değeri değişmediği için HF 1,10'a çıkar.

### Bahşiş, ücret, risk

```
bahşiş = floor(R / 200)          // %0,5, kurtar() çağırana anında
ücret  = floor(R / 100)          // %1, geri ödemede
çıkış  = R + bahşiş              // kasadan çıkan
e      = max(0, çıkış − 100)     // üyenin katkısını aşan risk
B      = K0 / 10                 // ortak risk bütçesi
tekrar yardım şartı: kasa × 2 ≥ K0
```

### Çözülmüş örnek: v3 sahnesi, Tur 1 (fiyat 0,90)

Teminat ve borç değerleri zincirdeki `TestHavuz`'dan okunmuştur.

| Üye | Teminat | Borç | HF önce | R | Bahşiş | HF sonra | Karar |
|---|---:|---:|---:|---:|---:|---:|---|
| Sude | 1.678,52 | 1.100,00 | 1,03 | 70,00 | 0,35 | 1,10 | yardım |
| Feyza | 2.542,22 | 1.650,00 | 1,04 | 90,00 | 0,45 | 1,10 | yardım |
| Begüm | 1.662,22 | 1.100,00 | 1,02 | 80,00 | 0,40 | — | bekler: `TEKRAR_ESIK` |

- Sude: 1.678,52 × 0,90 × 0,75 / 1.100 = **1,03**. R = (11000 − 10300) × 1.100 / 11000 = **70,00**. Sonra 1.133,00 / 1.030 = **1,10**.
- Sıra: Sude ve Feyza hiç yardım almamış, önce onlar değerlendirilir; aralarında HF'si düşük olan Sude öndedir.
- Begüm'ün önceki dönemden 1 yardım geçmişi var (sahne kurulumunda `gecmisTanimla`). Sıra ona geldiğinde kasa 139,20'dir: 139,20 × 2 = 278,40, K0'ın (300) altında. Eşiğe 10,80 eksik, bu yüzden bekler. Yardım için 80,40 yeterdi; bekleten şey nakit değil, kuraldır.

### Kasa defteri (v3)

| Adım | Hareket | Kasa |
|---|---:|---:|
| Başlangıç, 3 × 100 | | 300,00 |
| Tur 1 · Sude | −70,00 − 0,35 | 229,65 |
| Tur 1 · Feyza | −90,00 − 0,45 | 139,20 |
| Feyza geri öder | +90,90 | 230,10 |
| Tur 2 · Begüm (230,10 × 2 ≥ 300) | −80,00 − 0,40 | 149,70 |

Arayüzdeki "Kasa hesabı tutuyor" doğrulaması bu yolu makbuzlardan yeniden kurar ve zincirdeki kasayla karşılaştırır.

### Neden ortak kasa?

Üç pozisyon 1,10 hedefi için 126, 70 ve 90 tUSD istesin:

| | Ayrı rezervler (her biri 100) | Tek kasa (300) |
|---|---|---|
| 126'lık pozisyon | kendi 100'ü yetmez | karşılanır |
| Hedefe ulaşan | 3'te 2 | 3'te 3 (hepsi ilk yardım adayıysa) |
| Toplam çıkış | — | 126,63 + 70,35 + 90,45 = 287,43 |
| Açık risk | — | 26,63 (bütçe 30) |
| Kalan | — | 12,57 |

Bu karşılaştırma hedefe erişimi gösterir; ek bir tasfiyenin kesin önlendiğini göstermez.

### Herkes aynı anda zorlanırsa

150 üye, her biri 2.000 tUSD borçlu ve 100 katkılı: K0 = 15.000, risk bütçesi 1.500. Hepsi aynı HF'de, ara tahsilat yok:

| HF | Kişi başı R | Yalnız nakit | Nakit + risk bütçesi | Kapsama | En az çağrı |
|---|---:|---:|---:|---:|---:|
| 1,0499 | 91,090910 | 150 | 150 | %100 | 50 |
| 1,0400 | 109,090910 | 136 | 136 | %90,7 | 46 |
| 1,0200 | 145,454546 | 102 | 32 | %21,3 | 11 |
| 1,0000 | 181,818182 | 82 | 18 | %12 | 6 |

`C = R + bahşiş`, `E = max(0, C − 100)`, yardım sayısı = `min(150, floor(15000 / C), floor(1500 / E))`; çağrı başına en çok 3 yardım. HF 1,02'de 32 yardımdan sonra kasada nakit kalır ama risk bütçesi bir sonrakine yetmez. Bu yüzden "herkesi kurtarır" denemez. Bekçi gecikmesi, ikinci bir düşüş ve gas tabloya dahil değildir.

### Tarihsel örnek (ana ağ, salt okunur)

Monad ana ağındaki Neverland borç havuzunda, blok 127990982'de bir pozisyon: borç 1.752,598677 USDC, HF ≈ 1,020509. Aynı formülle:

```
hBps = 10205
R    = ceil(795 × 1.752,598677 / 11000) = 126,665087
bahşiş dahil çıkış = 127,298412   →   risk e = 27,298412  (300'lük kasanın 30'luk bütçesine sığar)
```

Kanıtlar panelindeki "Tarihsel hesap" bu borcu ana ağ arşivinden yeniden okur ve R'yi yeniden hesaplar. **Sınır:** Bu pozisyon o an 100 USDC ile de HF 1'in üstünde kalırdı. Kanıtlanan, 1,10 hedefine erişimdir; sonraki bir satışın kesin önleneceği kanıtlanmadı.

---

## Canlı demo (Monad testnet)

Güncel sahne, v4 ([contracts/deployments/10143.json](contracts/deployments/10143.json)):

| Sözleşme | Adres |
|---|---|
| KESE | `0x5aef702751359c0133257f9b5f23E1f552414bCA` |
| Test borç havuzu | `0x015fcF64728DDa16E78958F982bBc9370f3A3457` |
| Test oracle | `0x17cc506C75c8CC4562a6068413c7686d857B66eA` |
| tUSD | `0x23D21a4dE2ABB2637ff0cCb716F7B4ed09Ae88b6` |
| Demo (elle çağıran) | `0xF81c7D83ba4709C71003D9cfD48557c9599f7B96` |
| Bekçi | `0x000E2ba558Eb0dF399C27ecFe68b690F33217d3d` |

Zincirde üye anahtarları `ayse`, `zeynep`, `mehmet`; arayüzde **Begüm**, **Sude**, **Feyza** olarak görünür.

```mermaid
sequenceDiagram
  participant D as Demo adresi
  participant O as TestOracle
  participant K as Kese
  participant H as TestHavuz
  participant F as Feyza
  D->>O: fiyatAyarla, 1,00 → 0,90
  D->>K: kurtar(), Tur 1
  K->>H: repay Sude 70 ve Feyza 90
  Note over K: Begüm bekler, TEKRAR_ESIK
  F->>K: ode, 90,90
  D->>K: kurtar(), Tur 2
  K->>H: repay Begüm 80
```

v4 başlangıcı (zincirden okundu): kasa 300, fiyat 1,00, açık kayıt yok. Begüm'ün önceki dönemden 1 yardımı ve 300 kullanılmış hakkı var; Sude ve Feyza ilk kez. Feyza'nın cüzdanında geri ödeme için 91 tUSD var.

Önceki sahne v3'ün turları (KESE `0x2dC9137D7BeEa80869CF10dB1d87770eea067886`, kayıt: [contracts/deployments/10143-v3.json](contracts/deployments/10143-v3.json)):

| Tur | Tx | Sonuç |
|---|---|---|
| 1 | [`0xdd660de3…b7dd2e`](https://testnet.monadscan.com/tx/0xdd660de3c56b689ab872da8e505991bd574343b61d6e37d14ab5ffee41b7dd2e) | Sude 70, Feyza 90 tUSD; Begüm `TEKRAR_ESIK` ile bekledi |
| — | [`0x1e5336d7…d9815e`](https://testnet.monadscan.com/tx/0x1e5336d794531926e7100868ab7a574103673345d42b945c9ba3696f0bd9815e) | Feyza 90,90 tUSD geri ödedi |
| 2 | [`0x26d84816…212da6`](https://testnet.monadscan.com/tx/0x26d84816fe709ae3739113e614674e25eb6940adac04c86674b1f7f93c212da6) | Begüm 80 tUSD |
| 3 | [`0x5cffd91a…09e4ae`](https://testnet.monadscan.com/tx/0x5cffd91a4915dd2f719d7c4f84fcc65bf430104f474f32205ee9e0b3d009e4ae) | yardım yok |
| 4 | [`0xf7a58ead…b2fdc`](https://testnet.monadscan.com/tx/0xf7a58eade2e47405c09db5fcb550587338d2b4853c2eecd9d8cf9698b70b2fdc) | yardım yok (HF 0,89, pencere dışı) |

v3 turlarının hepsi demo adresinden gönderildi. **Bekçinin otomatik gönderdiği tur** bir önceki sahnede (v2, KESE `0x3639Efa35F9cBDc38652af189CCd7C8f09c7A7BD`) kayıtlıdır: [`0x1fa986ef…f1730648`](https://testnet.monadscan.com/tx/0x1fa986ef7724c244b55f038ff440c7532bb3380b48b12da2075859d9f1730648). Aynı prova, elle gönderilen bir turu (2 yardım, gasUsed 617.914) ve bekçinin turunu (1 yardım, gasUsed 372.197) içerir: [docs/testnet-rehearsal-1.md](docs/testnet-rehearsal-1.md).

### Arayüzde

**https://kese-beta.vercel.app** salt okunur bir yayındır: sunucuda özel anahtar yoktur. Zincir durumu, karar akışı ve yedi doğrulama çalışır; işlem gönderen düğmeler kapalıdır ve `/api/action` 403 döner. İşlemler yerel demoda (`npm run dev`) gönderilir.

- **Fiyatı %10 düşür / Fiyatı %5 yükselt:** test oracle'ına gerçek bir `fiyatAyarla` işlemi gönderir. HF ekranda hesaplanmaz; işlemden sonra havuzdan okunur.
- **KESEYİ AÇ:** `kurtar()` gönderir, makbuzdaki olayları gösterir.
- **Öde:** açık kaydı olan ve cüzdanında yeterli tUSD bulunan üye adına `ode()` gönderir.
- **Bekçi kuklası:** üye kartına sürüklenince o üyenin zincirdeki durumunu anlatır; işlem göndermez.
- **Kanıtlar:** yedi salt okunur doğrulama: ağ, karar yetkisi, teminat, borç, kasa defteri, bekçi adresi, tarihsel hesap. Hiçbiri işlem göndermez.

Fiyat bir saatten eskiyse (`MAX_YAS = 3600`) oracle okuması geri çevrilir ve `kurtar()` çalışmaz. Kanıtlar panelindeki **Fiyatı tazele** fiyatı değiştirmeden zaman damgasını yeniler.

---

## Çalıştırma

Gerekenler: Node 20+, Foundry.

```bash
npm install
cp .env.example .env        # değerleri yalnız yerelde doldur; .env repoya girmez
npm run dev                 # arayüz: http://localhost:3000
npm run keeper              # bekçi, ayrı terminal
```

`.env.example` yalnız değişken adlarını içerir: `RPC_URL`, `CHAIN_ID`, `DEMO_PK`, `BEKCI_PK`, `KEEPER_POLL_MS`.

Herkese açık Monad testnet RPC'leri istek sınırına sık takılır. Web sunucusu `RPC_URL`'den sonra bilinen testnet RPC'lerini sırayla yedek olarak dener ([apps/web/lib/server/rpcUrls.ts](apps/web/lib/server/rpcUrls.ts)). Bekçiyi web'den farklı bir RPC ile çalıştırmak gönderim hatalarını azaltır:

```bash
RPC_URL=https://rpc-testnet.monadinfra.com npm run keeper
```

### Repo

```
contracts/          Foundry: Kese.sol ve test mock'ları (TestToken, TestOracle, TestHavuz), sahne scripti
packages/shared/    ABI, zincir ayarları, durum okuma (web ve bekçi ortak)
services/keeper/    Bekçi: tara() önizlemesinde uygulanabilir yardım varsa kurtar() gönderir
apps/web/           Next.js arayüzü ve sunucu uçları
data/, scripts/     Ana ağdan salt okunur alınmış kayıt ve onu yeniden okuyan Python aracı
docs/               Testnet provası ve ekran görüntüleri
```

## Testler

```bash
npm run test:contracts   # Foundry: 45 test
npm test                 # shared 9, bekçi 5, web 15 test
```

Son çalıştırma: 19 Aralık 2026, 74 testin 74'ü geçti.

## Güvenlik ve veri ilkeleri

- Yalnız Monad testnet ve test tokenları. Ana ağa işlem gönderilmez; ana ağ verisi yalnız okunur.
- Özel anahtarlar yalnız yerel sunucuda `.env`'den okunur; tarayıcıya gönderilmez, repoya girmez.
- Arayüzdeki her sayı zincirden ya da makbuzlardan gelir. Sonuçlar zamanlayıcıyla veya sabit metinle taklit edilmez.
- Sözleşmede yönetici yetkisi kurulumla sınırlıdır. `kurulumuKapat()` geri alınamaz.

## Bilinen sınırlar

- Fiyat, borç ve teminat test mock'larından gelir. Gerçek bir borç protokolüne bağlı değildir.
- v3'te ve v4'te bekçi henüz işlem göndermedi; bekçi bir tur gönderene kadar "Bekçi ayrı adres" doğrulaması başarısız görünür. Bekçinin gönderdiği tur v2'dedir.
- v3'te Begüm ve Sude'nin açık kaydı var ve cüzdanlarında tUSD yok, bu yüzden **Öde** kapalıdır. Feyza daha önce yardım aldı; kasa 149,70 ile yarı çizginin (150,00) altında olduğundan yeni yardım için bekler.
- **Geri ödememe teşviki çözülmedi.** Örnek: 126 alan üyenin borcu 127,26'dır. Diğerleri sorunsuzsa ve o öderse dönem sonu payı 100,21 olur. Üyeliğin başka bir değeri yoksa ödemeyip payından vazgeçmek ona 27,05 daha avantajlı olabilir. Gerçek para için tahsilat ve kimlik teşvikleri gerekir.
- İlk yardım önceliği, aynı şokta en riskli üyeyi bekletebilir. Kural ilk kez destek alacakları öne alır; en çok kişiyi kurtarmayı garanti etmez.
- Hak sahibi kalmazsa kasanın kalanı ayrı raporlanır, yöneticiye gitmez. Bu uç durumun kalıcı çözümü yok; gerçek fonla kullanılmamalı.
- Önceki denemelerden kalan v1 (`0x4ee51EED185882fa53734A09037d8046B7b93F7b`) ve kayıt dosyasına girmemiş bir KESE dağıtımı (`0x774c95E1C2da7EBb3c7F29592D5f292701c9017E`) testnet'te durur; demoda kullanılmaz.

## Gelecek vizyonu

Bunlar plan, henüz yapılmış iş değil.

1. **Gerçek havuza bağlanmak.** Monad ana ağındaki bir borç protokolüne `repay(onBehalfOf)` ile bağlanmak ve gerçek bir fiyat beslemesi kullanmak. Gerçek fondan önce: bağımsız güvenlik denetimi, tahsilat ve kimlik teşvikleri, hak sahibi kalmayan kasa için kalıcı çözüm.
2. **Çok dönem.** Dönem sonunda hesaplaşıp yeni döneme geçmek. Üye geçmişini taşımak için `gecmisTanimla` zaten var.
3. **Parametre kalibrasyonu.** 1,00–1,05 penceresi, 1,10 hedefi, %50 tekrar eşiği ve %10 risk bütçesini ana ağ likidasyon verisiyle geriye dönük test etmek. `data/` ve `scripts/kese_replay.py` başlangıç noktası.
4. **Bekçi ağı.** Birden çok bağımsız bekçi. Bahşiş ilk geçerli çağrıyı ödüllendirir; aynı üyeye ikinci ödeme sözleşmede zaten engelli.
5. **Ölçek.** Sözleşme 200 üyeye kadar tasarlandı. Aday tarama ve sıralamanın gas maliyeti büyük gruplarda henüz ölçülmedi.
6. **Kendi cüzdanıyla imza.** Bugün demo sunucusu test anahtarlarıyla imzalıyor. Gerçek kullanımda her üye katılımı ve geri ödemeyi kendi cüzdanıyla imzalar.
7. **Topluluk.** Esnaf odaları, kooperatifler, öğrenci toplulukları gibi birbirini tanıyan küçük gruplar: Ahilikteki ortak sandığın zincir üstündeki karşılığı.

## Etkinlik öncesi ve sırasında

**Etkinlikten önce bir tasarım belgesinde hazırdı (repoda değil):** ürün fikri ve kapsamı, ekonomik hesaplar ve Python deneyleri, Monad ana ağından alınmış likidasyon kaydı ve bu kaydı yeniden okuyan Python aracı.

**Etkinlik sırasında yapıldı (19 Aralık 2026):** Çalışma alanı 11.10'da boştu, git yoktu ([PLAN.md](PLAN.md)). İlk commit 11.44'te: sözleşmeler ve kabul testleri. Ana ağ kaydı ve Python aracı 11.59'da repoya eklendi (`data/`, `scripts/`). Testnet dağıtımları, bekçi, web arayüzü, doğrulama paneli ve bu README etkinlik sırasında yazıldı. Bütün geçmiş: `git log --reverse`.
