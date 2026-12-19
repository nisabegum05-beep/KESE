// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title TestOracle
/// @notice Test-only WMON/USD price with 8 decimals. The owner sets the price.
/// @dev Function names (`fiyat` = price, `fiyatAyarla` = setPrice, `tazele` = refresh) match the deployed ABI.
contract TestOracle is Ownable {
    uint256 public constant MAX_YAS = 3600; // max price age in seconds

    uint256 public fiyat8; // last price, 8 decimals
    uint256 public guncellenme; // last update timestamp

    event FiyatGuncellendi(uint256 fiyat8, uint256 zaman);

    error GecersizFiyat();
    error BayatFiyat();

    constructor(uint256 initialPrice8) Ownable(msg.sender) {
        _write(initialPrice8);
    }

    function fiyatAyarla(uint256 newPrice8) external onlyOwner {
        _write(newPrice8);
    }

    /// @notice Re-stamps the current price without changing it (for long rehearsals).
    function tazele() external onlyOwner {
        _write(fiyat8);
    }

    /// @notice Current price. Reverts on zero, future-dated or older-than-3600s data.
    function fiyat() external view returns (uint256) {
        if (fiyat8 == 0) revert GecersizFiyat();
        if (guncellenme > block.timestamp) revert BayatFiyat();
        if (block.timestamp - guncellenme > MAX_YAS) revert BayatFiyat();
        return fiyat8;
    }

    function _write(uint256 price8) internal {
        if (price8 == 0) revert GecersizFiyat();
        fiyat8 = price8;
        guncellenme = block.timestamp;
        emit FiyatGuncellendi(price8, block.timestamp);
    }
}
