// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Holds ETH renewal funds separately from the vault's callback fee balance.
/// @dev Only the wired Solyn vault can deposit or withdraw. This keeps target funds
///      out of reach of callback fee settlement.
contract EthReserve is ReentrancyGuard {
    error NotOwner();
    error NotVault();
    error VaultAlreadySet();
    error ZeroAddress();
    error ZeroAmount();
    error InsufficientBalance();
    error TransferFailed();
    error DirectDepositDisabled();

    address public immutable owner;
    address public vault;

    mapping(uint256 => uint256) public balanceOf;

    event VaultSet(address indexed vault);
    event Deposited(uint256 indexed targetId, uint256 amount);
    event Withdrawn(uint256 indexed targetId, address indexed to, uint256 amount);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyVault() {
        if (msg.sender != vault) revert NotVault();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /// @notice Wires the vault once. The owner cannot change it afterwards.
    function setVault(address vault_) external onlyOwner {
        if (vault != address(0)) revert VaultAlreadySet();
        if (vault_ == address(0)) revert ZeroAddress();
        vault = vault_;
        emit VaultSet(vault_);
    }

    /// @notice Credits ETH to a target. Only the vault can call this.
    function deposit(uint256 targetId) external payable onlyVault {
        if (msg.value == 0) revert ZeroAmount();
        balanceOf[targetId] += msg.value;
        emit Deposited(targetId, msg.value);
    }

    /// @notice Sends ETH to the vault for a renewal or to the owner for a withdrawal.
    function withdraw(uint256 targetId, address payable to, uint256 amount) external onlyVault nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (balanceOf[targetId] < amount) revert InsufficientBalance();

        balanceOf[targetId] -= amount;

        (bool success,) = to.call{ value: amount }("");
        if (!success) revert TransferFailed();

        emit Withdrawn(targetId, to, amount);
    }

    receive() external payable {
        revert DirectDepositDisabled();
    }
}
