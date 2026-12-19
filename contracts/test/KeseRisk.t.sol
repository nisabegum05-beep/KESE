// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Vm} from "forge-std/Vm.sol";
import {console} from "forge-std/console.sol";
import {KeseTemel} from "./KeseTemel.sol";
import {Kese} from "../src/Kese.sol";

/// Nakit ve ortak risk ret örnekleri, HF sınırları, kalan hak, üç başarı sınırı, dönem sonu.
contract KeseRiskTest is KeseTemel {
    uint256 constant TEM_104 = 2745.6e18; // 1.980 borç, fiyat 1,00 → HF 1,04
    uint256 constant TEM_103 = 2719.2e18; // 1.980 borç, fiyat 1,00 → HF 1,03
    uint256 constant TEM_1000_104 = 138666666667e10; // 1.000 borç, fiyat 1,00 → HF 1,04

    function _sebep(address u) internal view returns (uint8) {
        (Kese.Karar[] memory k,) = kese.tara();
        for (uint256 i; i < k.length; i++) {
            if (k[i].uye == u) return k[i].sebep;
        }
        return type(uint8).max;
    }

    // ---- Nakit reddi: HF 1,04, iki 108 yardım, üçüncü YETERSIZ_KASA ----
    function test_NakitReddi() public {
        _ucYeni(TEM_104);
        assertEq(havuz.saglik(ayse), 1.04e18);
        console.log("Baslangic kasa", kese.kasa());
        assertEq(kese.riskButcesi(), 30e6);
        assertEq(kese.kurtar(), 2);
        assertEq(havuz.borc(ayse), 1980e6 - 108e6);
        assertEq(havuz.borc(zeynep), 1980e6 - 108e6);
        assertEq(havuz.borc(mehmet), 1980e6);
        assertEq(kese.kasa(), 82.92e6, "82,92 kalir");
        assertEq(kese.acikRisk(), 17.08e6);
        oracle.tazele();
        assertEq(_sebep(mehmet), uint8(Kese.Sebep.YETERSIZ_KASA));
        console.log("Bitis kasa", kese.kasa());
    }

    // ---- Ortak risk reddi: HF 1,03, nakit varken ikinci bekler ----
    function test_OrtakRiskReddi() public {
        _ucYeni(TEM_103);
        assertEq(havuz.saglik(ayse), 1.03e18);
        vm.recordLogs();
        assertEq(kese.kurtar(), 1);
        assertEq(havuz.borc(ayse), 1980e6 - 126e6);
        assertEq(kese.kasa(), 173.37e6, "nakit 173,37");
        assertEq(kese.acikRisk(), 26.63e6);
        assertEq(_sebep(zeynep), uint8(Kese.Sebep.ORTAK_RISK));
        assertEq(_sebep(mehmet), uint8(Kese.Sebep.ORTAK_RISK));
        // nakit yeterliydi: 126,63 ≤ 173,37
        assertGe(kese.kasa(), 126.63e6);
        console.log("Ortak risk sonrasi kasa", kese.kasa());
    }

    function test_OdemeRiskiSerbestBirakir() public {
        _ucYeni(TEM_103);
        kese.kurtar();
        _ode(ayse);
        assertEq(kese.acikRisk(), 0);
        assertEq(kese.kasa(), 173.37e6 + 127.26e6);
        assertEq(kese.kurtar(), 1, "risk serbest kalinca Zeynep");
        assertEq(havuz.borc(zeynep), 1980e6 - 126e6);
        assertEq(_sebep(mehmet), uint8(Kese.Sebep.ORTAK_RISK));
    }

    function test_TemerrutRiskiKesinlestirir() public {
        _ucYeni(TEM_103);
        kese.kurtar();
        vm.warp(uint256(_vade(ayse)) + 1);
        kese.vadeDoldur(ayse);
        assertEq(kese.acikRisk(), 0);
        assertEq(kese.kesinRisk(), 26.63e6);
        oracle.tazele();
        assertEq(kese.kurtar(), 0, "butce yenilenmez");
        assertEq(_sebep(zeynep), uint8(Kese.Sebep.ORTAK_RISK));
    }

    // ---- HF sınırları ----
    function _tekUye(uint256 teminatWei) internal {
        _altyapi();
        _katil(ayse, teminatWei, 1000e6);
        kese.kurulumuKapat();
    }

    function test_Hf105TamSinirIslemYok() public {
        _tekUye(1400e18);
        assertEq(havuz.saglik(ayse), 1.05e18);
        (Kese.Karar[] memory k, uint256 u) = kese.tara();
        assertEq(k.length, 0);
        assertEq(u, 0);
        assertEq(kese.kurtar(), 0);
    }

    function test_Hf100DahilYardim() public {
        _tekUye(133333333334e10);
        assertEq(havuz.saglik(ayse), 1e18);
        assertEq(kese.kurtar(), 1);
        assertEq(havuz.borc(ayse), 1000e6 - 90909091);
        assertGe(havuz.saglik(ayse), 1.1e18);
    }

    function test_Hf099PencereDisi() public {
        _tekUye(1320e18);
        assertEq(havuz.saglik(ayse), 0.99e18);
        assertEq(kese.kurtar(), 0);
        assertEq(havuz.borc(ayse), 1000e6);
    }

    // ---- Kalan hak: kısmi ödeme yok ----
    function test_KalanHakYetersizKismiYok() public {
        _altyapi();
        _katil(ayse, 1662222222222222222223, 1100000000);
        _katil(zeynep, 1678518518522222222223, 1100000000);
        _katil(mehmet, 2542222222222222222223, 1650000000);
        kese.gecmisTanimla(zeynep, 450e6, 1); // kalan 50 < R 70
        kese.kurulumuKapat();
        oracle.fiyatAyarla(90000000);
        vm.recordLogs();
        kese.kurtar();
        assertEq(havuz.borc(zeynep), 1100e6, "kismi odeme yok");
        assertEq(_kullanilan(zeynep), 450e6);
        assertEq(_sebep(zeynep), uint8(Kese.Sebep.HAK_YETERSIZ));
    }

    // ---- Üç başarı sınırı ----
    function test_EnFazlaUcBasari() public {
        _altyapi();
        address[4] memory u = [ayse, zeynep, mehmet, uye4];
        for (uint256 i; i < 4; i++) {
            _katil(u[i], TEM_1000_104, 1000e6); // HF 1,04
        }
        kese.kurulumuKapat();
        assertEq(havuz.saglik(uye4), 1.04e18);
        (Kese.Karar[] memory k, uint256 uyg) = kese.tara();
        assertEq(uyg, 3);
        assertEq(k[3].sebep, uint8(Kese.Sebep.TUR_DOLU));
        assertEq(kese.kurtar(), 3);
        assertEq(havuz.borc(uye4), 1000e6, "dorduncu sonraki tura");
        assertEq(kese.kurtar(), 1);
        assertLt(havuz.borc(uye4), 1000e6);
    }

    // ---- Kurulum sınırları ----
    function test_GiristeBorcLimiti() public {
        _altyapi();
        havuz.pozisyonKur(ayse, 5000e18, 2000e6 + 1);
        tusd.mint(ayse, 100e6);
        vm.startPrank(ayse);
        tusd.approve(address(kese), 100e6);
        vm.expectRevert(Kese.BorcLimitiAsildi.selector);
        kese.katil();
        vm.stopPrank();
    }

    function test_AzamiUye200() public {
        _altyapi();
        for (uint256 i; i < 200; i++) {
            address a = address(uint160(0x1000 + i));
            tusd.mint(a, 100e6);
            vm.startPrank(a);
            tusd.approve(address(kese), 100e6);
            kese.katil();
            vm.stopPrank();
        }
        address fazla = address(uint160(0x9999));
        tusd.mint(fazla, 100e6);
        vm.startPrank(fazla);
        tusd.approve(address(kese), 100e6);
        vm.expectRevert(Kese.UyeSiniri.selector);
        kese.katil();
        vm.stopPrank();
    }

    function test_KurulumAcikkenKurtarYok() public {
        _altyapi();
        _katil(ayse, 1400e18, 1000e6);
        vm.expectRevert(Kese.KurulumAcikHata.selector);
        kese.kurtar();
    }

    // ---- Dönem sonu ----
    function test_Tek126TemerrutEsitPay() public {
        _ucYeni(TEM_103);
        kese.kurtar();
        vm.expectRevert(Kese.DonemSurmekte.selector);
        kese.hesaplas();
        vm.warp(uint256(_vade(ayse)) + 1);
        kese.vadeDoldur(ayse);
        vm.warp(kese.donemBitis());
        kese.hesaplas();
        assertEq(kese.hakSahibi(), 2);
        assertEq(kese.pay(), 86.685e6, "86,685");
        assertEq(kese.artik(), 0);
        vm.expectRevert(Kese.ZatenHesaplasildi.selector);
        kese.hesaplas();

        uint256 snap = vm.snapshotState();
        vm.prank(zeynep);
        kese.payCek();
        vm.prank(mehmet);
        kese.payCek();
        uint256 z1 = tusd.balanceOf(zeynep);
        uint256 m1 = tusd.balanceOf(mehmet);

        vm.revertToState(snap);
        vm.prank(mehmet);
        kese.payCek();
        vm.prank(zeynep);
        kese.payCek();
        assertEq(tusd.balanceOf(zeynep), z1, "sira tutari degistirmez");
        assertEq(tusd.balanceOf(mehmet), m1);
        assertEq(z1, 86.685e6);
        assertEq(kese.kasa(), 0);

        vm.prank(zeynep);
        vm.expectRevert(Kese.CekimYok.selector);
        kese.payCek();
        vm.prank(ayse);
        vm.expectRevert(Kese.CekimYok.selector);
        kese.payCek();
    }

    function test_Iki108TemerrutTekKisi8292() public {
        _ucYeni(TEM_104);
        kese.kurtar();
        vm.warp(uint256(_vade(ayse)) + 1);
        kese.vadeDoldur(ayse);
        kese.vadeDoldur(zeynep);
        vm.warp(kese.donemBitis());
        kese.hesaplas();
        assertEq(kese.hakSahibi(), 1);
        assertEq(kese.pay(), 82.92e6);
        vm.prank(mehmet);
        kese.payCek();
        assertEq(tusd.balanceOf(mehmet), 82.92e6);
    }

    function test_SifirHakSahibi() public {
        _tekUye(TEM_1000_104);
        // tek üye: 1000 borç, HF 1,04 → R 54,545455
        assertEq(kese.kurtar(), 1);
        vm.warp(uint256(_vade(ayse)) + 1);
        kese.vadeDoldur(ayse);
        vm.warp(kese.donemBitis());
        kese.hesaplas();
        assertEq(kese.hakSahibi(), 0);
        assertEq(kese.pay(), 0);
        assertEq(kese.artik(), kese.kasa());
        assertEq(kese.kasa(), 100e6 - 54545455 - 272727);
    }

    function test_YuvarlamaArtigi() public {
        _altyapi();
        _katil(ayse, TEM_1000_104, 1000e6); // HF 1,04
        _katil(zeynep, 3000e18, 1000e6); // sağlıklı
        kese.kurulumuKapat();
        kese.kurtar();
        _ode(ayse); // 54,545455 + 0,545454
        vm.warp(kese.donemBitis());
        kese.hesaplas();
        assertEq(kese.kasa(), 200e6 - 54545455 - 272727 + 54545455 + 545454);
        assertEq(kese.pay(), 100136363);
        assertEq(kese.artik(), 1);
        vm.prank(ayse);
        kese.payCek();
        vm.prank(zeynep);
        kese.payCek();
        assertEq(kese.kasa(), 1, "artik ayri kalir");
    }

    function test_ErkenCekimReddi() public {
        _ucYeni(TEM_104);
        vm.prank(ayse);
        vm.expectRevert(Kese.HesaplasmaYok.selector);
        kese.payCek();
    }
}
