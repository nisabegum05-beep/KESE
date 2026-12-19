// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {TestOracle} from "./TestOracle.sol";

/// @notice Kontrollü test borç havuzu: tek teminat (aWMON, 18 ondalık), tek borç (tUSD, 6 ondalık), sıfır faiz.
/// Pozisyonları yalnız test sahibi kurar. Teminat gerçek token değil, muhasebe kaydıdır.
contract TestHavuz is Ownable {
    using SafeERC20 for IERC20;

    uint256 public constant LT_BPS = 7500; // likidasyon eşiği %75

    IERC20 public immutable borcToken;
    TestOracle public immutable oracle;

    mapping(address => uint256) public teminat; // aWMON wei
    mapping(address => uint256) public borc; // tUSD 6 ondalık
    // yalnız test: 0 normal, 1 repay geri döner, 2 borcu eksik düşer, 3 teminatı azaltır
    mapping(address => uint8) public hataModu;

    event PozisyonKuruldu(address indexed kullanici, uint256 teminatWei, uint256 borc6);
    event Geriodendi(address indexed odeyen, address indexed kullanici, uint256 tutar);

    error SifirBorc();
    error FazlaOdeme();
    error BozukRepay();
    error DesteklenmeyenVarlik();

    constructor(IERC20 _borcToken, TestOracle _oracle) Ownable(msg.sender) {
        borcToken = _borcToken;
        oracle = _oracle;
    }

    function pozisyonKur(address kullanici, uint256 teminatWei, uint256 borc6) external onlyOwner {
        teminat[kullanici] = teminatWei;
        borc[kullanici] = borc6;
        emit PozisyonKuruldu(kullanici, teminatWei, borc6);
    }

    function hataModuAyarla(address kullanici, uint8 mod) external onlyOwner {
        hataModu[kullanici] = mod;
    }

    /// @notice Aave arayüzüne benzer geri ödeme. Tokenı çağırandan çeker, kullanıcının borcunu azaltır.
    function repay(address asset, uint256 amount, uint256, /* rateMode */ address onBehalfOf)
        external
        returns (uint256)
    {
        if (asset != address(borcToken)) revert DesteklenmeyenVarlik();
        uint8 mod = hataModu[onBehalfOf];
        if (mod == 1) revert BozukRepay();
        uint256 b = borc[onBehalfOf];
        if (b == 0) revert SifirBorc();
        if (amount > b) revert FazlaOdeme();
        borcToken.safeTransferFrom(msg.sender, address(this), amount);
        borc[onBehalfOf] = mod == 2 ? b - amount + 1 : b - amount;
        if (mod == 3) teminat[onBehalfOf] -= 1;
        emit Geriodendi(msg.sender, onBehalfOf, amount);
        return amount;
    }

    /// @notice HF18 = floor(floor(teminatTabanı × 7500 / 10000) × 1e18 / borçTabanı). Sıfır borçta max döner.
    function saglik(address kullanici) public view returns (uint256) {
        uint256 b = borc[kullanici];
        if (b == 0) return type(uint256).max;
        uint256 teminatTabani = (teminat[kullanici] * oracle.fiyat()) / 1e18;
        uint256 borcTabani = b * 100;
        return ((teminatTabani * LT_BPS) / 10000) * 1e18 / borcTabani;
    }
}
