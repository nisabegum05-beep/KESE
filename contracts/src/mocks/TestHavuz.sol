// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {TestOracle} from "./TestOracle.sol";
import {ILendingPool} from "../interfaces/ILendingPool.sol";

/// @title TestHavuz (mock lending pool)
/// @notice Controlled test pool: one collateral (aWMON, 18 decimals, bookkeeping only), one debt asset
///         (tUSD, 6 decimals), zero interest. Only the owner sets positions. Not a real money market.
contract TestHavuz is ILendingPool, Ownable {
    using SafeERC20 for IERC20;

    uint256 public constant LT_BPS = 7500; // liquidation threshold 75%

    IERC20 public immutable borcToken;
    TestOracle public immutable oracle;

    mapping(address => uint256) public teminat; // collateral, wei
    mapping(address => uint256) public borc; // debt, 6 decimals
    /// @dev Test-only failure injection: 0 normal, 1 repay reverts, 2 debt reduced by one unit less,
    ///      3 collateral decreases by one wei.
    mapping(address => uint8) public hataModu;

    event PozisyonKuruldu(address indexed kullanici, uint256 teminatWei, uint256 borc6);
    event Geriodendi(address indexed odeyen, address indexed kullanici, uint256 tutar);

    error SifirBorc();
    error FazlaOdeme();
    error BozukRepay();
    error DesteklenmeyenVarlik();

    constructor(IERC20 debtToken_, TestOracle oracle_) Ownable(msg.sender) {
        borcToken = debtToken_;
        oracle = oracle_;
    }

    function pozisyonKur(address account, uint256 collateralWei, uint256 debt6) external onlyOwner {
        teminat[account] = collateralWei;
        borc[account] = debt6;
        emit PozisyonKuruldu(account, collateralWei, debt6);
    }

    function hataModuAyarla(address account, uint8 mode) external onlyOwner {
        hataModu[account] = mode;
    }

    /// @inheritdoc ILendingPool
    function repay(address asset, uint256 amount, uint256, /* rateMode */ address onBehalfOf)
        external
        returns (uint256)
    {
        if (asset != address(borcToken)) revert DesteklenmeyenVarlik();
        uint8 mode = hataModu[onBehalfOf];
        if (mode == 1) revert BozukRepay();
        uint256 debt = borc[onBehalfOf];
        if (debt == 0) revert SifirBorc();
        if (amount > debt) revert FazlaOdeme();
        borcToken.safeTransferFrom(msg.sender, address(this), amount);
        borc[onBehalfOf] = mode == 2 ? debt - amount + 1 : debt - amount;
        if (mode == 3) teminat[onBehalfOf] -= 1;
        emit Geriodendi(msg.sender, onBehalfOf, amount);
        return amount;
    }

    /// @notice HF18 = floor(floor(collateralBase * 7500 / 10000) * 1e18 / debtBase); max when debt is zero.
    ///         collateralBase = floor(collateralWei * price8 / 1e18), debtBase = debt6 * 100 (both 8 decimals).
    function saglik(address account) public view returns (uint256) {
        uint256 debt = borc[account];
        if (debt == 0) return type(uint256).max;
        uint256 collateralBase = (teminat[account] * oracle.fiyat()) / 1e18;
        uint256 debtBase = debt * 100;
        return ((collateralBase * LT_BPS) / 10000) * 1e18 / debtBase;
    }
}
