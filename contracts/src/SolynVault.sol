// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import { AbstractCallback } from "@reactive/src/base/AbstractCallback.sol";
import { IPayable } from "@reactive/src/interfaces/IPayable.sol";

import { EthReserve } from "./EthReserve.sol";
import { IRenewable } from "./interfaces/IRenewable.sol";
import { ISolynVault } from "./interfaces/ISolynVault.sol";

/// @title SolynVault
/// @notice Holds renewal balances, stores per-target rules, verifies live target state,
///         and executes renewals through allowlisted adapters.
/// @dev The vault never owns the ENS name or the policy. It only pays the renewal.
contract SolynVault is AbstractCallback, ReentrancyGuard, ISolynVault {
    using SafeERC20 for IERC20;

    error ZeroAddress();
    error ZeroAmount();
    error InvalidTarget();
    error InvalidRule();
    error AdapterNotAllowed();
    error AssetNotSupported();
    error OwnerMismatch();
    error QuoteAssetMismatch();
    error QuoteTooHigh();
    error NotTargetOwner();
    error NotTargetOwnerOrGuardian();
    error TargetIsCancelled();
    error InsufficientTargetBalance();
    error RenewalDidNotAdvance();

    struct Target {
        address owner;
        address guardian;
        address adapter;
        bytes32 targetKey;
        address asset;
        uint256 expiry;
        uint256 renewalWindow;
        uint256 renewalDuration;
        uint256 minRenewalInterval;
        uint256 gracePeriod;
        uint256 maxCost;
        uint256 balance;
        uint256 lastRenewedAt;
        uint256 lastRenewedExpiry;
        bool active;
        bool cancelled;
        bytes data;
    }

    address public immutable USDC;
    EthReserve public immutable ETH_RESERVE;

    mapping(address => bool) public allowedAdapters;
    mapping(uint256 => Target) public targets;
    uint256 public targetCount;

    event AdapterAllowed(address indexed adapter);

    constructor(
        IPayable callbackProxy_,
        address reactive_,
        address usdc_,
        address ethReserve_,
        address[] memory adapters_
    ) payable AbstractCallback(callbackProxy_, reactive_) {
        if (usdc_ == address(0) || ethReserve_ == address(0)) revert ZeroAddress();
        if (reactive_ == address(0)) revert ZeroAddress();
        if (adapters_.length == 0) revert AdapterNotAllowed();

        USDC = usdc_;
        ETH_RESERVE = EthReserve(payable(ethReserve_));

        for (uint256 i = 0; i < adapters_.length; i++) {
            address adapter = adapters_[i];
            if (adapter == address(0)) revert ZeroAddress();
            allowedAdapters[adapter] = true;
            emit AdapterAllowed(adapter);
        }
    }

    /// @notice Adds a renewable target. The caller must own the target at the adapter.
    /// @dev For ETH targets, send the first deposit as msg.value.
    function addTarget(
        address adapter,
        bytes32 targetKey,
        address asset,
        uint256 renewalWindow,
        uint256 renewalDuration,
        uint256 minRenewalInterval,
        uint256 gracePeriod,
        uint256 maxCost,
        bytes calldata data,
        address guardian
    ) external payable nonReentrant returns (uint256 targetId) {
        if (!allowedAdapters[adapter]) revert AdapterNotAllowed();
        if (targetKey == bytes32(0)) revert InvalidTarget();
        if (asset != address(0) && asset.code.length == 0) revert AssetNotSupported();
        if (
            renewalWindow == 0 || renewalDuration == 0 || gracePeriod == 0 || maxCost == 0
                || minRenewalInterval > renewalDuration
        ) revert InvalidRule();

        if (asset != address(0) && msg.value != 0) {
            revert InvalidRule();
        }

        uint256 liveExpiry = IRenewable(adapter).expiryOf(targetKey);
        if (liveExpiry == 0 || liveExpiry + gracePeriod < block.timestamp) revert InvalidTarget();

        address liveOwner = IRenewable(adapter).ownerOf(targetKey);
        if (liveOwner != msg.sender) revert OwnerMismatch();

        (address quoteAsset, uint256 quoteCost) = IRenewable(adapter).quote(targetKey, renewalDuration, data);
        if (quoteAsset != asset) revert QuoteAssetMismatch();
        if (quoteCost == 0 || quoteCost > maxCost) revert QuoteTooHigh();

        targetId = ++targetCount;

        Target storage t = targets[targetId];
        t.owner = msg.sender;
        t.guardian = guardian;
        t.adapter = adapter;
        t.targetKey = targetKey;
        t.asset = asset;
        t.expiry = liveExpiry;
        t.renewalWindow = renewalWindow;
        t.renewalDuration = renewalDuration;
        t.minRenewalInterval = minRenewalInterval;
        t.gracePeriod = gracePeriod;
        t.maxCost = maxCost;
        t.balance = msg.value;
        t.active = true;
        t.data = data;

        if (msg.value > 0) {
            ETH_RESERVE.deposit{ value: msg.value }(targetId);
            emit Deposited(targetId, msg.sender, address(0), msg.value);
        }

        emit TargetAdded(
            targetId,
            msg.sender,
            adapter,
            targetKey,
            asset,
            liveExpiry,
            renewalWindow,
            renewalDuration,
            minRenewalInterval,
            gracePeriod,
            maxCost,
            guardian
        );
    }

    /// @notice Adds USDC to a target. Anyone may top up a target.
    function deposit(uint256 targetId, uint256 amount) external nonReentrant {
        Target storage t = _target(targetId);
        if (amount == 0) revert ZeroAmount();
        if (t.asset == address(0)) revert AssetNotSupported();

        IERC20(t.asset).safeTransferFrom(msg.sender, address(this), amount);
        t.balance += amount;

        emit Deposited(targetId, msg.sender, t.asset, amount);
    }

    /// @notice Adds ETH to a target. Anyone may top up a target.
    function depositETH(uint256 targetId) external payable nonReentrant {
        Target storage t = _target(targetId);
        if (msg.value == 0) revert ZeroAmount();
        if (t.asset != address(0)) revert AssetNotSupported();

        t.balance += msg.value;
        ETH_RESERVE.deposit{ value: msg.value }(targetId);

        emit Deposited(targetId, msg.sender, address(0), msg.value);
    }

    /// @notice Withdraws unused renewal funds to the owner.
    function withdraw(uint256 targetId, uint256 amount) external nonReentrant {
        Target storage t = _target(targetId);
        if (msg.sender != t.owner) revert NotTargetOwner();
        if (amount == 0 || amount > t.balance) revert InsufficientTargetBalance();

        t.balance -= amount;

        if (t.asset == address(0)) {
            ETH_RESERVE.withdraw(targetId, payable(msg.sender), amount);
        } else {
            IERC20(t.asset).safeTransfer(msg.sender, amount);
        }

        emit Withdrawn(targetId, msg.sender, t.asset, amount);
    }

    /// @notice Pauses new renewals. The owner or the guardian may pause.
    function pause(uint256 targetId) external {
        Target storage t = _target(targetId);
        if (msg.sender != t.owner && msg.sender != t.guardian) revert NotTargetOwnerOrGuardian();
        if (t.cancelled) revert TargetIsCancelled();

        t.active = false;
        emit TargetPaused(targetId);
    }

    /// @notice Resumes renewals after a pause. Only the owner may resume.
    function resume(uint256 targetId) external {
        Target storage t = _target(targetId);
        if (msg.sender != t.owner) revert NotTargetOwner();
        if (t.cancelled) revert TargetIsCancelled();

        t.active = true;
        emit TargetResumed(targetId);
    }

    /// @notice Permanently stops a target. Only the owner may cancel.
    function cancel(uint256 targetId) external {
        Target storage t = _target(targetId);
        if (msg.sender != t.owner) revert NotTargetOwner();
        if (t.cancelled) revert TargetIsCancelled();

        t.cancelled = true;
        t.active = false;
        emit TargetCancelled(targetId);
    }

    /// @notice Updates the renewal rule. Only the owner may update.
    function updateRule(
        uint256 targetId,
        uint256 renewalWindow,
        uint256 renewalDuration,
        uint256 minRenewalInterval,
        uint256 gracePeriod,
        uint256 maxCost
    ) external {
        Target storage t = _target(targetId);
        if (msg.sender != t.owner) revert NotTargetOwner();
        if (t.cancelled) revert TargetIsCancelled();
        if (
            renewalWindow == 0 || renewalDuration == 0 || gracePeriod == 0 || maxCost == 0
                || minRenewalInterval > renewalDuration
        ) revert InvalidRule();

        t.renewalWindow = renewalWindow;
        t.renewalDuration = renewalDuration;
        t.minRenewalInterval = minRenewalInterval;
        t.gracePeriod = gracePeriod;
        t.maxCost = maxCost;

        emit TargetUpdated(targetId, renewalWindow, renewalDuration, minRenewalInterval, gracePeriod, maxCost);
    }

    /// @notice Sets or clears the guardian. Only the owner may change it.
    function setGuardian(uint256 targetId, address guardian) external {
        Target storage t = _target(targetId);
        if (msg.sender != t.owner) revert NotTargetOwner();
        if (t.cancelled) revert TargetIsCancelled();

        t.guardian = guardian;
        emit GuardianSet(targetId, guardian);
    }

    /// @notice Refreshes the stored expiry from the live target. Anyone may call.
    function sync(uint256 targetId) external {
        Target storage t = _target(targetId);
        uint256 liveExpiry = IRenewable(t.adapter).expiryOf(t.targetKey);
        if (liveExpiry == 0) revert InvalidTarget();

        if (liveExpiry != t.expiry) {
            uint256 oldExpiry = t.expiry;
            t.expiry = liveExpiry;
            emit TargetSynced(targetId, oldExpiry, liveExpiry);
        }
    }

    /// @notice Executes one renewal check. Callable only through the callback proxy
    ///         and only for the authorized reactive contract.
    function checkAndRenew(address reactive_, uint256 targetId)
        external
        onlyServiceProvider
        onlyCallbackSender(reactive_)
        nonReentrant
    {
        Target storage t = targets[targetId];
        if (t.owner == address(0)) {
            emit RenewalFailed(targetId, "target_not_found", 0, 0);
            return;
        }
        if (!t.active || t.cancelled) {
            emit RenewalFailed(targetId, "target_inactive", 0, t.balance);
            return;
        }

        uint256 liveExpiry = IRenewable(t.adapter).expiryOf(t.targetKey);
        if (liveExpiry != t.expiry) {
            uint256 oldExpiry = t.expiry;
            t.expiry = liveExpiry;
            emit TargetSynced(targetId, oldExpiry, liveExpiry);
        }

        if (block.timestamp > liveExpiry + t.gracePeriod) {
            t.active = false;
            emit Lapsed(targetId, liveExpiry, liveExpiry + t.gracePeriod);
            return;
        }

        if (block.timestamp + t.renewalWindow < liveExpiry) {
            emit NotDue(targetId, liveExpiry);
            return;
        }

        if (t.lastRenewedAt != 0 && block.timestamp < t.lastRenewedAt + t.minRenewalInterval) {
            emit NotDue(targetId, liveExpiry);
            return;
        }

        address liveOwner = IRenewable(t.adapter).ownerOf(t.targetKey);
        if (liveOwner != t.owner) {
            t.active = false;
            emit OwnershipChanged(targetId, t.owner, liveOwner);
            return;
        }

        (address quoteAsset, uint256 cost) = IRenewable(t.adapter).quote(t.targetKey, t.renewalDuration, t.data);
        if (quoteAsset != t.asset) {
            emit RenewalFailed(targetId, "asset_mismatch", cost, t.balance);
            return;
        }
        if (cost > t.maxCost) {
            emit RenewalFailed(targetId, "cost_above_cap", cost, t.balance);
            return;
        }
        if (t.balance < cost) {
            emit RenewalFailed(targetId, "insufficient_balance", cost, t.balance);
            return;
        }

        if (t.asset == address(0)) {
            if (ETH_RESERVE.balanceOf(targetId) < cost) {
                emit RenewalFailed(targetId, "insufficient_reserve", cost, t.balance);
                return;
            }
        } else {
            if (IERC20(t.asset).balanceOf(address(this)) < cost) {
                emit RenewalFailed(targetId, "insufficient_vault_balance", cost, t.balance);
                return;
            }
        }

        t.balance -= cost;

        uint256 adapterExpiry;
        if (t.asset == address(0)) {
            ETH_RESERVE.withdraw(targetId, payable(address(this)), cost);
            adapterExpiry = IRenewable(t.adapter).renew{ value: cost }(t.targetKey, t.renewalDuration, t.data);
        } else {
            IERC20(t.asset).forceApprove(t.adapter, cost);
            adapterExpiry = IRenewable(t.adapter).renew(t.targetKey, t.renewalDuration, t.data);
            IERC20(t.asset).forceApprove(t.adapter, 0);
        }

        uint256 confirmedExpiry = IRenewable(t.adapter).expiryOf(t.targetKey);
        if (adapterExpiry <= liveExpiry || confirmedExpiry <= liveExpiry || adapterExpiry != confirmedExpiry) {
            revert RenewalDidNotAdvance();
        }

        t.expiry = confirmedExpiry;
        t.lastRenewedAt = block.timestamp;
        t.lastRenewedExpiry = confirmedExpiry;

        emit Renewed(targetId, liveExpiry, confirmedExpiry, cost, t.asset, block.timestamp);
    }

    /// @notice Settles callback fee debt from the vault's own ETH balance.
    /// @dev Target ETH lives in EthReserve, so this cannot spend renewal funds.
    function coverDebt() external {
        uint256 amount = _SERVICE_PROVIDER.debt(address(this));
        _coverDebt();
        emit DebtCovered(amount);
    }

    function targetBalance(uint256 targetId) external view returns (uint256) {
        return targets[targetId].balance;
    }

    function targetExpiry(uint256 targetId) external view returns (uint256) {
        return targets[targetId].expiry;
    }

    function targetActive(uint256 targetId) external view returns (bool) {
        return targets[targetId].active;
    }

    function targetCancelled(uint256 targetId) external view returns (bool) {
        return targets[targetId].cancelled;
    }

    function targetRule(uint256 targetId)
        external
        view
        returns (uint256 window, uint256 duration, uint256 minInterval, uint256 grace, uint256 maxCost)
    {
        Target storage t = targets[targetId];
        return (t.renewalWindow, t.renewalDuration, t.minRenewalInterval, t.gracePeriod, t.maxCost);
    }

    function _target(uint256 targetId) internal view returns (Target storage t) {
        t = targets[targetId];
        if (t.owner == address(0)) revert InvalidTarget();
    }
}
