# KESE bağımsız denetimi · 19 Aralık 2026

**Teslime hazır değil.** İncelenen sürüm `63c7371`. Sözleşmeler temiz derlemeden geçti, 44 test geçti ve Monad testnet üzerinde KESE dahil dört dağıtım doğrulandı. Depoda jüri üyesinin çalıştırabileceği arayüz, otomatik bekçi, kullanıcı akışının testnet makbuzları ve teslim videosu bulunmuyor. PLAN.md:15–20 bu işleri zaten açık gösteriyor.

**Kabul kaynağı.** Kullanıcının paylaştığı [KESE.md](/Users/nisabegumerkilic/Desktop/KESE.md) esas alındı. SHA-256 özeti `544e89258563b5fe199fa686a7547db840d842d4b42fbfb579e52ce71dfb561d`. Tablodaki satır numaraları bu sürüme aittir.

## Tamamlanma ölçüsü

Aşağıdaki 16 kabul grubuna eşit ağırlık verdim. Yalnız sonucu gözlenen gruplar 1, kısmi, eksik ve doğrulanamayanlar 0. **8/16 = %50 kanıtlanmış grup tamamlanması.** Yüzde, şartnamedeki kabul gruplarının tam karşılanma oranını ölçer. Kısmi gruplarda tamamlanan alt işler tabloda ayrıca gösterilmiştir. P0–P3 öncelikleri açık bulgulara aittir.

| # | Kabul grubu (KESE.md satırı) | Sonuç ve kanıt |
|---|---|---|
|1|Araçlar, dört sözleşme, derleme (50–54)|Geçti. Solc 0.8.24 ile 45 dosya. TestToken.sol:11, TestOracle.sol:32, TestHavuz.sol:66, Kese.sol:149.|
|2|Üyelik, sermaye, hak, kurulum (55)|Kısmi, P1. Normal akışta katkı 100, üst sınırlar 200 üye ve 2.000 borç, hak 500. Kese.sol:159–188. Dönem-kurulum çakışması aşağıda.|
|3|HF, pencere ve R (54–58)|Geçti. TestHavuz.sol:65–71, Kese.sol:193–197,211. KeseRisk.t.sol:86–110 ve KeseEk.t.sol:55–73.|
|4|Öncelik, çağırandan bağımsız karar ve tur sınırı (56–61)|Geçti. Kese.sol:202–237,261–279,297–312. KeseDemo.t.sol:107–150 ve KeseRisk.t.sol:127.|
|5|Kasa, tekrar eşiği ve ortak bütçe (58–59,76–81)|Geçti. Kese.sol:187,245–256,300. KeseEk.t.sol:90–103, KeseRisk.t.sol:24–85.|
|6|Borç azalması, bahşiş, teminat ve geri sarma (60)|Geçti, kontrollü TestHavuz kapsamında. Kese.sol:305–343. KeseDemo.t.sol:37,151 ve KeseEk.t.sol:126,139.|
|7|Geri ödeme ve temerrüt (60,82–88)|Geçti. Kese.sol:349–375. KeseDemo.t.sol:200,212,241,258.|
|8|Dönem sonu eşit pay ve artık (82–88)|Kısmi, P1. Normal kapalı kurulumda KeseRisk.t.sol:183–272 ve KeseEk.t.sol:187 geçti. Kurulum açıkken hesaplaşma engeli yok.|
|9|Ana demo, yerel sözleşme testleri (90–109)|Geçti. KeseDemo.t.sol:37–105. Aşağıda bağımsız hesap ve test günlüğü var.|
|10|10143 dağıtımı, kod ve kurulum makbuzları (28,161)|Geçti. deployments/10143.json:2–13, Sahne.s.sol:44–73. RPC ölçümleri aşağıda.|
|11|Tarihsel kanıt ve ayrı geçmiş kartı (100,286–293)|Kısmi, P2. data/kese_mainnet.json:2–11, scripts/kese_replay.py:23–54. Kart eksik, canlı arşiv tekrarı sınırlı.|
|12|Üç kart, kasa, risk, işlem butonları, hata/başarı ve ağ bağlantısı (63–74)|Eksik, P0. PLAN.md:15. Proje manifesti ve uygulama kaynağı yok. Buton, bağlantı adresi, sahte animasyon veya hata bildirimi gözlenemedi.|
|13|Bekçi, tekrar kontrol ve otomatik ikinci tur (61–74)|Eksik, P1. Sahne.s.sol:86 yalnız adres kaydediyor. KeseDemo.t.sol:80–89 çağıranı test içinde seçiyor. Süreç, yeni blok dinleme ve çakışma yönetimi kanıtlanmadı.|
|14|Frontend testleri, production build ve testnet uçtan uca (109)|Eksik, P0. PLAN.md:17–18. Çalışan web hedefi ve kurtarma/ödeme makbuzu yok. Tarayıcı incelemesi başlatılamadı.|
|15|Kurulum README, geçmiş ve tekrarlanabilir kamu deposu (155–186)|Kısmi, P2. Yerel Git geçmişi var. Kök README yok. İzlenmeyen contracts/README.md:51 mevcut olmayan Counter.s.sol kullanıyor.|
|16|Görsel, anlatım, altyazı, video, form ve teslim teyidi (155–165,188–215)|Eksik/doğrulanamadı, P0. PLAN.md:19–20. Depoda teslim medyası yok, portal gönderimi ve video yüklemesi teyitsiz.|

