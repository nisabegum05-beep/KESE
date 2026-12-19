// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title ILendingPool
/// @notice Minimal view of a single-collateral / single-debt lending pool that KESE reads and repays into.
/// @dev Function names follow the deployed TestHavuz ABI (`teminat` = collateral, `borc` = debt,
///      `saglik` = health factor) and must not be renamed without a redeploy.
interface ILendingPool {
    /// @return Collateral amount of `account` in wei (18 decimals).
    function teminat(address account) external view returns (uint256);

    /// @return Outstanding debt of `account` in debt-token units (6 decimals).
    function borc(address account) external view returns (uint256);

    /// @return Health factor of `account`, 18 decimals; `type(uint256).max` when debt is zero.
    function saglik(address account) external view returns (uint256);

    /// @notice Aave-style repay: pulls `amount` of `asset` from the caller and reduces `onBehalfOf`'s debt.
    function repay(address asset, uint256 amount, uint256 rateMode, address onBehalfOf) external returns (uint256);
}
