// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

import { AbstractReactive } from "@reactive/src/base/AbstractReactive.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";
import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";

/// @notice Minimal view of the Reactive system reserve accounting.
interface IReactiveReserve {
    function reserves(address contract_) external view returns (uint256);
}

/// @title SolynReactiveV2
/// @notice Owns the renewal schedule and retry state machine for Solyn targets.
/// @dev V2 replaces the fixed cursor scan with a sorted due queue and a dynamic cron tier.
///      The vault remains the final authority. This contract only requests checks and records
///      the results it receives from the vault.
contract SolynReactiveV2 is AbstractReactive, Ownable {
    error ZeroAddress();
    error VaultAlreadySet();
    error InvalidConfig();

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

    /// @notice One scheduler tier. `interval` is the expected gap between cron ticks in seconds.
    struct CronTier {
        uint256 topic;
        uint256 interval;
    }

    /// @dev Kept identical to the V1 layout so `targetStates` keeps the same ABI.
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
    uint256 public immutable RETRY_BASE_DELAY;
    uint256 public immutable MAX_RETRY_DELAY;
    uint256 public immutable PENDING_TIMEOUT;
    uint256 public immutable MAX_DUE_PER_TICK;
    uint256 public immutable MIN_REACTIVE_RESERVE;

    address public vault;
    uint256 public currentCronTopic;

    /// @notice Configured cron tiers. The array is fixed after construction.
    CronTier[] public tiers;

    uint256[] public targetIds;

    /// @notice Active, non-pending targets ordered by `nextCheckAt`, earliest first.
    uint256[] public dueQueue;

    mapping(uint256 => TargetState) public targetStates;

    /// @dev Queue slot plus one. Zero means the target is not queued.
    mapping(uint256 => uint256) private _queueIndex;

    /// @dev Targets with an outstanding callback, ordered by timeout (`lastCheckAt + PENDING_TIMEOUT`).
    uint256[] private _pendingIds;

    /// @dev Pending slot plus one. Zero means the target has no outstanding callback.
    mapping(uint256 => uint256) private _pendingIndex;

    event VaultSet(address indexed vault);
    event TargetRegistered(uint256 indexed targetId, uint256 expiry);
    event CheckRequested(uint256 indexed targetId, string reason, uint256 timestamp);
    event RenewalConfirmed(uint256 indexed targetId, uint256 newExpiry, uint256 cost, uint256 timestamp);
    event RetryScheduled(uint256 indexed targetId, uint256 nextRetryAt, uint256 failureCount, string reason);
    event CheckTimedOut(uint256 indexed targetId, uint256 lastCheckAt);
    event TargetLapsed(uint256 indexed targetId);
    event StateUpdated(uint256 indexed targetId, uint256 expiry);
    event DebtCovered(uint256 amount);

    event Heartbeat(uint256 timestamp, uint256 earliestNextCheck, uint256 queueLength);
    event CronChanged(uint256 previousTopic, uint256 newTopic, uint256 earliestNextCheck);
    event FundingLow(uint256 reserve);

    constructor(
        uint256 originChainId_,
        CronTier[] memory tiers_,
        uint256 retryBaseDelay_,
        uint256 maxRetryDelay_,
        uint256 pendingTimeout_,
        uint256 maxDuePerTick_,
        uint256 minReactiveReserve_
    ) payable Ownable(msg.sender) {
        if (originChainId_ == 0) revert InvalidConfig();
        if (tiers_.length == 0) revert InvalidConfig();
        if (retryBaseDelay_ == 0 || maxRetryDelay_ < retryBaseDelay_ || pendingTimeout_ == 0) {
            revert InvalidConfig();
        }
        if (maxDuePerTick_ == 0) revert InvalidConfig();

        ORIGIN_CHAIN_ID = originChainId_;
        RETRY_BASE_DELAY = retryBaseDelay_;
        MAX_RETRY_DELAY = maxRetryDelay_;
        PENDING_TIMEOUT = pendingTimeout_;
        MAX_DUE_PER_TICK = maxDuePerTick_;
        MIN_REACTIVE_RESERVE = minReactiveReserve_;

        for (uint256 i = 0; i < tiers_.length; i++) {
            CronTier memory tier = tiers_[i];
            if (tier.topic == 0 || tier.interval == 0) revert InvalidConfig();
            for (uint256 j = 0; j < i; j++) {
                if (tiers_[j].topic == tier.topic) revert InvalidConfig();
            }
            tiers.push(tier);
        }

        uint256 slowestTopic = _slowestTierTopic();
        currentCronTopic = slowestTopic;
        SYSTEM.subscribe(block.chainid, LEGACY_SYSTEM, slowestTopic, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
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
        if (log_.chainId == block.chainid && _isCronTopic(log_.topic0)) {
            _processCron();
            return;
        }

        if (log_.chainId != ORIGIN_CHAIN_ID || log_.contractAddress != vault || vault == address(0)) return;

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
        TargetState storage s = targetStates[targetId];
        if (s.known) return;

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

        s.known = true;
        s.owner = address(uint160(log_.topic2));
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
        targetIds.push(targetId);

        _queueInsert(targetId);

        emit TargetRegistered(targetId, expiry);
        _rebalanceCron();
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
        s.nextCheckAt = _nextCheck(s.expiry, window, minInterval, s.lastRenewedAt, block.timestamp);

        _reschedule(targetId);
        _rebalanceCron();
    }

    function _onRenewed(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (, uint256 newExpiry, uint256 cost,, uint256 timestamp) =
            abi.decode(log_.data, (uint256, uint256, uint256, address, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known) return;
        if (newExpiry <= s.expiry) return;

        _clearPending(targetId);
        s.expiry = newExpiry;
        s.lastRenewedAt = timestamp;
        s.failureCount = 0;
        s.nextRetryAt = 0;
        s.lapseCheckDone = false;
        s.nextCheckAt = _nextCheck(newExpiry, s.renewalWindow, s.minRenewalInterval, timestamp, block.timestamp);

        _reschedule(targetId);

        emit RenewalConfirmed(targetId, newExpiry, cost, timestamp);
        _rebalanceCron();
    }

    function _onRenewalFailed(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (string memory reason,,) = abi.decode(log_.data, (string, uint256, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known || !s.pending) return;

        _clearPending(targetId);
        s.failureCount += 1;
        s.nextRetryAt = _retryTime(s);
        s.nextCheckAt = s.nextRetryAt;

        _reschedule(targetId);

        emit RetryScheduled(targetId, s.nextRetryAt, s.failureCount, reason);
        _rebalanceCron();
    }

    function _onNotDue(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        uint256 expiry = abi.decode(log_.data, (uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known || !s.pending) return;

        _clearPending(targetId);
        s.expiry = expiry;
        s.nextCheckAt = _nextCheck(expiry, s.renewalWindow, s.minRenewalInterval, s.lastRenewedAt, block.timestamp);

        _reschedule(targetId);

        emit StateUpdated(targetId, expiry);
        _rebalanceCron();
    }

    function _onSynced(LogRecord memory log_) internal {
        uint256 targetId = log_.topic1;
        (, uint256 newExpiry) = abi.decode(log_.data, (uint256, uint256));

        TargetState storage s = targetStates[targetId];
        if (!s.known || newExpiry == s.expiry) return;

        s.expiry = newExpiry;
        s.lapseCheckDone = false;
        s.nextCheckAt = _nextCheck(newExpiry, s.renewalWindow, s.minRenewalInterval, s.lastRenewedAt, block.timestamp);

        _reschedule(targetId);

        emit StateUpdated(targetId, newExpiry);
        _rebalanceCron();
    }

    function _setPaused(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.active = false;
        _clearPending(targetId);
        _queueRemove(targetId);
        _rebalanceCron();
    }

    function _setResumed(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known || s.cancelled) return;

        s.active = true;
        _clearPending(targetId);
        s.nextCheckAt = _nextCheck(s.expiry, s.renewalWindow, s.minRenewalInterval, s.lastRenewedAt, block.timestamp);

        _reschedule(targetId);
        _rebalanceCron();
    }

    function _setCancelled(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.active = false;
        s.cancelled = true;
        _clearPending(targetId);
        _queueRemove(targetId);
        _rebalanceCron();
    }

    function _onLapsed(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.active = false;
        _clearPending(targetId);
        _queueRemove(targetId);

        emit TargetLapsed(targetId);
        _rebalanceCron();
    }

    function _onOwnershipChanged(uint256 targetId) internal {
        TargetState storage s = targetStates[targetId];
        if (!s.known) return;

        s.active = false;
        _clearPending(targetId);
        _queueRemove(targetId);
        _rebalanceCron();
    }

    function _processCron() internal {
        _expirePending();
        _processDue();

        uint256 earliest = _earliestNextCheck();
        _rebalanceCron(earliest);

        emit Heartbeat(block.timestamp, earliest, dueQueue.length);
        _checkReserve();
    }

    /// @dev Clears callbacks that never returned and schedules their retry.
    ///      The pending list is ordered by timeout, so the loop stops at the first live callback.
    function _expirePending() internal {
        uint256 processed = 0;
        while (processed < MAX_DUE_PER_TICK && _pendingIds.length > 0) {
            uint256 targetId = _pendingIds[0];
            TargetState storage s = targetStates[targetId];

            if (block.timestamp < s.lastCheckAt + PENDING_TIMEOUT) break;

            s.pending = false;
            s.failureCount += 1;
            s.nextRetryAt = _retryTime(s);
            s.nextCheckAt = s.nextRetryAt;
            _pendingRemove(targetId);

            emit CheckTimedOut(targetId, s.lastCheckAt);

            if (s.active && !s.cancelled) _queueInsert(targetId);
            processed++;
        }
    }

    /// @dev Processes only due queue entries, bounded by `MAX_DUE_PER_TICK`.
    function _processDue() internal {
        uint256 processed = 0;
        while (processed < MAX_DUE_PER_TICK) {
            if (dueQueue.length == 0) break;

            uint256 targetId = dueQueue[0];
            TargetState storage s = targetStates[targetId];

            // Defensive cleanup. These states should never be queued.
            if (!s.known || !s.active || s.cancelled || s.pending) {
                _queueRemove(targetId);
                continue;
            }

            if (s.nextCheckAt > block.timestamp) break;

            processed += 1;
            _queueRemove(targetId);

            if (block.timestamp > _graceDeadline(s)) {
                if (!s.lapseCheckDone) {
                    s.lapseCheckDone = true;
                    _requestCheck(targetId, "lapse");
                } else {
                    s.active = false;
                    emit TargetLapsed(targetId);
                }
                continue;
            }

            _requestCheck(targetId, "due");
        }
    }

    function _requestCheck(uint256 targetId, string memory reason) internal {
        TargetState storage s = targetStates[targetId];
        s.pending = true;
        s.lastCheckAt = block.timestamp;

        _queueRemove(targetId);
        _pendingAdd(targetId);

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
        uint256 deadline = _graceDeadline(s);
        return candidate > deadline ? deadline : candidate;
    }

    function _retryDelay(uint256 failureCount) internal view returns (uint256 delay) {
        delay = RETRY_BASE_DELAY;
        for (uint256 i = 1; i < failureCount && delay < MAX_RETRY_DELAY; i++) {
            if (delay > MAX_RETRY_DELAY / 2) {
                delay = MAX_RETRY_DELAY;
                break;
            }
            delay *= 2;
        }
        if (delay > MAX_RETRY_DELAY) delay = MAX_RETRY_DELAY;
    }

    function _graceDeadline(TargetState storage s) internal view returns (uint256) {
        if (s.expiry > type(uint256).max - s.gracePeriod) return type(uint256).max;
        return s.expiry + s.gracePeriod;
    }

    /// @dev Earliest wake-up across scheduled checks and pending callback timeouts.
    function _earliestNextCheck() internal view returns (uint256 earliest) {
        bool found;

        if (dueQueue.length > 0) {
            earliest = targetStates[dueQueue[0]].nextCheckAt;
            found = true;
        }

        if (_pendingIds.length > 0) {
            uint256 deadline = targetStates[_pendingIds[0]].lastCheckAt + PENDING_TIMEOUT;
            if (!found || deadline < earliest) {
                earliest = deadline;
                found = true;
            }
        }

        if (!found) return 0;
    }

    function _selectCronTopic(uint256 earliest) internal view returns (uint256) {
        if (earliest == 0) return _slowestTierTopic();
        if (earliest <= block.timestamp) return _fastestTierTopic();

        uint256 delta = earliest - block.timestamp;
        if (delta == 0) delta = 1;

        uint256 bestTopic = 0;
        uint256 bestInterval = 0;
        for (uint256 i = 0; i < tiers.length; i++) {
            uint256 interval = tiers[i].interval;
            if (interval <= delta && interval > bestInterval) {
                bestInterval = interval;
                bestTopic = tiers[i].topic;
            }
        }

        return bestTopic == 0 ? _fastestTierTopic() : bestTopic;
    }

    function _slowestTierTopic() internal view returns (uint256 topic) {
        uint256 bestInterval = 0;
        for (uint256 i = 0; i < tiers.length; i++) {
            if (tiers[i].interval > bestInterval) {
                bestInterval = tiers[i].interval;
                topic = tiers[i].topic;
            }
        }
    }

    function _fastestTierTopic() internal view returns (uint256 topic) {
        uint256 bestInterval = type(uint256).max;
        for (uint256 i = 0; i < tiers.length; i++) {
            if (tiers[i].interval < bestInterval) {
                bestInterval = tiers[i].interval;
                topic = tiers[i].topic;
            }
        }
    }

    function _rebalanceCron() internal {
        _rebalanceCron(_earliestNextCheck());
    }

    function _rebalanceCron(uint256 earliest) internal {
        uint256 nextTopic = _selectCronTopic(earliest);
        uint256 previousTopic = currentCronTopic;
        if (nextTopic == previousTopic) return;

        currentCronTopic = nextTopic;

        SYSTEM.unsubscribe(
            block.chainid, LEGACY_SYSTEM, previousTopic, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(block.chainid, LEGACY_SYSTEM, nextTopic, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);

        emit CronChanged(previousTopic, nextTopic, earliest);
    }

    function _isCronTopic(uint256 topic) internal view returns (bool) {
        for (uint256 i = 0; i < tiers.length; i++) {
            if (tiers[i].topic == topic) return true;
        }
        return false;
    }

    /// @dev Reserve lookup is best effort. A failing system call must not stop the tick.
    function _checkReserve() internal {
        try IReactiveReserve(address(SYSTEM)).reserves(address(this)) returns (uint256 reserve) {
            if (reserve < MIN_REACTIVE_RESERVE) emit FundingLow(reserve);
        } catch { }
    }

    function _queueInsert(uint256 targetId) internal {
        if (_queueIndex[targetId] != 0) return;

        uint256 value = targetStates[targetId].nextCheckAt;
        uint256 length = dueQueue.length;
        uint256 index = length;

        while (index > 0 && targetStates[dueQueue[index - 1]].nextCheckAt > value) {
            index--;
        }

        dueQueue.push(targetId);
        for (uint256 i = length; i > index; i--) {
            dueQueue[i] = dueQueue[i - 1];
            _queueIndex[dueQueue[i]] = i + 1;
        }
        dueQueue[index] = targetId;
        _queueIndex[targetId] = index + 1;
    }

    function _queueRemove(uint256 targetId) internal {
        uint256 slot = _queueIndex[targetId];
        if (slot == 0) return;

        uint256 index = slot - 1;
        uint256 lastIndex = dueQueue.length - 1;
        for (uint256 i = index; i < lastIndex; i++) {
            dueQueue[i] = dueQueue[i + 1];
            _queueIndex[dueQueue[i]] = i + 1;
        }
        dueQueue.pop();
        delete _queueIndex[targetId];
    }

    /// @dev New requests use the current timestamp, so appending keeps deadlines ordered.
    function _pendingAdd(uint256 targetId) internal {
        if (_pendingIndex[targetId] != 0) return;
        _pendingIds.push(targetId);
        _pendingIndex[targetId] = _pendingIds.length;
    }

    function _pendingRemove(uint256 targetId) internal {
        uint256 slot = _pendingIndex[targetId];
        if (slot == 0) return;

        uint256 index = slot - 1;
        uint256 lastIndex = _pendingIds.length - 1;
        for (uint256 i = index; i < lastIndex; i++) {
            _pendingIds[i] = _pendingIds[i + 1];
            _pendingIndex[_pendingIds[i]] = i + 1;
        }
        _pendingIds.pop();
        delete _pendingIndex[targetId];
    }

    function _clearPending(uint256 targetId) internal {
        _pendingRemove(targetId);
        targetStates[targetId].pending = false;
    }

    function _canSchedule(TargetState storage s) internal view returns (bool) {
        return s.known && s.active && !s.cancelled && !s.pending;
    }

    function _reschedule(uint256 targetId) internal {
        _queueRemove(targetId);
        if (_canSchedule(targetStates[targetId])) _queueInsert(targetId);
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

    function targetQueued(uint256 targetId) external view returns (bool) {
        return _queueIndex[targetId] != 0;
    }

    /// @notice Scheduled targets waiting for a check. Targets with an outstanding callback are excluded.
    function queueLength() external view returns (uint256) {
        return dueQueue.length;
    }

    function pendingCount() external view returns (uint256) {
        return _pendingIds.length;
    }

    function tierCount() external view returns (uint256) {
        return tiers.length;
    }

    /// @notice Compatibility view for readers built against V1.
    function CRON_TOPIC() external view returns (uint256) {
        return currentCronTopic;
    }

    /// @notice Settles reactive fee debt from the contract's own REACT balance.
    function coverDebt() external {
        uint256 amount = _SERVICE_PROVIDER.debt(address(this));
        _coverDebt();
        emit DebtCovered(amount);
    }
}
