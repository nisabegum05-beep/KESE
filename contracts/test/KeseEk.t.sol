// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {KeseTemel} from "./KeseTemel.sol";
import {Kese} from "../src/Kese.sol";

/// KESE.md "Ek kabul testleri" 1–5.
contract KeseEkTest is KeseTemel {
    uint256 constant TEM_1000_104 = 138666666667e10; // 1.000 borç → HF 1,04
    uint256 constant TEM_1000_102 = 136000000000e10; // 1.000 borç → HF 1,02
    uint256 constant TEM_2000_104 = 277333333334e10; // 2.000 borç → HF 1,04

    function _sebep(address u) internal view returns (uint8) {
        (Kese.Karar[] memory k,) = kese.tara();
        for (uint256 i; i < k.length; i++) {
            if (k[i].uye == u) return k[i].sebep;
        }
        return type(uint8).max;
    }

    // ---- 1. Giriş sınırı, sıfır borç, yeniden kayıt ----
    function test_Borc2000TamGirisKabul() public {
        _altyapi();
        _katil(ayse, 5000e18, 2000e6);
        (uint32 no,,,,) = kese.uyeler(ayse);
        assertEq(no, 1);
    }

    function test_SifirBorcGuvenleAtlanir() public {
        _altyapi();
        _katil(ayse, 0, 0);
        _katil(zeynep, TEM_1000_104, 1000e6);
        kese.kurulumuKapat();
        (Kese.Karar[] memory k,) = kese.tara();
        assertEq(k.length, 1);
        assertEq(k[0].uye, zeynep);
        assertEq(kese.kurtar(), 1);
    }

    function test_YenidenKayitGecmisiSilemez() public {
        _altyapi();
        _katil(ayse, TEM_1000_104, 1000e6);
        kese.gecmisTanimla(ayse, 300e6, 1);
        tusd.mint(ayse, 100e6);
        vm.startPrank(ayse);
        tusd.approve(address(kese), 100e6);
        vm.expectRevert(Kese.ZatenUye.selector);
        kese.katil();
        vm.stopPrank();
        assertEq(_kullanilan(ayse), 300e6);
    }

    // ---- 2. R hesapları ve kısmi ödeme yok ----
    function test_R_1000_102() public {
        _altyapi();
        assertEq(kese.gerekenR(1.02e18, 1000e6), 72_727273);
        havuz.pozisyonKur(ayse, TEM_1000_102, 1000e6);
        assertEq(havuz.saglik(ayse), 1.02e18);
    }

    function test_2000_104_Kalan50_HakYetersiz() public {
        _altyapi();
        _katil(ayse, TEM_2000_104, 2000e6);
        _katil(zeynep, 5000e18, 100e6);
        _katil(mehmet, 5000e18, 100e6);
        kese.gecmisTanimla(ayse, 450e6, 1);
        kese.kurulumuKapat();
        assertEq(havuz.saglik(ayse), 1.04e18);
        (Kese.Karar[] memory k,) = kese.tara();
        assertEq(k[0].r, 109_090910, "tam ihtiyac");
        assertEq(k[0].sebep, uint8(Kese.Sebep.HAK_YETERSIZ));
        assertEq(kese.kurtar(), 0);
        assertEq(havuz.borc(ayse), 2000e6, "50 odenmez");
        assertEq(_kullanilan(ayse), 450e6);
    }

    // ---- 3. Tekrar eşiği tam sınırı: 150 izin verir, 149,999999 engeller ----
    // İki yeni üye önce yardım alır; her biri kasadan tam 75,000000 (veya 75,000001) çeker.
    // Üçüncü üye daha önce yardım almıştır; kontrol anındaki kasa 150 / 149,999999 olur.
    function _esikKur(uint256 temB, uint256 borcB) internal {
        _altyapi();
        _katil(ayse, 189718077120e10, 1368159210); // R 74,626866 + bahşiş 0,373134 = 75
        _katil(zeynep, temB, borcB);
        _katil(mehmet, TEM_1000_104, 1000e6);
        kese.gecmisTanimla(mehmet, 0, 1);
        kese.kurulumuKapat();
    }

    function test_TekrarEsik150IzinVerir() public {
        _esikKur(189718077120e10, 1368159210);
        assertEq(kese.kurtar(), 3);
        assertEq(kese.kasa(), 150e6 - 54545455 - 272727);
    }

    function test_TekrarEsik149_999999Engeller() public {
        _esikKur(189718077259e10, 1368159211); // R 74,626867 → 75,000001
        assertEq(kese.kurtar(), 2);
        assertEq(kese.kasa(), 149_999999);
        assertEq(_sebep(mehmet), uint8(Kese.Sebep.TEKRAR_ESIK));
        assertEq(havuz.borc(mehmet), 1000e6);
    }

    function test_AcikKayitIkinciYardimYok() public {
        _altyapi();
        _katil(ayse, TEM_1000_104, 1000e6);
        kese.kurulumuKapat();
        kese.kurtar();
        // fiyat düşüp tekrar pencereye girse de açık kayıt var
        oracle.fiyatAyarla(95000000);
        assertGe(havuz.saglik(ayse), 1e18);
        assertLt(havuz.saglik(ayse), 1.05e18);
        assertEq(_sebep(ayse), uint8(Kese.Sebep.ACIK_KAYIT));
        assertEq(kese.kurtar(), 0);
    }

    // ---- 4. Havuz eksik öderse / teminat değişirse yalnız o üye geri sarılır ----
    function _ucIlkKez() internal {
        _altyapi();
        _katil(ayse, TEM_1000_104, 1000e6);
        _katil(zeynep, TEM_1000_104, 1000e6);
        _katil(mehmet, 5000e18, 100e6);
        kese.kurulumuKapat();
    }

    function test_EksikBorcAzaltimiGeriSarilir() public {
        _ucIlkKez();
        havuz.hataModuAyarla(ayse, 2);
        vm.prank(cagiranA);
        assertEq(kese.kurtar(), 1);
        assertEq(havuz.borc(ayse), 1000e6, "geri sarildi");
        assertEq(_kullanilan(ayse), 0);
        assertFalse(_acik(ayse));
        assertLt(havuz.borc(zeynep), 1000e6, "siradaki uye devam");
        assertEq(tusd.balanceOf(cagiranA), 272727, "yalniz basarili bahsis");
        assertEq(kese.kasa(), 300e6 - 54545455 - 272727);
    }

    function test_TeminatDegisirseGeriSarilir() public {
        _ucIlkKez();
        havuz.hataModuAyarla(ayse, 3);
        uint256 tem = havuz.teminat(ayse);
        assertEq(kese.kurtar(), 1);
        assertEq(havuz.teminat(ayse), tem);
        assertEq(havuz.borc(ayse), 1000e6);
        assertEq(kese.acikSayisi(), 1);
    }

    function test_YetkisizKurulumReddi() public {
        _altyapi();
        _katil(ayse, TEM_1000_104, 1000e6);
        vm.startPrank(cagiranA);
        vm.expectRevert(Kese.YalnizKurucu.selector);
        kese.gecmisTanimla(ayse, 100e6, 1);
        vm.expectRevert(Kese.YalnizKurucu.selector);
        kese.kurulumuKapat();
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, cagiranA));
        oracle.fiyatAyarla(1);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, cagiranA));
        havuz.pozisyonKur(ayse, 1, 1);
        vm.stopPrank();
    }

    function test_YardimUygulaDisaridanCagrilamaz() public {
        _ucIlkKez();
        vm.expectRevert(Kese.YalnizKese.selector);
        kese.yardimUygula(ayse, 1e6, 0, 0, address(this));
    }

    // ---- 5. Ödeme ve vade kapatma birbirini dışlar; tam ödemede 100,40 pay ----
    function test_OdemeSonrasiVadeDoldurYok() public {
        _ucIlkKez();
        kese.kurtar();
        _ode(ayse);
        vm.warp(uint256(_vade(zeynep)) + 1);
        vm.expectRevert(Kese.KayitYok.selector);
        kese.vadeDoldur(ayse);
        kese.vadeDoldur(zeynep);
        tusd.mint(zeynep, 100e6);
        vm.startPrank(zeynep);
        tusd.approve(address(kese), 100e6);
        vm.expectRevert(Kese.KayitYok.selector);
        kese.ode(zeynep);
        vm.stopPrank();
    }

    /// Regression (audit P1): settlement must not freeze shares while enrolment is still open.
    function test_SettleRejectedWhileEnrolmentOpen() public {
        _altyapi();
        _katil(ayse, TEM_1000_104, 1000e6);
        vm.warp(kese.donemBitis());
        vm.expectRevert(Kese.KurulumAcikHata.selector);
        kese.hesaplas();
    }

    function test_TumOdemelerdePay100_40() public {
        _demoKur();
        oracle.fiyatAyarla(90000000);
        kese.kurtar();
        _ode(mehmet);
        kese.kurtar();
        _ode(zeynep);
        _ode(ayse);
        assertEq(kese.kasa(), 301.20e6);
        vm.warp(kese.donemBitis());
        kese.hesaplas();
        assertEq(kese.hakSahibi(), 3);
        assertEq(kese.pay(), 100.40e6);
        assertEq(kese.artik(), 0);
        vm.prank(ayse);
        kese.payCek();
        assertEq(tusd.balanceOf(ayse), 100.40e6);
    }
}