## Ekonomik ve teknik bulgular

**P1 · Dönem sonu ile kurulum birbirini dışlamıyor.** Kese.sol:159 üyelik için kurulum bayrağına bakıyor. Kese.sol:380–393 tarih ve açık kayıt sayısıyla payı donduruyor. Kurulum kapanmadan dönem biterse hak sahibi sayısı sabitlendikten sonra üyelik ve kasa değişebilir. Çekim kontrolü güncel üyeliğe bakıyor (Kese.sol:396–403). Böyle bir dönemde dondurulan hak sahibi listesi ve çekilebilir toplam güvenilir değil. Normal demo kurulumu kapanmış olduğundan bu bulgu dağıtılmış sahnede gerçekleşmiş bir kayıp anlamına gelmez. Statik bulgu. Düzeltmede üyelik ve hesaplaşma durumlarını karşılıklı dışlayıp bu yaşam döngüsü için regresyon testi ekleyin.

**Para akışı.** HF18 hesabı teminat × fiyat dönüşümünde, %75 eşik uygulamasında ve borca bölmede aşağı yuvarlanıyor. Karar için HF'nin tamamı kullanılıyor. 1 dahil, 1,05 hariç. R için HF baz puana aşağı, ihtiyaç mikro-tUSD’ye yukarı yuvarlanıyor. Bahşiş ve ücret sırasıyla R/200 ve R/100 aşağı yuvarlanıyor. Önce ilk yardım, sonra düşük HF18, sonra kayıt no. Her başarıdan sonra gerçek muhasebe kasası ve açık + kesin risk yeniden okunuyor. R+bahşişin 100'ü aşan kısmı risktir. 300 başlangıç için bütçe 30. İki adet 126 talebinde ilk risk 26,63, ikincinin kümülatif riski 53,26 olduğundan reddedilir. İki adet 108 yardımında nakit 82,92 olur. 150,000000 tekrar yardıma izin verir, 149,999999 engeller (Kese.sol:187–197,231–257,298–305).

