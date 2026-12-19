// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {TestToken} from "../src/mocks/TestToken.sol";
import {TestOracle} from "../src/mocks/TestOracle.sol";
import {TestHavuz} from "../src/mocks/TestHavuz.sol";
import {Kese} from "../src/Kese.sol";
import {ILendingPool} from "../src/interfaces/ILendingPool.sol";

abstract contract KeseTemel is Test {
    TestToken tusd;
    TestOracle oracle;
    TestHavuz havuz;
    Kese kese;

    address ayse = makeAddr("ayse");
    address zeynep = makeAddr("zeynep");
    address mehmet = makeAddr("mehmet");
    address uye4 = makeAddr("uye4");
    address cagiranA = makeAddr("cagiranA");
    address bekci = makeAddr("bekci");

    uint256 constant DONEM = 30 days;

    function _altyapi() internal {
        vm.warp(1_766_000_000);
        tusd = new TestToken();
        oracle = new TestOracle(100000000);
        havuz = new TestHavuz(tusd, oracle);
        kese = new Kese(tusd, ILendingPool(address(havuz)), block.timestamp + DONEM);
    }

    function _katil(address u, uint256 teminatWei, uint256 borc6) internal {
        havuz.pozisyonKur(u, teminatWei, borc6);
        tusd.mint(u, 100e6);
        vm.startPrank(u);
        tusd.approve(address(kese), 100e6);
        kese.katil();
        vm.stopPrank();
    }

    /// Bölüm 5: Ayşe / Zeynep / Mehmet, tam wei değerleri.
    function _demoKur() internal {
        _altyapi();
        _katil(ayse, 1662222222222222222223, 1100000000);
        _katil(zeynep, 1678518518522222222223, 1100000000);
        _katil(mehmet, 2542222222222222222223, 1650000000);
        kese.gecmisTanimla(ayse, 300e6, 1);
        kese.kurulumuKapat();
        tusd.mint(mehmet, 91e6);
    }

    /// Üç yeni üye, her biri 1.980 borç, fiyat 1,00 iken verilen HF.
    function _ucYeni(uint256 teminatWei) internal {
        _altyapi();
        _katil(ayse, teminatWei, 1980e6);
        _katil(zeynep, teminatWei, 1980e6);
        _katil(mehmet, teminatWei, 1980e6);
        kese.kurulumuKapat();
    }

    function _ode(address u) internal {
        (uint128 r,,,,) = kese.kayitlar(u);
        uint256 tutar = uint256(r) + uint256(r) / 100;
        tusd.mint(u, tutar);
        vm.startPrank(u);
        tusd.approve(address(kese), tutar);
        kese.ode(u);
        vm.stopPrank();
    }

    function _acik(address u) internal view returns (bool a) {
        (,,,, a) = kese.kayitlar(u);
    }

    function _vade(address u) internal view returns (uint64 v) {
        (,,, v,) = kese.kayitlar(u);
    }

    function _kullanilan(address u) internal view returns (uint256 k) {
        (,,,, k) = kese.uyeler(u);
    }

    function _aktif(address u) internal view returns (bool a) {
        (, a,,,) = kese.uyeler(u);
    }
}
