// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @notice Minimal callback proxy for vault tests.
contract MockCallbackProxy {
    mapping(address => uint256) public debt;

    function setDebt(address account, uint256 amount) external {
        debt[account] = amount;
    }

    receive() external payable { }
}