**Bağımsız demo hesabı.** Sahne.s.sol:45–46 ham teminat ve borçlarıyla, Python tamsayı bölmesi kullanılarak 90.000.000 fiyatta sırasıyla HF18 = 102, 103, 104 × 10¹⁶ bulundu. R değerleri 80, 70, 90 tUSD. İlk tur Zeynep ve Mehmet için 300 − 70,35 − 90,45 = 139,20. Ayşe için nakit yeterli, tekrar eşiğine 10,80 eksik. Mehmet'in ödemesiyle 230,10 olur. Ayşe'ye yardım sonrası 149,70, kalan iki ödeme sonrası 301,20, üye başına 100,40. Tam temerrüt örneklerinde 173,37 / 2 = 86,685 ve 82,92 / 1 = 82,92. Teminat burada havuzdaki sayısal pozisyondur (TestHavuz.sol:9–10). Başarılı işlem için hem borç farkı hem aynı teminat hem hedef HF zorunlu (Kese.sol:337–341).

**Muhasebe ve yetki.** Yönetici geçmiş atamasını kurulum açıkken yapabilir. Havuz pozisyonlarını ve test oracle fiyatını kendi sahipleri değiştirir (TestHavuz.sol:37–45, TestOracle.sol:22–35). Kurtarma herkese açık, üye bazında uygulama yalnız sözleşmenin kendisine açık. Doğrudan token gönderimi muhasebe kasasını artırmaz. Açık kayıtta yedi günün son saniyesine kadar ödeme alınır. Sonra temerrüt açık riski kesin riske taşır, kasayı yeniden azaltmaz. Normal kapanış yalnız açık kayıt sıfırken yapılır. Artık ayrı tutulur (Kese.sol:286–295,320,349–403).

**P2 · Kapsama boşlukları.** Koruma kodu ve negatif test farklı kanıtlardır. 44 isimli testte yeniden giriş davranışı, doğru borç farkına rağmen son HF'nin hedef altında kalması, doğrudan bağış/bakiye açığı ve 200 adayın tamamında sıralama maliyeti için ayrı ölçüm yok (Kese.sol:202–222,263,291–295,341; KeseRisk.t.sol:156). TestHavuz.sol:21–22 yalnız üç hata modu sağlıyor. Ana senaryonun beklenenleri testte sabit, sonuçlar sözleşme çağrılarından ve olaylardan okunuyor (KeseDemo.t.sol:43–105). Üretim kararında üç demo adresine özel sabit çıkış bulunmadı. Testte kalan ödemeler için token basılıyor (KeseTemel.sol:62–69). Bu test üyelerin ekonomik ödeme kapasitesini ölçmüyor.

## Ağ ve tekrar üretme kanıtı

Doğrudan JSON-RPC ile eth_chainId dönen değer **10143**. eth_getCode latest sonuçları ve dağıtım makbuzlarındaki contractAddress alanları manifest ile eşleşti. Kaynak kodunun birebir yeniden üretilebilir bytecode eşleşmesi ayrıca ölçülmedi.

| Rol | Testnet adresi | Çalışma kodu, bayt |
|---|---|---:|
| KESE | 0x4ee51EED185882fa53734A09037d8046B7b93F7b | 11789 |
| Havuz | 0xE298D85707871b8F43f77FBbD21207a3E9798D40 | 2363 |
| Oracle | 0x9CA2578655799177C34F32a2A4443ef4D4A04a73 | 916 |
| tUSD | 0xbc00E02f41d18a71C010dCb5C82fa157C6252A4C | 2199 |

