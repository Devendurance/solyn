// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

import { IRenewable } from "../interfaces/IRenewable.sol";

/// @title CarePolicy
/// @notice A reference renewable coverage policy used to demonstrate a real recurring obligation.
/// @dev Premiums are paid in USDC. The policy owner can withdraw collected premiums.
///      The policy does not adjudicate claims. It provides a real coverage state and a real renewal.
contract CarePolicy is IRenewable, Ownable {
    using SafeERC20 for IERC20;

    error ZeroAddress();
    error ZeroAmount();
    error InvalidDuration();
    error PolicyNotFound();
    error PolicyLapsed();
    error EthNotAccepted();
    error InsufficientRevenue();

    struct Policy {
        address owner;
        uint256 coverageUntil;
        uint256 premiumPaid;
        uint256 purchasedAt;
    }

    address public immutable USDC;
    uint256 public immutable PREMIUM;
    uint256 public immutable TERM;
    uint256 public immutable GRACE_PERIOD;
    string public coverageLabel;

    uint256 public policyCount;
    mapping(bytes32 => Policy) public policies;

    event PolicyPurchased(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium);
    event PolicyRenewed(
        bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium, address indexed payer
    );
    event RevenueWithdrawn(address indexed to, uint256 amount);

    constructor(address usdc_, uint256 premium_, uint256 term_, uint256 gracePeriod_, string memory coverageLabel_)
        Ownable(msg.sender)
    {
        if (usdc_ == address(0)) revert ZeroAddress();
        if (premium_ == 0 || term_ == 0 || gracePeriod_ == 0) revert ZeroAmount();

        USDC = usdc_;
        PREMIUM = premium_;
        TERM = term_;
        GRACE_PERIOD = gracePeriod_;
        coverageLabel = coverageLabel_;
    }

    /// @notice Purchases a new policy for the caller.
    function purchase() external returns (bytes32 policyId) {
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), PREMIUM);

        policyId = bytes32(++policyCount);
        Policy storage p = policies[policyId];
        p.owner = msg.sender;
        p.coverageUntil = block.timestamp + TERM;
        p.premiumPaid = PREMIUM;
        p.purchasedAt = block.timestamp;

        emit PolicyPurchased(policyId, msg.sender, p.coverageUntil, PREMIUM);
    }

    /// @inheritdoc IRenewable
    function expiryOf(bytes32 policyId) external view returns (uint256) {
        return policies[policyId].coverageUntil;
    }

    /// @inheritdoc IRenewable
    function ownerOf(bytes32 policyId) external view returns (address) {
        return policies[policyId].owner;
    }

    /// @inheritdoc IRenewable
    function quote(bytes32 policyId, uint256 duration, bytes calldata)
        external
        view
        returns (address asset, uint256 cost)
    {
        if (policies[policyId].owner == address(0)) revert PolicyNotFound();
        if (duration != TERM) revert InvalidDuration();
        return (USDC, PREMIUM);
    }

    /// @inheritdoc IRenewable
    function renew(bytes32 policyId, uint256 duration, bytes calldata) external payable returns (uint256 newExpiry) {
        if (msg.value != 0) revert EthNotAccepted();
        if (duration != TERM) revert InvalidDuration();

        Policy storage p = policies[policyId];
        if (p.owner == address(0)) revert PolicyNotFound();
        if (block.timestamp > p.coverageUntil + GRACE_PERIOD) revert PolicyLapsed();

        IERC20(USDC).safeTransferFrom(msg.sender, address(this), PREMIUM);
        p.premiumPaid += PREMIUM;

        uint256 start = block.timestamp > p.coverageUntil ? block.timestamp : p.coverageUntil;
        p.coverageUntil = start + TERM;

        emit PolicyRenewed(policyId, p.owner, p.coverageUntil, PREMIUM, msg.sender);
        return p.coverageUntil;
    }

    /// @notice Returns 0 for active, 1 for grace, 2 for lapsed, 3 for not found.
    function status(bytes32 policyId) external view returns (uint8) {
        Policy storage p = policies[policyId];
        if (p.owner == address(0)) return 3;
        if (block.timestamp <= p.coverageUntil) return 0;
        if (block.timestamp <= p.coverageUntil + GRACE_PERIOD) return 1;
        return 2;
    }

    /// @notice Withdraws collected premiums. Only the policy owner can call this.
    function withdrawRevenue(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (IERC20(USDC).balanceOf(address(this)) < amount) revert InsufficientRevenue();
        IERC20(USDC).safeTransfer(to, amount);
        emit RevenueWithdrawn(to, amount);
    }
}
