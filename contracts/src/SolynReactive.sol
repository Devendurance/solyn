// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

import { AbstractReactive } from "@reactive/src/base/AbstractReactive.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";
import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";

/// @title SolynReactive
/// @notice Owns the renewal schedule and retry state machine for Solyn targets.
/// @dev The vault remains the final authority. This contract only requests checks and
///      records the results it receives from the vault.
contract SolynReactive is AbstractReactive, Ownable {
    error ZeroAddress();
    error VaultAlreadySet();
    error InvalidConfig();

    uint256 private constant MAX_TARGETS_PER_TICK = 3;
    uint64 private constant CALLBACK_GAS_LIMIT = 1_000_000;
    address private constant LEGACY_SYSTEM = 0x0000000000000000000000000000000000fffFfF;

    bytes32 private constant TARGET_ADDED_TOPIC = keccak256(
        "TargetAdded(uint256,address,address,bytes32,address,uint256,uint256,uint256,uint256,uint256,uint256,address)"
    );
    bytes32 private constant TARGET_UPDATED_TOPIC =
        keccak256("TargetUpdated(uint256,uint256,uint256,uint256,uint256,uint256)");
    bytes32 private constant TARGET_PAUSED_TOPIC = keccak256("TargetPaused(uint256)");
    bytes32 private constant TARGET_RESUMED_TOPIC = keccak256("TargetResumed(uint256)");
    bytes32 private constant TARGET_CANCELLED_TOPIC = keccak256("TargetCancelled(uint256)");
    bytes32 private constant RENEWED_TOPIC = keccak256("Renewed(uint256,uint256,uint256,uint256,address,uint256)");
    bytes32 private constant RENEWAL_FAILED_TOPIC = keccak256("RenewalFailed(uint256,string,uint256,uint256)");
    bytes32 private constant NOT_DUE_TOPIC = keccak256("NotDue(uint256,uint256)");
    bytes32 private constant TARGET_SYNCED_TOPIC = keccak256("TargetSynced(uint256,uint256,uint256)");
    bytes32 private constant LAPSED_TOPIC = keccak256("Lapsed(uint256,uint256,uint256)");
    bytes32 private constant OWNERSHIP_CHANGED_TOPIC = keccak256("OwnershipChanged(uint256,address,address)");

    struct TargetState {
        address owner;
        uint256 expiry;
        uint256 renewalWindow;
        uint256 renewalDuration;
        uint256 minRenewalInterval;
        uint256 gracePeriod;
        uint256 nextCheckAt;
        uint256 lastCheckAt;
        uint256 nextRetryAt;
        uint256 lastRenewedAt;
        uint256 failureCount;
        bool known;
        bool active;
        bool pending;
        bool cancelled;
        bool lapseCheckDone;
    }

    uint256 public immutable ORIGIN_CHAIN_ID;
    uint256 public immutable CRON_TOPIC;
    uint256 public immutable RETRY_BASE_DELAY;
    uint256 public immutable MAX_RETRY_DELAY;
    uint256 public immutable PENDING_TIMEOUT;

    address public vault;
    uint256 public cursor;
    uint256[] public targetIds;
    mapping(uint256 => TargetState) public targetStates;

    event VaultSet(address indexed vault);
    event TargetRegistered(uint256 indexed targetId, uint256 expiry);
    event CheckRequested(uint256 indexed targetId, string reason, uint256 timestamp);
    event RenewalConfirmed(uint256 indexed targetId, uint256 newExpiry, uint256 cost, uint256 timestamp);
    event RetryScheduled(uint256 indexed targetId, uint256 nextRetryAt, uint256 failureCount, string reason);
    event CheckTimedOut(uint256 indexed targetId, uint256 lastCheckAt);
    event TargetLapsed(uint256 indexed targetId);
    event StateUpdated(uint256 indexed targetId, uint256 expiry);
    event DebtCovered(uint256 amount);

    constructor(
        uint256 originChainId_,
        uint256 cronTopic_,
        uint256 retryBaseDelay_,
        uint256 maxRetryDelay_,
        uint256 pendingTimeout_
    ) payable Ownable(msg.sender) {
        if (originChainId_ == 0 || cronTopic_ == 0) revert InvalidConfig();
        if (retryBaseDelay_ == 0 || maxRetryDelay_ < retryBaseDelay_ || pendingTimeout_ == 0) {
            revert InvalidConfig();
        }

        ORIGIN_CHAIN_ID = originChainId_;
        CRON_TOPIC = cronTopic_;
        RETRY_BASE_DELAY = retryBaseDelay_;
        MAX_RETRY_DELAY = maxRetryDelay_;
        PENDING_TIMEOUT = pendingTimeout_;

        SYSTEM.subscribe(block.chainid, LEGACY_SYSTEM, cronTopic_, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    /// @notice Wires the vault and subscribes to its lifecycle events. Can be called once.
    function setVault(address vault_) external onlyOwner {
        if (vault != address(0)) revert VaultAlreadySet();
        if (vault_ == address(0)) revert ZeroAddress();
        vault = vault_;

        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(TARGET_ADDED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(TARGET_UPDATED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(TARGET_PAUSED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(TARGET_RESUMED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(TARGET_CANCELLED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(RENEWED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(RENEWAL_FAILED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(NOT_DUE_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(TARGET_SYNCED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(LAPSED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            ORIGIN_CHAIN_ID, vault_, uint256(OWNERSHIP_CHANGED_TOPIC), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );

        emit VaultSet(vault_);
    }

    /// @inheritdoc IReactive
    function react(LogRecord memory log_) external onlySystem {
        if (log_.chainId == block.chainid && log_.topic0 == CRON_TOPIC) {
            _processCron();
            return;
        }

        if (log_.chainId != ORIGIN_CHAIN_ID || log_.contractAddress != vault) return;

        if (log_.topic0 == uint256(TARGET_ADDED_TOPIC)) {
            _onTargetAdded(log_);
        } else if (log_.topic0 == uint256(TARGET_UPDATED_TOPIC)) {
            _onTargetUpdated(log_);
        } else if (log_.topic0 == uint256(TARGET_PAUSED_TOPIC)) {
            _setPaused(log_.topic1);
        } else if (log_.topic0 == uint256(TARGET_RESUMED_TOPIC)) {
            _setResumed(log_.topic1);
        } else if (log_.topic0 == uint256(TARGET_CANCELLED_TOPIC)) {
            _setCancelled(log_.topic1);
        } else if (log_.topic0 == uint256(RENEWED_TOPIC)) {
            _onRenewed(log_);
        } else if (log_.topic0 == uint256(RENEWAL_FAILED_TOPIC)) {
            _onRenewalFailed(log_);
        } else if (log_.topic0 == uint256(NOT_DUE_TOPIC)) {
            _onNotDue(log_);
        } else if (log_.topic0 == uint256(TARGET_SYNCED_TOPIC)) {
            _onSynced(log_);
        } else if (log_.topic0 == uint256(LAPSED_TOPIC)) {
            _onLapsed(log_.topic1);
        } else if (log_.topic0 == uint256(OWNERSHIP_CHANGED_TOPIC)) {
            _onOwnershipChanged(log_.topic1);
        }
    }

    function _onTargetAdded(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (
            ,,,
            uint256 expiry,
            uint256 renewalWindow,
            uint256 renewalDuration,
            uint256 minRenewalInterval,
            uint256 gracePeriod,,
        ) = abi.decode(
            log_.data, (address, bytes32, address, uint256, uint256, uint256, uint256, uint256, uint256, address)
        );

        TargetState storage s = targetStates[targetId];
        if (!s.known) {
            s.known = true;
            s.owner = address(uint160(log_.topic2));
            targetIds.push(targetId);
        }

        s.expiry = expiry;
        s.renewalWindow = renewalWindow;
        s.renewalDuration = renewalDuration;
        s.minRenewalInterval = minRenewalInterval;
        s.gracePeriod = gracePeriod;
        s.active = true;
        s.cancelled = false;
        s.pending = false;
        s.failureCount = 0;
        s.nextRetryAt = 0;
        s.lapseCheckDone = false;
        s.nextCheckAt = _nextCheck(expiry, renewalWindow, minRenewalInterval, 0, block.timestamp);

        emit TargetRegistered(targetId, expiry);
    }

    function _onTargetUpdated(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (uint256 window, uint256 duration, uint256 minInterval, uint256 grace,) =
            abi.decode(log_.data, (uint256, uint256, uint256, uint256, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.renewalWindow = window;
        s.renewalDuration = duration;
        s.minRenewalInterval = minInterval;
        s.gracePeriod = grace;
        if (s.active) {
            s.nextCheckAt = _nextCheck(s.expiry, window, minInterval, s.lastRenewedAt, block.timestamp);
        }
    }

    function _onRenewed(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (, uint256 newExpiry, uint256 cost,, uint256 timestamp) =
            abi.decode(log_.data, (uint256, uint256, uint256, address, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.pending = false;
        s.expiry = newExpiry;
        s.lastRenewedAt = timestamp;
        s.failureCount = 0;
        s.nextRetryAt = 0;
        s.lapseCheckDone = false;
        s.nextCheckAt = _nextCheck(newExpiry, s.renewalWindow, s.minRenewalInterval, timestamp, timestamp);

        emit RenewalConfirmed(targetId, newExpiry, cost, timestamp);
    }

    function _onRenewalFailed(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (string memory reason,,) = abi.decode(log_.data, (string, uint256, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.pending = false;
        s.failureCount += 1;
        s.nextRetryAt = _retryTime(s);
        s.nextCheckAt = s.nextRetryAt;

        emit RetryScheduled(targetId, s.nextRetryAt, s.failureCount, reason);
    }

    function _onNotDue(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        uint256 expiry = abi.decode(log_.data, (uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.pending = false;
        s.expiry = expiry;
        s.nextCheckAt = _nextCheck(expiry, s.renewalWindow, s.minRenewalInterval, s.lastRenewedAt, block.timestamp);

        emit StateUpdated(targetId, expiry);
    }

    function _onSynced(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (, uint256 newExpiry) = abi.decode(log_.data, (uint256, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.pending = false;
        s.expiry = newExpiry;
        s.nextCheckAt = _nextCheck(newExpiry, s.renewalWindow, s.minRenewalInterval, s.lastRenewedAt, block.timestamp);
        s.lapseCheckDone = false;

        emit StateUpdated(targetId, newExpiry);
    }

    function _setPaused(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;
        s.active = false;
        s.pending = false;
    }

    function _setResumed(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known || s.cancelled) return;
        s.active = true;
        s.pending = false;
        s.nextCheckAt = _nextCheck(s.expiry, s.renewalWindow, s.minRenewalInterval, s.lastRenewedAt, block.timestamp);
    }

    function _setCancelled(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;
        s.active = false;
        s.cancelled = true;
        s.pending = false;
    }

    function _onLapsed(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;
        s.active = false;
        s.pending = false;
        emit TargetLapsed(targetId);
    }

    function _onOwnershipChanged(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;
        s.active = false;
        s.pending = false;
    }

    function _processCron() internal {
        uint256 len = targetIds.length;
        if (len == 0) return;

        uint256 current = cursor;
        for (uint256 i = 0; i < MAX_TARGETS_PER_TICK; i++) {
            uint256 targetId = targetIds[current % len];
            current++;

            TargetState storage s = targetStates[targetId];
            if (!s.known || !s.active || s.cancelled) continue;

            if (s.pending) {
                if (block.timestamp > s.lastCheckAt + PENDING_TIMEOUT) {
                    s.pending = false;
                    s.failureCount += 1;
                    s.nextRetryAt = _retryTime(s);
                    s.nextCheckAt = s.nextRetryAt;
                    emit CheckTimedOut(targetId, s.lastCheckAt);
                }
                continue;
            }

            if (block.timestamp > s.expiry + s.gracePeriod) {
                if (!s.lapseCheckDone) {
                    s.lapseCheckDone = true;
                    _requestCheck(targetId, "lapse");
                } else {
                    s.active = false;
                    emit TargetLapsed(targetId);
                }
                continue;
            }

            if (block.timestamp >= s.nextCheckAt) {
                _requestCheck(targetId, "due");
            }
        }

        cursor = current;
    }

    function _requestCheck(uint256 targetId, string memory reason) internal {
        TargetState storage s = targetStates[targetId];
        s.pending = true;
        s.lastCheckAt = block.timestamp;

        bytes memory payload = abi.encodeWithSignature("checkAndRenew(address,uint256)", address(0), targetId);
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: ORIGIN_CHAIN_ID, recipient: vault, gasLimit: CALLBACK_GAS_LIMIT, payload: payload
            })
        );

        emit CheckRequested(targetId, reason, block.timestamp);
    }

    function _nextCheck(uint256 expiry, uint256 window, uint256 minInterval, uint256 lastRenewedAt, uint256 now_)
        internal
        pure
        returns (uint256 next)
    {
        next = expiry > window ? expiry - window : 0;
        if (next < now_) next = now_;

        if (lastRenewedAt != 0) {
            uint256 minNext = lastRenewedAt + minInterval;
            if (minNext > next) next = minNext;
        }
    }

    function _retryTime(TargetState storage s) internal view returns (uint256) {
        uint256 delay = _retryDelay(s.failureCount);
        uint256 candidate = block.timestamp + delay;
        uint256 deadline = s.expiry + s.gracePeriod;
        return candidate > deadline ? deadline : candidate;
    }

    function _retryDelay(uint256 failureCount) internal view returns (uint256 delay) {
        delay = RETRY_BASE_DELAY;
        for (uint256 i = 1; i < failureCount && delay < MAX_RETRY_DELAY; i++) {
            delay *= 2;
        }
        if (delay > MAX_RETRY_DELAY) delay = MAX_RETRY_DELAY;
    }

    /// @notice Number of tracked targets.
    function targetCount() external view returns (uint256) {
        return targetIds.length;
    }

    function targetExpiry(uint256 targetId) external view returns (uint256) {
        return targetStates[targetId].expiry;
    }

    function targetNextCheck(uint256 targetId) external view returns (uint256) {
        return targetStates[targetId].nextCheckAt;
    }

    function targetPending(uint256 targetId) external view returns (bool) {
        return targetStates[targetId].pending;
    }

    function targetFailureCount(uint256 targetId) external view returns (uint256) {
        return targetStates[targetId].failureCount;
    }

    function targetActive(uint256 targetId) external view returns (bool) {
        return targetStates[targetId].active;
    }

    function targetRule(uint256 targetId)
        external
        view
        returns (uint256 window, uint256 duration, uint256 minInterval, uint256 grace)
    {
        TargetState storage s = targetStates[targetId];
        return (s.renewalWindow, s.renewalDuration, s.minRenewalInterval, s.gracePeriod);
    }

    /// @notice Settles reactive fee debt from the contract's own REACT balance.
    function coverDebt() external {
        uint256 amount = _SERVICE_PROVIDER.debt(address(this));
        _coverDebt();
        emit DebtCovered(amount);
    }
}
