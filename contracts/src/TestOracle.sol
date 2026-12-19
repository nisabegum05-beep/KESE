// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Yalnız test için 8 ondalıklı WMON/USD fiyatı. Sahibi fiyatı belirler.
contract TestOracle is Ownable {
    uint256 public constant MAX_YAS = 3600;

    uint256 public fiyat8;
    uint256 public guncellenme;

    event FiyatGuncellendi(uint256 fiyat8, uint256 zaman);

    error GecersizFiyat();
    error BayatFiyat();

    constructor(uint256 baslangicFiyat8) Ownable(msg.sender) {
        _yaz(baslangicFiyat8);
    }

    function fiyatAyarla(uint256 yeniFiyat8) external onlyOwner {
        _yaz(yeniFiyat8);
    }

    /// @notice Fiyatı değiştirmeden zaman damgasını yeniler (uzun provalar için).
    function tazele() external onlyOwner {
        _yaz(fiyat8);
    }

    /// @notice Geçerli fiyat. Sıfır, gelecek zamanlı veya 3600 sn'den eski veri reddedilir.
    function fiyat() external view returns (uint256) {
        if (fiyat8 == 0) revert GecersizFiyat();
        if (guncellenme > block.timestamp) revert BayatFiyat();
        if (block.timestamp - guncellenme > MAX_YAS) revert BayatFiyat();
        return fiyat8;
    }

    function _yaz(uint256 f) internal {
        if (f == 0) revert GecersizFiyat();
        fiyat8 = f;
        guncellenme = block.timestamp;
        emit FiyatGuncellendi(f, block.timestamp);
    }
}