run-latest.json işlem listesi için eth_getTransactionReceipt ile ilk 17 makbuz alındı, bağlantı kesilince son dört sorgu tekrarlandı. **21/21 status 0x1.** Sahne.s.sol:36–39 dağıtım, katılım ve kurulum kapanışı yapıyor. Bu listede manuel kurtarma, Mehmet ödemesi veya bekçi kurtarması yok. Denetimde işlem imzalanmadı veya ağa gönderilmedi. [KESE dağıtım işlemi](https://testnet.monadscan.com/tx/0xb6096e4019140e05a1eebae4288021480ecde3666b10f47ab6dd219299f0d865)

Şartnamedeki Ek 1 JSON nesnesi ile data/kese_mainnet.json, tüm alanlar ve değerler üzerinden eşleşti. Ek 2 kod bloğu ile scripts/kese_replay.py de dosya başı ve sonundaki boşluklar çıkarıldığında eşleşti (KESE.md:316–582). Mainnet veri dosyasında ağ 143. scripts/kese_replay.py:3–9 ayrı RPC ve dört tarihsel hash kullanıyor. Blok 127990982'de dosyadaki borç 1.752,598677, hBps 10205. Tavan(795 × 1752598677 / 11000) = 126665087 mikro-USDC. Modelin bahşiş dahil çıkışı 127,298412 ve katkı üstü riski 27,298412. Arşiv taraması dört olayın log eşleştirmesini geçti, geçmiş durum okumalarında sağlayıcı HTTP 429 verdi. Tam veri kümesine bu çalıştırmada bağımsız onay verilemedi (scripts/kese_replay.py:25–35). [Tarihsel likidasyon işlemi](https://monadscan.com/tx/0xe9b34d9938634b9df2562c9dbf1e17b1b9a755ef6bd63e8c60b15c7e13e1d5c1)

## Ön eleme ve teslim

1. **Etkinlik sırasında geliştirme — kısmi kanıt.** Beş yerel commit, 19 Aralık 11.44–11.59 TRT. İlk sözleşme ve testler d07ecc6, ek testler 1566168, dağıtım 18f055c, etkinlik öncesi araştırma açıklaması a93b29d, plan 63c7371. Tarihler üretim zamanının bağımsız tasdiki değildir. `git remote -v` boş. Dışarıdan erişilebilir repo doğrulanamadı (PLAN.md:3,20).
2. **Monad testnet dağıtımı — geçti.** Kod, adres ve başarılı KESE dağıtım makbuzu yukarıda.
3. **Ana ürün iddiası — kısmi.** Test EVM'inde gerçek borç azalması ve değişmeyen teminat doğrulandı. Jürinin çalıştırabileceği uygulama, canlı manuel kurtarma ve otomatik ikinci tur kanıtı eksik (KeseDemo.t.sol:37–105, PLAN.md:15–19).

Etkinlik duyurusu üç ön koşulu ve %80 jüri / %20 topluluk ağırlığını doğruluyor. Ayrıntılı madde adları ve portal limitleri için kabul belgesi KESE.md:136–165,188–192 kullanıldı. Giriş yapılmış portal bu denetimde görülmedi. Dosya envanterinde en fazla 4 MB proje görseli, yatay sesli en fazla 90 saniye ve 500 MB altı video, 85 saniyelik ekip anlatımı, altyazı veya yükleme teyidi yok. Başlık/kategori/açıklama, repo ve demo URL alanlarının formda dolduğu doğrulanamadı. [Organizatör duyurusu](https://luma.com/blitz-kayseri-dec-2026)

**Anahtar taraması.** `git check-ignore .env` çıktısı `.env`. `git log --all -- .env` boş. Tüm yerel Git referanslarından erişilebilir 26 proje blobunda yerel DEMO_PK ve BEKCI_PK değerleri değer gösterilmeden arandı. Eşleşme 0. Bu sonuç farklı anahtarlar, uzak kopyalar ve tüm geçmişler için genel sızıntısızlık garantisi vermez (.gitignore:1–4, .env.example:2–5).

## Jüri tahmini ve öncelik

| Kriter | Tahmin | Gerekçe |
|---|---:|---|
| Çalışan ürün | 10/24 | Testli çekirdek ve dağıtım mevcut. Son kullanıcı ve otomasyon akışı gösterilemiyor. |
| Blockchain gerekliliği ve Monad uyumu | 15/20 | Paylaşılan kasada izin gerektirmeyen karar ve gerçek testnet dağıtımı. Monad üzerinde kurtarma makbuzu eksik. |
| Problem ve potansiyel | 10/16 | Tarihsel likidasyon örneği ve ölçülebilir hedef var. Kullanıcı talebi ve geri ödeme isteği ölçülmemiş. |
| Özgünlük | 8/12 | Katkı üstü ortak risk, tekrar yardım eşiği ve yardım sırası somut. Pazar karşılaştırması doğrulanmadı. |
| Sunum | 1/8 | Testlerde anlaşılır sayısal demo var. Video ve çalışan ekran yok. |
| **Jüri** | **44/80** | Ön elemeyi geçmesi halinde mevcut kanıta dayalı denetçi tahmini. |
| Topluluk | **Ölçülmedi /20** | Oy verisi yok. 100 üzerinden gerçekleşmiş toplam hesaplanamaz. |

**Birincilik önündeki beş engel ve zaman planı.** Denetim sırasında saat yaklaşık 12.10 TRT. PLAN.md:4 uyarınca özellik dondurmaya yaklaşık üç saat, iç teslim hedefine dört saat vardı.

1. **P0 · Kullanıcı ürünü eksik (PLAN.md:15).** 12.10–13.30 üç kartı ve manuel fiyat/kurtarma/ödeme akışını zincirden okunan sonuç ve hata durumlarıyla bitirin. Aynı aralıkta sözleşme sorumlusu dönem geçişini düzeltip regresyon testini çalıştırsın. Kaynak değişirse yeni adresi doğrulayın.
2. **P1 · Otomatik ikinci tur eksik (PLAN.md:16).** 13.30–14.00 ayrı bekçiyi başlatıp uygun aday yokken sıfır gönderim, Mehmet ödedikten sonra tek kurtarma ölçün.
3. **P0 · Testnet ürün kanıtı eksik (PLAN.md:17–18).** 14.00–15.10 frontend testleri, production build ve yetkili hesapla uçtan uca prova. Şok, iki kurtarma ve ödeme için hash, çağıran, borç, kasa ve teminatı kaydedin.
4. **P2 · Yeniden kurulum ve erişilebilir repo eksik (contracts/README.md:51, PLAN.md:19–20).** 15.10–15.30 kök README, tam SHA, bağımlılıklar, test yetkileri, adresler, araştırma geçmişi ve demo bağlantılarını temiz klondan doğrulayın.
5. **P0 · Gösterim ve teslim teyitsiz (PLAN.md:19–20).** 15.30–15.55 çalışan üründen sesli kayıt ve görsel hazırlayın. Proje sahibi 16.10'a kadar form gönderimini ve video oynatımını ayrı ayrı teyit etsin. 16.30 ekip sınırı.

## Çalıştırma günlüğü

- Proje kopyasında `forge test --force --offline -vv` önbelleği geçersiz kılarak derledi. Ham çıktı aşağıda.
- `npm test` proje envanterini taşıyan geçici dizinde, `npm run build` ve `npm run dev` repo kökünde denendi. Üçü de manifest okunurken durdu. Çıktı: `npm error code ENOENT`, `Could not read package.json`. Frontend için koşmuş ve başarısız olmuş test sayısı çıkarılamaz.
- Yerel `forge script script/Sahne.s.sol:Sahne --offline` fonlanmamış denetim hesabıyla üye gazı aktarımında `EvmError: OutOfFunds` verdi (Sahne.s.sol:55). Ayrı Anvil provasına başarı verilmedi. Foundry testleri bu denemeden bağımsızdır.
- `python3 scripts/kese_replay.py` çıktısı: `curl: (56) The requested URL returned error: 429`.
- Git ve RPC çıktıları ilgili bölümlerde sayısal olarak raporlandı.

```text
Compiling 45 files with Solc 0.8.24
Solc 0.8.24 finished in 1.72s
Compiler run successful!

Ran 14 tests for test/KeseEk.t.sol:KeseEkTest
[PASS] test_2000_104_Kalan50_HakYetersiz() (gas: 4467924)
[PASS] test_AcikKayitIkinciYardimYok() (gas: 4419115)
[PASS] test_Borc2000TamGirisKabul() (gas: 4102603)
[PASS] test_EksikBorcAzaltimiGeriSarilir() (gas: 4866480)
[PASS] test_OdemeSonrasiVadeDoldurYok() (gas: 4832473)
[PASS] test_R_1000_102() (gas: 3927410)
[PASS] test_SifirBorcGuvenleAtlanir() (gas: 4475157)
[PASS] test_TekrarEsik149_999999Engeller() (gas: 4786208)
[PASS] test_TekrarEsik150IzinVerir() (gas: 4881427)
[PASS] test_TeminatDegisirseGeriSarilir() (gas: 4857027)
[PASS] test_TumOdemelerdePay100_40() (gas: 5082541)
[PASS] test_YardimUygulaDisaridanCagrilamaz() (gas: 4365506)
[PASS] test_YenidenKayitGecmisiSilemez() (gas: 4176065)
[PASS] test_YetkisizKurulumReddi() (gas: 4110222)
Suite result: ok. 14 passed; 0 failed; 0 skipped; finished in 14.42ms (19.85ms CPU time)

Ran 13 tests for test/KeseDemo.t.sol:KeseDemoTest
[PASS] test_AnaSenaryo() (gas: 856204)
Logs:
  Baslangic kasa 300000000
  Tur 1 sonrasi kasa 139200000
  Bitis kasa 301200000

[PASS] test_BasarisizRepayGeriAlinir() (gas: 726971)
[PASS] test_BayatFiyatReddedilir() (gas: 540951)
[PASS] test_CiftCagriIkinciBahsisYok() (gas: 550105)
[PASS] test_DonemBitinceYardimYokOdemeSurer() (gas: 541119)
[PASS] test_FarkliCagiranAyniSonuc() (gas: 989032)
[PASS] test_KurulumSonrasiEklemeYok() (gas: 90166)
[PASS] test_OnizleSirasi() (gas: 123591)
[PASS] test_SaglikDegerleri() (gas: 107259)
[PASS] test_SifirFiyatReddedilir() (gas: 10609)
[PASS] test_TekrarOdemeReddi() (gas: 574047)
[PASS] test_TemerrutSonrasiEsikSabit() (gas: 538631)
[PASS] test_VadeTamSiniri() (gas: 601526)
Suite result: ok. 13 passed; 0 failed; 0 skipped; finished in 14.38ms (4.84ms CPU time)

Ran 17 tests for test/KeseRisk.t.sol:KeseRiskTest
[PASS] test_AzamiUye200() (gas: 20927519)
[PASS] test_EnFazlaUcBasari() (gas: 5193822)
[PASS] test_ErkenCekimReddi() (gas: 4367787)
[PASS] test_GiristeBorcLimiti() (gas: 4003009)
[PASS] test_Hf099PencereDisi() (gas: 4165814)
[PASS] test_Hf100DahilYardim() (gas: 4388666)
[PASS] test_Hf105TamSinirIslemYok() (gas: 4176538)
[PASS] test_Iki108TemerrutTekKisi8292() (gas: 4862685)
[PASS] test_KalanHakYetersizKismiYok() (gas: 4810015)
[PASS] test_KurulumAcikkenKurtarYok() (gas: 4101893)
[PASS] test_NakitReddi() (gas: 4820402)
Logs:
  Baslangic kasa 300000000
  Bitis kasa 82920000

[PASS] test_OdemeRiskiSerbestBirakir() (gas: 4858174)
[PASS] test_OrtakRiskReddi() (gas: 4729699)
Logs:
  Ortak risk sonrasi kasa 173370000

[PASS] test_SifirHakSahibi() (gas: 4430551)
[PASS] test_Tek126TemerrutEsitPay() (gas: 4801281)
[PASS] test_TemerrutRiskiKesinlestirir() (gas: 4732750)
[PASS] test_YuvarlamaArtigi() (gas: 4657543)
Suite result: ok. 17 passed; 0 failed; 0 skipped; finished in 16.18ms (13.75ms CPU time)

Ran 3 test suites in 27.52ms (44.98ms CPU time): 44 tests passed, 0 failed, 0 skipped (44 total tests)
```
