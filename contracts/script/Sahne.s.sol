// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {TestToken} from "../src/mocks/TestToken.sol";
import {TestOracle} from "../src/mocks/TestOracle.sol";
import {TestHavuz} from "../src/mocks/TestHavuz.sol";
import {Kese} from "../src/Kese.sol";
import {ILendingPool} from "../src/interfaces/ILendingPool.sol";

/// @notice Bölüm 5 demo sahnesini kurar: 4 sözleşme, 3 üye, Ayşe'nin geçmişi, kurulum kilidi.
/// Üye anahtarları DEMO_PK'den türetilir (yalnız test). Çıktı: deployments/<chainId>.json
contract Sahne is Script {
    uint256 constant SECP256K1_N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141;
    uint256 constant UYE_GAZ = 0.2 ether; // her üyeye gaz için test MON
    uint256 constant UYE_GAZ_ALT = 0.05 ether; // top up only below this (Monad rejected small top-up transfers)
    uint256 constant DONEM = 30 days;

    function uyeAnahtari(uint256 demoPk, string memory ad) public pure returns (uint256) {
        return uint256(keccak256(abi.encodePacked(demoPk, ad))) % (SECP256K1_N - 1) + 1;
    }

    TestToken tusd;
    TestOracle oracle;
    TestHavuz havuz;
    Kese kese;
    uint256 demoPk;
    uint256[3] pk;
    address[3] uye;

    function run() external {
        demoPk = vm.envUint("DEMO_PK");
        string[3] memory adlar = ["ayse", "zeynep", "mehmet"];
        for (uint256 i; i < 3; i++) {
            pk[i] = uyeAnahtari(demoPk, adlar[i]);
            uye[i] = vm.addr(pk[i]);
        }
        _dagit();
        _katil();
        _kapat();
        _yaz();
        console.log("KESE", address(kese));
        console.log("K0", kese.K0());
    }

    function _dagit() internal {
        uint256[3] memory teminat = [uint256(1662222222222222222223), 1678518518522222222223, 2542222222222222222223];
        uint256[3] memory borc = [uint256(1100000000), 1100000000, 1650000000];
        vm.startBroadcast(demoPk);
        tusd = new TestToken();
        oracle = new TestOracle(100000000);
        havuz = new TestHavuz(tusd, oracle);
        kese = new Kese(tusd, ILendingPool(address(havuz)), block.timestamp + DONEM);
        for (uint256 i; i < 3; i++) {
            havuz.pozisyonKur(uye[i], teminat[i], borc[i]);
            tusd.mint(uye[i], i == 2 ? 191e6 : 100e6); // Mehmet'e ayrıca 91 tUSD
            if (uye[i].balance < UYE_GAZ_ALT) payable(uye[i]).transfer(UYE_GAZ - uye[i].balance);
        }
        vm.stopBroadcast();
    }

    function _katil() internal {
        for (uint256 i; i < 3; i++) {
            vm.startBroadcast(pk[i]);
            tusd.approve(address(kese), 100e6);
            kese.katil();
            vm.stopBroadcast();
        }
    }

    function _kapat() internal {
        vm.startBroadcast(demoPk);
        kese.gecmisTanimla(uye[0], 300e6, 1);
        kese.kurulumuKapat();
        vm.stopBroadcast();
    }

    function _yaz() internal {
        string memory j = "sahne";
        vm.serializeUint(j, "chainId", block.chainid);
        vm.serializeUint(j, "donemBitis", kese.donemBitis());
        vm.serializeUint(j, "baslangicBlok", block.number);
        vm.serializeAddress(j, "tusd", address(tusd));
        vm.serializeAddress(j, "oracle", address(oracle));
        vm.serializeAddress(j, "havuz", address(havuz));
        vm.serializeAddress(j, "kese", address(kese));
        vm.serializeAddress(j, "demo", vm.addr(demoPk));
        vm.serializeAddress(j, "bekci", vm.addr(vm.envUint("BEKCI_PK")));
        vm.serializeAddress(j, "ayse", uye[0]);
        vm.serializeAddress(j, "zeynep", uye[1]);
        string memory out = vm.serializeAddress(j, "mehmet", uye[2]);
        vm.writeJson(out, string.concat("./deployments/", vm.toString(block.chainid), ".json"));
    }
}
