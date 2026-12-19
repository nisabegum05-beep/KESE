// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {console} from "forge-std/console.sol";
import {Vm} from "forge-std/Vm.sol";
import {KeseTemel} from "./KeseTemel.sol";
import {Kese} from "../src/Kese.sol";
import {TestOracle} from "../src/mocks/TestOracle.sol";

/// Bölüm 5 ana senaryosu ve çağırana bağımsızlık testleri.
contract KeseDemoTest is KeseTemel {
    bytes32 constant YARDIM_SIG = keccak256("Yardim(uint256,address,uint256,uint256,uint256,uint256,uint256,uint256,address)");
    bytes32 constant ATLANDI_SIG = keccak256("Atlandi(uint256,address,uint8,uint256,uint256,uint256)");

    function setUp() public {
        _demoKur();
    }

    function _fiyatDusur() internal {
        oracle.fiyatAyarla(90000000);
    }

    function test_SaglikDegerleri() public {
        assertGe(havuz.saglik(ayse), 1.05e18, "fiyat 1,00 iken pencere disinda");
        (Kese.Karar[] memory k0, uint256 u0) = kese.tara();
        assertEq(k0.length, 0);
        assertEq(u0, 0);
        _fiyatDusur();
        assertEq(havuz.saglik(ayse), 1.02e18);
        assertEq(havuz.saglik(zeynep), 1.03e18);
        assertEq(havuz.saglik(mehmet), 1.04e18);
        assertEq(kese.gerekenR(1.02e18, 1100000000), 80e6);
        assertEq(kese.gerekenR(1.03e18, 1100000000), 70e6);
        assertEq(kese.gerekenR(1.04e18, 1650000000), 90e6);
    }

    function test_AnaSenaryo() public {
        uint256 temA = havuz.teminat(ayse);
        uint256 temZ = havuz.teminat(zeynep);
        uint256 temM = havuz.teminat(mehmet);
        assertEq(kese.K0(), 300e6);
        assertEq(kese.kasa(), 300e6);
        console.log("Baslangic kasa", kese.kasa());

        _fiyatDusur();

        // 1. tur: elle, cagiranA
        vm.recordLogs();
        vm.prank(cagiranA);
        uint256 b1 = kese.kurtar();
        assertEq(b1, 2);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        _yardimVar(logs, zeynep, 70e6, 0.35e6);
        _yardimVar(logs, mehmet, 90e6, 0.45e6);
        _atlandiVar(logs, ayse, uint8(Kese.Sebep.TEKRAR_ESIK));

        assertEq(kese.kasa(), 139.20e6, "kasa 139,20");
        assertEq(tusd.balanceOf(cagiranA), 0.80e6, "bahsis 0,80");
        assertEq(havuz.borc(zeynep), 1030e6);
        assertEq(havuz.borc(mehmet), 1560e6);
        assertEq(havuz.borc(ayse), 1100e6, "Ayse bekliyor");
        assertGe(havuz.saglik(zeynep), 1.1e18);
        assertGe(havuz.saglik(mehmet), 1.1e18);
        // Ayşe için nakit var, tekrar eşiğine eksik
        assertGe(kese.kasa(), 80.40e6);
        assertEq(kese.K0() / 2 - kese.kasa(), 10.80e6, "esige 10,80 eksik");
        console.log("Tur 1 sonrasi kasa", kese.kasa());

        // Mehmet öder
        vm.startPrank(mehmet);
        tusd.approve(address(kese), 90.90e6);
        kese.ode(mehmet);
        vm.stopPrank();
        assertEq(tusd.balanceOf(mehmet), 0.10e6);
        assertEq(kese.kasa(), 230.10e6, "kasa 230,10");

        // 2. tur: bekçi
        (Kese.Karar[] memory k, uint256 uyg) = kese.tara();
        assertEq(uyg, 1);
        assertEq(k[0].uye, ayse);
        vm.recordLogs();
        vm.prank(bekci);
        assertEq(kese.kurtar(), 1);
        _yardimVar(vm.getRecordedLogs(), ayse, 80e6, 0.40e6);
        assertEq(kese.kasa(), 149.70e6, "kasa 149,70");
        assertEq(tusd.balanceOf(bekci), 0.40e6);
        assertEq(_kullanilan(ayse), 380e6);
        assertEq(havuz.borc(ayse), 1020e6);

        // teminat hiç değişmedi
        assertEq(havuz.teminat(ayse), temA);
        assertEq(havuz.teminat(zeynep), temZ);
        assertEq(havuz.teminat(mehmet), temM);

        // Uygulanabilir yardım kalmadı
        (, uyg) = kese.tara();
        assertEq(uyg, 0);

        // Herkes öderse 301,20
        _ode(zeynep);
        _ode(ayse);
        assertEq(kese.kasa(), 301.20e6, "kasa 301,20");
        assertEq(tusd.balanceOf(address(kese)), 301.20e6);
        console.log("Bitis kasa", kese.kasa());
    }

    function test_OnizleSirasi() public {
        _fiyatDusur();
        (Kese.Karar[] memory k, uint256 uyg) = kese.tara();
        assertEq(k.length, 3);
        assertEq(uyg, 2);
        assertEq(k[0].uye, zeynep);
        assertEq(k[0].r, 70e6);
        assertEq(k[1].uye, mehmet);
        assertEq(k[2].uye, ayse);
        assertEq(k[2].sebep, uint8(Kese.Sebep.TEKRAR_ESIK));
        assertEq(k[2].r, 80e6);
    }

    function test_FarkliCagiranAyniSonuc() public {
        _fiyatDusur();
        uint256 snap = vm.snapshotState();
        vm.prank(cagiranA);
        kese.kurtar();
        uint256 kasaA = kese.kasa();
        uint256[3] memory borcA = [havuz.borc(ayse), havuz.borc(zeynep), havuz.borc(mehmet)];

        vm.revertToState(snap);
        vm.prank(bekci);
        kese.kurtar();
        assertEq(kese.kasa(), kasaA);
        assertEq(havuz.borc(ayse), borcA[0]);
        assertEq(havuz.borc(zeynep), borcA[1]);
        assertEq(havuz.borc(mehmet), borcA[2]);
        assertEq(tusd.balanceOf(bekci), 0.80e6);
    }

    function test_CiftCagriIkinciBahsisYok() public {
        _fiyatDusur();
        vm.prank(cagiranA);
        kese.kurtar();
        vm.prank(cagiranA);
        assertEq(kese.kurtar(), 0);
        vm.prank(bekci);
        assertEq(kese.kurtar(), 0);
        assertEq(tusd.balanceOf(cagiranA), 0.80e6);
        assertEq(tusd.balanceOf(bekci), 0);
        assertEq(kese.kasa(), 139.20e6);
    }

    function test_BasarisizRepayGeriAlinir() public {
        _fiyatDusur();
        havuz.hataModuAyarla(zeynep, 1);
        vm.recordLogs();
        vm.prank(cagiranA);
        // Zeynep atlanınca kasa 209,55 kalır; 150 eşiğinin üstünde olduğu için Ayşe de sıraya girer.
        assertEq(kese.kurtar(), 2);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        _atlandiVar(logs, zeynep, uint8(Kese.Sebep.HAVUZ_HATA));
        _yardimVar(logs, mehmet, 90e6, 0.45e6);
        _yardimVar(logs, ayse, 80e6, 0.40e6);
        assertEq(_kullanilan(zeynep), 0);
        assertFalse(_acik(zeynep));
        (,, uint16 ys,,) = kese.uyeler(zeynep);
        assertEq(ys, 0);
        assertEq(havuz.borc(zeynep), 1100e6);
        assertEq(kese.acikSayisi(), 2);
        assertEq(kese.kasa(), 300e6 - 90.45e6 - 80.40e6);
        assertEq(tusd.balanceOf(cagiranA), 0.85e6);
    }

    function test_BayatFiyatReddedilir() public {
        _fiyatDusur();
        vm.warp(block.timestamp + 3601);
        vm.expectRevert(TestOracle.BayatFiyat.selector);
        kese.kurtar();
        // tam 3600 sn hâlâ geçerli
        vm.warp(block.timestamp - 1);
        kese.kurtar();
    }

    function test_SifirFiyatReddedilir() public {
        vm.expectRevert(TestOracle.GecersizFiyat.selector);
        oracle.fiyatAyarla(0);
    }

    function test_KurulumSonrasiEklemeYok() public {
        vm.expectRevert(Kese.KurulumKapali.selector);
        kese.gecmisTanimla(zeynep, 100e6, 1);
        tusd.mint(uye4, 100e6);
        vm.startPrank(uye4);
        tusd.approve(address(kese), 100e6);
        vm.expectRevert(Kese.KurulumKapali.selector);
        kese.katil();
        vm.stopPrank();
        vm.expectRevert(Kese.KurulumKapali.selector);
        kese.kurulumuKapat();
    }

    function test_TekrarOdemeReddi() public {
        _fiyatDusur();
        kese.kurtar();
        _ode(zeynep);
        tusd.mint(zeynep, 100e6);
        vm.startPrank(zeynep);
        tusd.approve(address(kese), 100e6);
        vm.expectRevert(Kese.KayitYok.selector);
        kese.ode(zeynep);
        vm.stopPrank();
    }

    function test_VadeTamSiniri() public {
        _fiyatDusur();
        kese.kurtar();
        uint64 v = _vade(zeynep);
        vm.warp(v);
        vm.expectRevert(Kese.VadeDolmadi.selector);
        kese.vadeDoldur(zeynep);
        _ode(zeynep); // tam 604800. saniye dahil
        assertFalse(_acik(zeynep));

        vm.warp(uint256(v) + 1);
        tusd.mint(mehmet, 1e6);
        vm.startPrank(mehmet);
        tusd.approve(address(kese), 90.90e6);
        vm.expectRevert(Kese.VadeGecti.selector);
        kese.ode(mehmet);
        vm.stopPrank();

        uint256 kasaOnce = kese.kasa();
        vm.prank(cagiranA);
        kese.vadeDoldur(mehmet);
        assertFalse(_aktif(mehmet));
        assertEq(kese.toplamKayip(), 90.45e6);
        assertEq(kese.kasa(), kasaOnce, "kasa tekrar azalmaz");
        vm.expectRevert(Kese.KayitYok.selector);
        kese.vadeDoldur(mehmet);
        assertEq(kese.toplamKayip(), 90.45e6, "kayip bir defa");
    }

    function test_TemerrutSonrasiEsikSabit() public {
        _fiyatDusur();
        kese.kurtar();
        vm.warp(uint256(_vade(zeynep)) + 1);
        kese.vadeDoldur(zeynep);
        kese.vadeDoldur(mehmet);
        assertEq(kese.K0(), 300e6);
        assertEq(kese.kasa(), 139.20e6);
        assertEq(kese.toplamKayip(), 160.80e6);
        oracle.tazele();
        (Kese.Karar[] memory k, uint256 uyg) = kese.tara();
        assertEq(uyg, 0);
        assertEq(k.length, 1);
        assertEq(k[0].uye, ayse);
        assertEq(k[0].sebep, uint8(Kese.Sebep.TEKRAR_ESIK), "esik 150'de sabit");
    }

    function test_DonemBitinceYardimYokOdemeSurer() public {
        _fiyatDusur();
        vm.warp(kese.donemBitis() - 1);
        oracle.tazele();
        kese.kurtar();
        vm.warp(kese.donemBitis());
        oracle.tazele();
        vm.expectRevert(Kese.DonemBitti.selector);
        kese.kurtar();
        _ode(zeynep); // kendi 7 günlük vadesi sürüyor
        vm.expectRevert(Kese.AcikKayitVar.selector);
        kese.hesaplas();
    }

    // ---- yardımcılar ----
    function _yardimVar(Vm.Log[] memory logs, address u, uint256 r, uint256 bh) internal pure {
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].topics[0] == YARDIM_SIG && address(uint160(uint256(logs[i].topics[2]))) == u) {
                (, uint256 rr, uint256 bb,,,,) = abi.decode(logs[i].data, (uint256, uint256, uint256, uint256, uint256, uint256, address));
                assertEq(rr, r, "R");
                assertEq(bb, bh, "bahsis");
                return;
            }
        }
        revert("Yardim olayi yok");
    }

    function _atlandiVar(Vm.Log[] memory logs, address u, uint8 sebep) internal pure {
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].topics[0] == ATLANDI_SIG && address(uint160(uint256(logs[i].topics[2]))) == u) {
                (uint8 s,,,) = abi.decode(logs[i].data, (uint8, uint256, uint256, uint256));
                assertEq(s, sebep, "sebep");
                return;
            }
        }
        revert("Atlandi olayi yok");
    }
}
