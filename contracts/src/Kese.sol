// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IHavuz {
    function teminat(address) external view returns (uint256);
    function borc(address) external view returns (uint256);
    function saglik(address) external view returns (uint256);
    function repay(address asset, uint256 amount, uint256 rateMode, address onBehalfOf) external returns (uint256);
}

/// @title KESE — bir dönemlik ortak borç destek sandığı (yalnız test ağı deneyi)
/// @notice Herkes kurtar() çağırabilir. Kimin hangi sırayla destek alacağını ve ortak risk bütçesinin
/// yeterli olup olmadığını bu sözleşme belirler. Teminat yerinde kalır; sandık üyeden alacaklı olur.
/// Sigorta veya garantili kurtarma değildir.
contract Kese is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ---- Değişmez kurallar ----
    uint256 public constant KATKI = 100e6; // üye başına bir defa 100 tUSD
    uint256 public constant AZAMI_BORC = 2_000e6; // girişte ve yardımda
    uint256 public constant TOPLAM_HAK = 500e6; // üye başına dönem boyunca anapara
    uint256 public constant AZAMI_UYE = 200;
    uint256 public constant HF_ALT = 1e18; // 1,00 dahil
    uint256 public constant HF_UST = 1.05e18; // 1,05 hariç
    uint256 public constant HF_HEDEF = 1.1e18;
    uint256 public constant HEDEF_BPS = 11_000;
    uint256 public constant VADE = 604_800; // 7 gün, dahil
    uint256 public constant AZAMI_BASARI = 3;

    enum Sebep {
        YOK, // uygun: yardım yapılır / yapıldı
        ACIK_KAYIT,
        BORC_LIMIT,
        HAK_YETERSIZ,
        TEKRAR_ESIK,
        YETERSIZ_KASA,
        ORTAK_RISK,
        HAVUZ_HATA,
        TUR_DOLU
    }

    struct Uye {
        uint32 no; // 1'den başlar
        bool aktif;
        uint16 yardimSayisi;
        bool cekti;
        uint256 kullanilan; // toplam alınan anapara
    }

    struct Kayit {
        uint128 r;
        uint128 bahsis;
        uint128 e; // katkı üstü risk
        uint64 vade;
        bool acik;
    }

    struct Karar {
        address uye;
        uint8 sebep;
        uint256 hf;
        uint256 r;
        uint256 bahsis;
    }

    IERC20 public immutable token;
    IHavuz public immutable havuz;
    address public immutable kurucu;
    uint256 public immutable donemBitis;

    bool public kurulumAcik = true;
    uint256 public K0;
    uint256 public riskButcesi;
    uint256 public kasa; // muhasebe kasası; doğrudan transferler buraya katılmaz
    uint256 public acikRisk;
    uint256 public kesinRisk;
    uint256 public toplamKayip;
    uint256 public acikSayisi;
    uint256 public aktifSayisi;
    uint256 public tur;

    bool public hesaplasildi;
    uint256 public hakSahibi;
    uint256 public pay;
    uint256 public artik;

    address[] public uyeListesi;
    mapping(address => Uye) public uyeler;
    mapping(address => Kayit) public kayitlar;
    mapping(address => uint256) public kayitNo; // üyenin son kaydının numarası
    uint256 public kayitSayaci;

    event Katildi(address indexed uye, uint256 no);
    event GecmisTanimlandi(address indexed uye, uint256 kullanilan, uint256 yardimSayisi);
    event KurulumKapandi(uint256 K0, uint256 riskButcesi, uint256 uyeSayisi);
    event TurBasladi(uint256 indexed tur, address indexed cagiran, uint256 kasa);
    event Yardim(
        uint256 indexed tur,
        address indexed uye,
        uint256 kayitNo,
        uint256 r,
        uint256 bahsis,
        uint256 hfOnce,
        uint256 hfSonra,
        uint256 teminat,
        address cagiran
    );
    /// @dev kasa: karar anındaki muhasebe kasası
    event Atlandi(uint256 indexed tur, address indexed uye, uint8 sebep, uint256 hf, uint256 r, uint256 kasa);
    event TurBitti(uint256 indexed tur, uint256 basari, uint256 kasa);
    event BakiyeAcigi(uint256 bakiye, uint256 kasa);
    event Odendi(address indexed uye, address indexed odeyen, uint256 tutar, uint256 kasa);
    event Temerrut(address indexed uye, uint256 kayip, uint256 kesinRisk);
    event Hesaplasma(uint256 kasa, uint256 hakSahibi, uint256 pay, uint256 artik);
    event Cekildi(address indexed uye, uint256 pay);

    error YalnizKurucu();
    error KurulumKapali();
    error KurulumAcikHata();
    error ZatenUye();
    error UyeDegil();
    error UyeSiniri();
    error BorcLimitiAsildi();
    error HakSiniri();
    error DonemBitti();
    error DonemSurmekte();
    error KayitYok();
    error VadeGecti();
    error VadeDolmadi();
    error AcikKayitVar();
    error ZatenHesaplasildi();
    error HesaplasmaYok();
    error CekimYok();
    error YalnizKese();
    error RepayTutmadi();
    error TeminatDegisti();
    error HedefeUlasilmadi();
    error HataliDonem();

    modifier yalnizKurucu() {
        if (msg.sender != kurucu) revert YalnizKurucu();
        _;
    }

    constructor(IERC20 _token, IHavuz _havuz, uint256 _donemBitis) {
        if (_donemBitis <= block.timestamp) revert HataliDonem();
        token = _token;
        havuz = _havuz;
        kurucu = msg.sender;
        donemBitis = _donemBitis;
    }

    // ---------------- Kurulum ----------------

    function katil() external nonReentrant {
        if (!kurulumAcik) revert KurulumKapali();
        if (uyeler[msg.sender].no != 0) revert ZatenUye();
        if (uyeListesi.length >= AZAMI_UYE) revert UyeSiniri();
        if (havuz.borc(msg.sender) > AZAMI_BORC) revert BorcLimitiAsildi();
        token.safeTransferFrom(msg.sender, address(this), KATKI);
        kasa += KATKI;
        uyeListesi.push(msg.sender);
        uyeler[msg.sender] = Uye({no: uint32(uyeListesi.length), aktif: true, yardimSayisi: 0, cekti: false, kullanilan: 0});
        aktifSayisi++;
        emit Katildi(msg.sender, uyeListesi.length);
    }

    /// @notice Önceki dönemden taşınan geçmiş. Yalnız kurulum açıkken.
    function gecmisTanimla(address uye, uint256 kullanilan, uint16 yardimSayisi) external yalnizKurucu {
        if (!kurulumAcik) revert KurulumKapali();
        if (uyeler[uye].no == 0) revert UyeDegil();
        if (kullanilan > TOPLAM_HAK) revert HakSiniri();
        uyeler[uye].kullanilan = kullanilan;
        uyeler[uye].yardimSayisi = yardimSayisi;
        emit GecmisTanimlandi(uye, kullanilan, yardimSayisi);
    }

    /// @notice Geri dönülmez. K0 ve üye listesi sabitlenir; kurucunun başka yetkisi kalmaz.
    function kurulumuKapat() external yalnizKurucu {
        if (!kurulumAcik) revert KurulumKapali();
        kurulumAcik = false;
        K0 = kasa;
        riskButcesi = kasa / 10;
        emit KurulumKapandi(K0, riskButcesi, uyeListesi.length);
    }

    // ---------------- Karar mantığı (önizleme ve kurtar aynı kodu kullanır) ----------------

    function gerekenR(uint256 hf18, uint256 borc6) public pure returns (uint256) {
        uint256 hBps = hf18 / 1e14;
        if (hBps >= HEDEF_BPS) return 0;
        uint256 pay_ = (HEDEF_BPS - hBps) * borc6;
        return (pay_ + HEDEF_BPS - 1) / HEDEF_BPS; // ceil
    }

    /// @dev Penceredeki aktif üyeleri öncelik sırasıyla döndürür:
    /// önce hiç yardım almamış, sonra düşük HF18, sonra küçük üye no. Çağırandan bağımsızdır.
    function _adaylar() internal view returns (address[] memory liste, uint256[] memory hfler) {
        uint256 n = uyeListesi.length;
        address[] memory tmp = new address[](n);
        uint256[] memory tmpHf = new uint256[](n);
        uint256 k;
        for (uint256 i; i < n; i++) {
            address u = uyeListesi[i];
            if (!uyeler[u].aktif) continue;
            uint256 hf = havuz.saglik(u);
            if (hf < HF_ALT || hf >= HF_UST) continue;
            // sıralı ekleme
            uint256 j = k;
            while (j > 0 && _once(u, hf, tmp[j - 1], tmpHf[j - 1])) {
                tmp[j] = tmp[j - 1];
                tmpHf[j] = tmpHf[j - 1];
                j--;
            }
            tmp[j] = u;
            tmpHf[j] = hf;
            k++;
        }
        liste = new address[](k);
        hfler = new uint256[](k);
        for (uint256 i; i < k; i++) {
            liste[i] = tmp[i];
            hfler[i] = tmpHf[i];
        }
    }

    function _once(address a, uint256 hfA, address b, uint256 hfB) internal view returns (bool) {
        bool yeniA = uyeler[a].yardimSayisi == 0;
        bool yeniB = uyeler[b].yardimSayisi == 0;
        if (yeniA != yeniB) return yeniA;
        if (hfA != hfB) return hfA < hfB;
        return uyeler[a].no < uyeler[b].no;
    }

    /// @dev Sabit kontrol sırası: uygunluk → kalan hak → tekrar eşiği → kasa → ortak risk.
    function _kontrol(address u, uint256 hf, uint256 kasaNow, uint256 riskNow)
        internal
        view
        returns (Sebep s, uint256 r, uint256 bahsis, uint256 e)
    {
        uint256 b = havuz.borc(u);
        r = gerekenR(hf, b);
        bahsis = r / 200;
        uint256 c = r + bahsis;
        e = c > KATKI ? c - KATKI : 0;
        Uye storage m = uyeler[u];
        if (kayitlar[u].acik) return (Sebep.ACIK_KAYIT, r, bahsis, e);
        if (b > AZAMI_BORC) return (Sebep.BORC_LIMIT, r, bahsis, e);
        if (m.kullanilan + r > TOPLAM_HAK) return (Sebep.HAK_YETERSIZ, r, bahsis, e);
        if (m.yardimSayisi > 0 && kasaNow * 2 < K0) return (Sebep.TEKRAR_ESIK, r, bahsis, e);
        if (kasaNow < c) return (Sebep.YETERSIZ_KASA, r, bahsis, e);
        if (riskNow + e > riskButcesi) return (Sebep.ORTAK_RISK, r, bahsis, e);
        return (Sebep.YOK, r, bahsis, e);
    }

    /// @notice kurtar()'ın şu an ne yapacağını, aynı kurallarla, havuzun başarılı olacağı varsayımıyla gösterir.
    function tara() public view returns (Karar[] memory kararlar, uint256 uygulanabilir) {
        if (kurulumAcik || block.timestamp >= donemBitis) return (new Karar[](0), 0);
        if (token.balanceOf(address(this)) < kasa) return (new Karar[](0), 0);
        (address[] memory liste, uint256[] memory hfler) = _adaylar();
        kararlar = new Karar[](liste.length);
        uint256 kasaSim = kasa;
        uint256 riskSim = acikRisk + kesinRisk;
        for (uint256 i; i < liste.length; i++) {
            if (uygulanabilir >= AZAMI_BASARI) {
                kararlar[i] = Karar(liste[i], uint8(Sebep.TUR_DOLU), hfler[i], 0, 0);
                continue;
            }
            (Sebep s, uint256 r, uint256 bh, uint256 e) = _kontrol(liste[i], hfler[i], kasaSim, riskSim);
            kararlar[i] = Karar(liste[i], uint8(s), hfler[i], r, bh);
            if (s == Sebep.YOK) {
                uygulanabilir++;
                kasaSim -= r + bh;
                riskSim += e;
            }
        }
    }

    // ---------------- Kurtarma ----------------

    /// @notice Parametresiz, herkese açık. En fazla üç başarılı yardım.
    function kurtar() external nonReentrant returns (uint256 basari) {
        if (kurulumAcik) revert KurulumAcikHata();
        if (block.timestamp >= donemBitis) revert DonemBitti();
        uint256 t = ++tur;
        emit TurBasladi(t, msg.sender, kasa);
        uint256 bakiye = token.balanceOf(address(this));
        if (bakiye < kasa) {
            emit BakiyeAcigi(bakiye, kasa);
            emit TurBitti(t, 0, kasa);
            return 0;
        }
        (address[] memory liste, uint256[] memory hfler) = _adaylar();
        for (uint256 i; i < liste.length && basari < AZAMI_BASARI; i++) {
            address u = liste[i];
            (Sebep s, uint256 r, uint256 bh, uint256 e) = _kontrol(u, hfler[i], kasa, acikRisk + kesinRisk);
            if (s != Sebep.YOK) {
                emit Atlandi(t, u, uint8(s), hfler[i], r, kasa);
                continue;
            }
            try this.yardimUygula(u, r, bh, e, msg.sender) returns (uint256 hfSonra, uint256 tem) {
                basari++;
                emit Yardim(t, u, kayitNo[u], r, bh, hfler[i], hfSonra, tem, msg.sender);
            } catch {
                emit Atlandi(t, u, uint8(Sebep.HAVUZ_HATA), hfler[i], r, kasa);
            }
        }
        emit TurBitti(t, basari, kasa);
    }

    /// @dev Yalnız kurtar() içinden çağrılır. Hata olursa bu üyeye ait bütün etkiler geri alınır.
    function yardimUygula(address u, uint256 r, uint256 bh, uint256 e, address cagiran)
        external
        returns (uint256 hfSonra, uint256 tem)
    {
        if (msg.sender != address(this)) revert YalnizKese();
        uint256 temOnce = havuz.teminat(u);
        uint256 borcOnce = havuz.borc(u);

        kasa -= r + bh;
        Uye storage m = uyeler[u];
        m.kullanilan += r;
        m.yardimSayisi += 1;
        kayitlar[u] = Kayit({r: uint128(r), bahsis: uint128(bh), e: uint128(e), vade: uint64(block.timestamp + VADE), acik: true});
        acikRisk += e;
        acikSayisi++;
        kayitNo[u] = ++kayitSayaci;

        token.forceApprove(address(havuz), r);
        havuz.repay(address(token), r, 2, u);
        token.forceApprove(address(havuz), 0);

        if (havuz.borc(u) != borcOnce - r) revert RepayTutmadi();
        tem = havuz.teminat(u);
        if (tem != temOnce) revert TeminatDegisti();
        hfSonra = havuz.saglik(u);
        if (hfSonra < HF_HEDEF) revert HedefeUlasilmadi();

        if (bh > 0) token.safeTransfer(cagiran, bh);
    }

    // ---------------- Geri ödeme ve vade ----------------

    /// @notice Üyenin açık kaydını R + %1 ile kapatır. Vade (7 gün) dahil. Ödemeyi çağıran yapar.
    function ode(address uye) external nonReentrant {
        Kayit storage k = kayitlar[uye];
        if (!k.acik) revert KayitYok();
        if (block.timestamp > k.vade) revert VadeGecti();
        uint256 tutar = uint256(k.r) + uint256(k.r) / 100;
        token.safeTransferFrom(msg.sender, address(this), tutar);
        kasa += tutar;
        acikRisk -= k.e;
        k.acik = false;
        acikSayisi--;
        emit Odendi(uye, msg.sender, tutar, kasa);
    }

    /// @notice Vadesi geçen kaydı herkes kapatabilir. Kayıp bir defa yazılır; kasa tekrar azaltılmaz.
    function vadeDoldur(address uye) external nonReentrant {
        Kayit storage k = kayitlar[uye];
        if (!k.acik) revert KayitYok();
        if (block.timestamp <= k.vade) revert VadeDolmadi();
        k.acik = false;
        acikSayisi--;
        acikRisk -= k.e;
        kesinRisk += k.e;
        uint256 kayip = uint256(k.r) + uint256(k.bahsis);
        toplamKayip += kayip;
        uyeler[uye].aktif = false;
        aktifSayisi--;
        emit Temerrut(uye, kayip, kesinRisk);
    }

    // ---------------- Dönem sonu ----------------

    function hesaplas() external nonReentrant {
        if (block.timestamp < donemBitis) revert DonemSurmekte();
        if (acikSayisi != 0) revert AcikKayitVar();
        if (hesaplasildi) revert ZatenHesaplasildi();
        hesaplasildi = true;
        hakSahibi = aktifSayisi;
        if (hakSahibi > 0) {
            pay = kasa / hakSahibi;
            artik = kasa - pay * hakSahibi;
        } else {
            pay = 0;
            artik = kasa; // yöneticiye aktarılmaz, ayrı raporlanır
        }
        emit Hesaplasma(kasa, hakSahibi, pay, artik);
    }

    function payCek() external nonReentrant {
        if (!hesaplasildi) revert HesaplasmaYok();
        Uye storage m = uyeler[msg.sender];
        if (m.no == 0) revert UyeDegil();
        if (!m.aktif || m.cekti) revert CekimYok();
        m.cekti = true;
        kasa -= pay;
        token.safeTransfer(msg.sender, pay);
        emit Cekildi(msg.sender, pay);
    }

    // ---------------- Okuma yardımcıları ----------------

    function uyeSayisi() external view returns (uint256) {
        return uyeListesi.length;
    }

    function tumUyeler() external view returns (address[] memory) {
        return uyeListesi;
    }
}
