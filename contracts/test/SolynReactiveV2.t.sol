// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";
import { Vm } from "forge-std/Vm.sol";

import { IReactive } from "@reactive/src/interfaces/IReactive.sol";
import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";

import { SolynReactiveV2 } from "../src/SolynReactiveV2.sol";

/// @notice Minimal system contract for V2 tests. Etch this code at the real SYSTEM address.
contract MockSystemV2 {
    address internal constant LEGACY_SYSTEM = 0x0000000000000000000000000000000000fffFfF;

    uint256 public subscribeCount;
    uint256 public unsubscribeCount;
    uint256 public cronSubscribeCount;
    uint256 public cronUnsubscribeCount;
    uint256 public lastCronTopic;
    uint256 public lastUnsubscribedCronTopic;
    uint256 public activeCronTopic;

    uint256 public callbackCount;
    uint256 public lastChainId;
    address public lastRecipient;
    uint64 public lastGasLimit;
    bytes public lastPayload;
    uint256[] public callbackTargets;

    uint256 public reserveValue;
    bool public reservesRevert;

    event Subscribed(uint256 chainId, address contractAddress, uint256 topic0);
    event Unsubscribed(uint256 chainId, address contractAddress, uint256 topic0);
    event CallbackRequested(uint256 chainId, address recipient, uint64 gasLimit, bytes payload);

    function subscribe(uint256 chainId_, address contract_, uint256 topic0_, uint256, uint256, uint256) external {
        subscribeCount++;

        if (chainId_ == block.chainid && contract_ == LEGACY_SYSTEM) {
            cronSubscribeCount++;
            lastCronTopic = topic0_;
            activeCronTopic = topic0_;
        }

        emit Subscribed(chainId_, contract_, topic0_);
    }

    function unsubscribe(uint256 chainId_, address contract_, uint256 topic0_, uint256, uint256, uint256) external {
        unsubscribeCount++;

        if (chainId_ == block.chainid && contract_ == LEGACY_SYSTEM) {
            cronUnsubscribeCount++;
            lastUnsubscribedCronTopic = topic0_;
            if (activeCronTopic == topic0_) activeCronTopic = 0;
        }

        emit Unsubscribed(chainId_, contract_, topic0_);
    }

    function requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0 memory config_) external {
        callbackCount++;
        lastChainId = config_.chainId;
        lastRecipient = config_.recipient;
        lastGasLimit = config_.gasLimit;
        lastPayload = config_.payload;

        bytes memory payload = config_.payload;
        uint256 targetId;
        assembly {
            targetId := mload(add(payload, 68))
        }
        callbackTargets.push(targetId);

        emit CallbackRequested(config_.chainId, config_.recipient, config_.gasLimit, config_.payload);
    }

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function reserves(address) external view returns (uint256) {
        if (reservesRevert) revert("reserves unavailable");
        return reserveValue;
    }

    function setReserves(uint256 value) external {
        reserveValue = value;
    }

    function setReservesRevert(bool value) external {
        reservesRevert = value;
    }

    receive() external payable { }
}

contract SolynReactiveV2Test is Test {
    uint256 internal constant SEPOLIA_CHAIN_ID = 11155111;
    uint256 internal constant FAST_TOPIC = uint256(keccak256("CRON_10"));
    uint256 internal constant MEDIUM_TOPIC = uint256(keccak256("CRON_60"));
    uint256 internal constant SLOW_TOPIC = uint256(keccak256("CRON_100"));
    uint256 internal constant FAST_INTERVAL = 10 minutes;
    uint256 internal constant MEDIUM_INTERVAL = 1 hours;
    uint256 internal constant SLOW_INTERVAL = 24 hours;

    address internal constant SYSTEM_ADDR = 0x8888888888888888888888888888888888888888;
    address internal constant LEGACY_SYSTEM = 0x0000000000000000000000000000000000fffFfF;
    address internal constant VAULT = address(0x1111);

    bytes32 internal constant TARGET_ADDED_TOPIC = keccak256(
        "TargetAdded(uint256,address,address,bytes32,address,uint256,uint256,uint256,uint256,uint256,uint256,address)"
    );
    bytes32 internal constant TARGET_PAUSED_TOPIC = keccak256("TargetPaused(uint256)");
    bytes32 internal constant TARGET_RESUMED_TOPIC = keccak256("TargetResumed(uint256)");
    bytes32 internal constant TARGET_CANCELLED_TOPIC = keccak256("TargetCancelled(uint256)");
    bytes32 internal constant RENEWED_TOPIC = keccak256("Renewed(uint256,uint256,uint256,uint256,address,uint256)");
    bytes32 internal constant RENEWAL_FAILED_TOPIC = keccak256("RenewalFailed(uint256,string,uint256,uint256)");
    bytes32 internal constant NOT_DUE_TOPIC = keccak256("NotDue(uint256,uint256)");
    bytes32 internal constant HEARTBEAT_TOPIC = keccak256("Heartbeat(uint256,uint256,uint256)");
    bytes32 internal constant CRON_CHANGED_TOPIC = keccak256("CronChanged(uint256,uint256,uint256)");
    bytes32 internal constant FUNDING_LOW_TOPIC = keccak256("FundingLow(uint256)");

    SolynReactiveV2 internal reactive;
    MockSystemV2 internal system;

    function setUp() public {
        vm.warp(1_700_000_000);
        system = new MockSystemV2();
        vm.etch(SYSTEM_ADDR, address(system).code);

        reactive = new SolynReactiveV2(SEPOLIA_CHAIN_ID, _defaultTiers(), 30, 600, 120, 10, 1 ether);
        reactive.setVault(VAULT);
    }

    function _defaultTiers() internal pure returns (SolynReactiveV2.CronTier[] memory list) {
        list = new SolynReactiveV2.CronTier[](3);
        // Intentionally unsorted. Selection must not depend on array order.
        list[0] = SolynReactiveV2.CronTier({ topic: MEDIUM_TOPIC, interval: MEDIUM_INTERVAL });
        list[1] = SolynReactiveV2.CronTier({ topic: SLOW_TOPIC, interval: SLOW_INTERVAL });
        list[2] = SolynReactiveV2.CronTier({ topic: FAST_TOPIC, interval: FAST_INTERVAL });
    }

    function _system() internal pure returns (MockSystemV2) {
        return MockSystemV2(payable(SYSTEM_ADDR));
    }

    function _log(bytes32 topic0, uint256 topic1, uint256 topic2, bytes memory data)
        internal
        view
        returns (IReactive.LogRecord memory)
    {
        return IReactive.LogRecord({
            chainId: SEPOLIA_CHAIN_ID,
            contractAddress: VAULT,
            topic0: uint256(topic0),
            topic1: topic1,
            topic2: topic2,
            topic3: 0,
            data: data,
            blockNumber: block.number,
            opCode: 0,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
    }

    function _cronLog() internal view returns (IReactive.LogRecord memory) {
        return IReactive.LogRecord({
            chainId: block.chainid,
            contractAddress: LEGACY_SYSTEM,
            topic0: reactive.currentCronTopic(),
            topic1: 0,
            topic2: 0,
            topic3: 0,
            data: abi.encode(block.number),
            blockNumber: block.number,
            opCode: 0,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
    }

    function _deliver(IReactive.LogRecord memory log_) internal {
        vm.prank(SYSTEM_ADDR);
        reactive.react(log_);
    }

    function _targetAddedLog(uint256 id, uint256 expiry, uint256 window)
        internal
        view
        returns (IReactive.LogRecord memory)
    {
        bytes memory data = abi.encode(
            address(0xADA),
            bytes32(id),
            address(0),
            expiry,
            window,
            uint256(30 days),
            uint256(0),
            uint256(7 days),
            uint256(1 ether),
            address(0)
        );
        return _log(TARGET_ADDED_TOPIC, id, uint256(uint160(address(this))), data);
    }

    function _addTarget(uint256 id, uint256 expiry, uint256 window) internal {
        _deliver(_targetAddedLog(id, expiry, window));
    }

    function _renewedLog(uint256 id, uint256 newExpiry, uint256 timestamp)
        internal
        view
        returns (IReactive.LogRecord memory)
    {
        uint256 oldExpiry = reactive.targetExpiry(id);
        bytes memory data = abi.encode(oldExpiry, newExpiry, uint256(0.1 ether), address(0), timestamp);
        return _log(RENEWED_TOPIC, id, 0, data);
    }

    function _failedLog(uint256 id, string memory reason) internal view returns (IReactive.LogRecord memory) {
        bytes memory data = abi.encode(reason, uint256(1 ether), uint256(0));
        return _log(RENEWAL_FAILED_TOPIC, id, 0, data);
    }

    function _findLog(Vm.Log[] memory logs, bytes32 topic0) internal pure returns (bool found, uint256 index) {
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics.length > 0 && logs[i].topics[0] == topic0) return (true, i);
        }
        return (false, 0);
    }

    function _contains(Vm.Log[] memory logs, bytes32 topic0) internal pure returns (bool) {
        (bool found,) = _findLog(logs, topic0);
        return found;
    }

    function testConstructorSelectsSlowestTier() public view {
        assertEq(reactive.currentCronTopic(), SLOW_TOPIC);
        assertEq(reactive.CRON_TOPIC(), SLOW_TOPIC);
        assertEq(reactive.tierCount(), 3);
        assertEq(_system().activeCronTopic(), SLOW_TOPIC);
        assertEq(_system().cronSubscribeCount(), 1);
        assertEq(_system().cronUnsubscribeCount(), 0);
        assertEq(reactive.vault(), VAULT);
        assertEq(_system().subscribeCount(), 12);
    }

    function testTargetAddedSelectsFasterTierWhenDueSoon() public {
        uint256 now_ = block.timestamp;
        uint256 expiry = now_ + 30 days;
        uint256 window = 30 days - 5 minutes;
        uint256 expectedNext = now_ + 5 minutes;

        vm.recordLogs();
        _addTarget(1, expiry, window);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        assertEq(reactive.targetNextCheck(1), expectedNext);
        assertEq(reactive.currentCronTopic(), FAST_TOPIC);
        assertEq(_system().activeCronTopic(), FAST_TOPIC);
        assertEq(_system().cronSubscribeCount(), 2);
        assertEq(_system().cronUnsubscribeCount(), 1);
        assertEq(_system().lastUnsubscribedCronTopic(), SLOW_TOPIC);

        (bool found, uint256 index) = _findLog(logs, CRON_CHANGED_TOPIC);
        assertTrue(found);
        (uint256 previous, uint256 next, uint256 earliest) = abi.decode(logs[index].data, (uint256, uint256, uint256));
        assertEq(previous, SLOW_TOPIC);
        assertEq(next, FAST_TOPIC);
        assertEq(earliest, expectedNext);
    }

    function testSelectsSlowestTierThatFits() public {
        uint256 now_ = block.timestamp;
        _addTarget(1, now_ + 30 days, 30 days - 2 hours);

        assertEq(reactive.targetNextCheck(1), now_ + 2 hours);
        assertEq(reactive.currentCronTopic(), MEDIUM_TOPIC);
        assertEq(_system().activeCronTopic(), MEDIUM_TOPIC);
    }

    function testOverdueTargetSelectsFastestTier() public {
        _addTarget(1, block.timestamp + 1 days, 30 days);

        assertEq(reactive.targetNextCheck(1), block.timestamp);
        assertEq(reactive.currentCronTopic(), FAST_TOPIC);
    }

    function testCronProcessesAllDueTargetsNotJustThree() public {
        uint256 expiry = block.timestamp + 1 days;
        for (uint256 id = 1; id <= 6; id++) {
            _addTarget(id, expiry, 30 days);
        }

        _deliver(_cronLog());

        assertEq(_system().callbackCount(), 6);
        assertEq(reactive.pendingCount(), 6);
        assertEq(reactive.queueLength(), 0);

        for (uint256 id = 1; id <= 6; id++) {
            assertEq(_system().callbackTargets(id - 1), id);
            assertTrue(reactive.targetPending(id));
        }
    }

    function testRenewedReschedulesAndQueueOrder() public {
        uint256 now_ = block.timestamp;
        _addTarget(1, now_ + 30 days, 30 days);
        _addTarget(2, now_ + 30 days, 28 days);

        assertEq(reactive.targetNextCheck(1), now_);
        assertEq(reactive.targetNextCheck(2), now_ + 2 days);
        assertEq(reactive.queueLength(), 2);
        assertEq(reactive.dueQueue(0), 1);
        assertEq(reactive.dueQueue(1), 2);

        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 1);
        assertEq(_system().callbackTargets(0), 1);
        assertTrue(reactive.targetPending(1));

        uint256 newExpiry = now_ + 60 days;
        _deliver(_renewedLog(1, newExpiry, now_));

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetExpiry(1), newExpiry);
        assertEq(reactive.targetNextCheck(1), now_ + 30 days);
        assertEq(reactive.pendingCount(), 0);
        assertEq(reactive.queueLength(), 2);
        assertEq(reactive.dueQueue(0), 2);
        assertEq(reactive.dueQueue(1), 1);
        assertEq(reactive.currentCronTopic(), SLOW_TOPIC);
    }

    function testRenewalFailureSchedulesRetryAndPendingTimeoutClears() public {
        _addTarget(1, block.timestamp + 30 days, 30 days);
        _deliver(_cronLog());
        assertTrue(reactive.targetPending(1));
        assertEq(_system().callbackCount(), 1);

        uint256 firstCheckAt = block.timestamp;
        _deliver(_failedLog(1, "insufficient_balance"));

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetFailureCount(1), 1);
        assertEq(reactive.targetNextCheck(1), firstCheckAt + 30);
        assertEq(reactive.queueLength(), 1);
        assertEq(reactive.pendingCount(), 0);

        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 1);

        vm.warp(firstCheckAt + 31);
        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 2);
        assertTrue(reactive.targetPending(1));

        uint256 secondCheckAt = block.timestamp;
        vm.warp(secondCheckAt + 121);
        _deliver(_cronLog());

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetFailureCount(1), 2);
        assertEq(reactive.targetNextCheck(1), block.timestamp + 60);
        assertEq(reactive.queueLength(), 1);
        assertEq(reactive.pendingCount(), 0);
        assertEq(_system().callbackCount(), 2);
    }

    function testPauseRemovesResumeReinsertsCancelRemoves() public {
        uint256 now_ = block.timestamp;
        _addTarget(1, now_ + 31 days, 30 days);
        _addTarget(2, now_ + 32 days, 30 days);

        assertEq(reactive.queueLength(), 2);
        assertEq(reactive.dueQueue(0), 1);
        assertEq(reactive.dueQueue(1), 2);

        _deliver(_log(TARGET_PAUSED_TOPIC, 1, 0, ""));
        assertFalse(reactive.targetActive(1));
        assertFalse(reactive.targetQueued(1));
        assertEq(reactive.queueLength(), 1);
        assertEq(reactive.dueQueue(0), 2);

        _deliver(_log(TARGET_RESUMED_TOPIC, 1, 0, ""));
        assertTrue(reactive.targetActive(1));
        assertTrue(reactive.targetQueued(1));
        assertEq(reactive.queueLength(), 2);
        assertEq(reactive.dueQueue(0), 1);
        assertEq(reactive.targetNextCheck(1), now_ + 1 days);

        _deliver(_log(TARGET_CANCELLED_TOPIC, 2, 0, ""));
        assertFalse(reactive.targetActive(2));
        assertFalse(reactive.targetQueued(2));
        assertEq(reactive.queueLength(), 1);
        assertEq(reactive.dueQueue(0), 1);

        vm.warp(reactive.targetNextCheck(1));
        _deliver(_cronLog());

        assertEq(_system().callbackCount(), 1);
        assertEq(_system().callbackTargets(0), 1);
        assertTrue(reactive.targetPending(1));

        // Pausing clears the outstanding flag and removes the target from the queue.
        _deliver(_log(TARGET_PAUSED_TOPIC, 1, 0, ""));
        assertFalse(reactive.targetPending(1));
        assertEq(reactive.pendingCount(), 0);
        assertEq(reactive.queueLength(), 0);

        // Resuming reinserts it as due immediately because its window covers now.
        _deliver(_log(TARGET_RESUMED_TOPIC, 1, 0, ""));
        assertTrue(reactive.targetQueued(1));
        assertEq(reactive.queueLength(), 1);
        assertEq(reactive.targetNextCheck(1), block.timestamp);
    }

    function testStaleAndDuplicateEventsIgnored() public {
        uint256 now_ = block.timestamp;
        uint256 expiry = now_ + 30 days;
        _addTarget(1, expiry, 30 days);

        uint256 next = reactive.targetNextCheck(1);
        assertEq(next, now_);
        assertEq(reactive.queueLength(), 1);

        // Duplicate add does not change the known target.
        _addTarget(1, expiry + 100 days, 30 days);
        assertEq(reactive.targetCount(), 1);
        assertEq(reactive.targetExpiry(1), expiry);
        assertEq(reactive.targetNextCheck(1), next);

        // Unknown targets are ignored.
        _deliver(_renewedLog(99, expiry + 1 days, now_));
        _deliver(_failedLog(99, "unknown"));
        _deliver(_log(TARGET_PAUSED_TOPIC, 99, 0, ""));
        assertEq(reactive.targetCount(), 1);
        assertEq(reactive.targetExpiry(99), 0);
        assertFalse(reactive.targetActive(99));

        // A failure without an outstanding callback is stale.
        _deliver(_failedLog(1, "stale"));
        assertEq(reactive.targetFailureCount(1), 0);

        // A NotDue without an outstanding callback is stale.
        _deliver(_log(NOT_DUE_TOPIC, 1, 0, abi.encode(expiry + 10 days)));
        assertEq(reactive.targetExpiry(1), expiry);
        assertEq(reactive.targetNextCheck(1), next);

        // A renewed event that does not advance the expiry is stale.
        _deliver(_renewedLog(1, expiry - 1 days, now_));
        assertEq(reactive.targetExpiry(1), expiry);
        assertEq(reactive.targetNextCheck(1), next);
        assertEq(reactive.queueLength(), 1);
    }

    function testTargetStatesGetterMatchesV1Layout() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry, 30 days);

        (
            address owner,
            uint256 stateExpiry,
            uint256 window,
            uint256 duration,
            uint256 minInterval,
            uint256 grace,
            uint256 nextCheck,
            uint256 lastCheck,
            uint256 nextRetry,
            uint256 lastRenewed,
            uint256 failure,
            bool known,
            bool active,
            bool pending,
            bool cancelled,
            bool lapseDone
        ) = reactive.targetStates(1);

        assertEq(owner, address(this));
        assertEq(stateExpiry, expiry);
        assertEq(window, 30 days);
        assertEq(duration, 30 days);
        assertEq(minInterval, 0);
        assertEq(grace, 7 days);
        assertEq(nextCheck, block.timestamp);
        assertEq(lastCheck, 0);
        assertEq(nextRetry, 0);
        assertEq(lastRenewed, 0);
        assertEq(failure, 0);
        assertTrue(known);
        assertTrue(active);
        assertFalse(pending);
        assertFalse(cancelled);
        assertFalse(lapseDone);
    }

    function testCronCapsDueWorkPerTick() public {
        uint256 expiry = block.timestamp + 1 days;
        for (uint256 id = 1; id <= 12; id++) {
            _addTarget(id, expiry, 30 days);
        }

        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 10);
        assertEq(reactive.pendingCount(), 10);
        assertEq(reactive.queueLength(), 2);

        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 12);
        assertEq(reactive.pendingCount(), 12);
        assertEq(reactive.queueLength(), 0);
    }

    function testRepeatedTicksDoNotResubscribeWhenTierUnchanged() public {
        _addTarget(1, block.timestamp + 30 days, 30 days);
        assertEq(reactive.currentCronTopic(), FAST_TOPIC);

        uint256 subs = _system().cronSubscribeCount();
        uint256 unsubs = _system().cronUnsubscribeCount();
        assertEq(subs, 2);
        assertEq(unsubs, 1);

        _deliver(_cronLog());
        assertEq(reactive.currentCronTopic(), FAST_TOPIC);
        assertEq(_system().cronSubscribeCount(), subs);
        assertEq(_system().cronUnsubscribeCount(), unsubs);

        _deliver(_cronLog());
        assertEq(reactive.currentCronTopic(), FAST_TOPIC);
        assertEq(_system().cronSubscribeCount(), subs);
        assertEq(_system().cronUnsubscribeCount(), unsubs);
    }

    function testHeartbeatOnEmptyQueue() public {
        _system().setReserves(2 ether);

        vm.recordLogs();
        _deliver(_cronLog());
        Vm.Log[] memory logs = vm.getRecordedLogs();

        (bool found, uint256 index) = _findLog(logs, HEARTBEAT_TOPIC);
        assertTrue(found);
        (uint256 timestamp, uint256 earliest, uint256 queueLen) =
            abi.decode(logs[index].data, (uint256, uint256, uint256));
        assertEq(timestamp, block.timestamp);
        assertEq(earliest, 0);
        assertEq(queueLen, 0);
        assertFalse(_contains(logs, FUNDING_LOW_TOPIC));
    }

    function testFuzzQueueStaysSorted(uint256[8] memory windows) public {
        uint256 expiry = block.timestamp + 30 days;
        for (uint256 i = 0; i < 8; i++) {
            uint256 window = windows[i] % (30 days + 1);
            _addTarget(i + 1, expiry, window);
        }

        uint256 len = reactive.queueLength();
        assertEq(len, 8);

        uint256 previous;
        for (uint256 i = 0; i < len; i++) {
            uint256 id = reactive.dueQueue(i);
            assertTrue(reactive.targetQueued(id));
            uint256 next = reactive.targetNextCheck(id);
            if (i > 0) assertLe(previous, next);
            previous = next;
        }
    }

    function testHeartbeatAndFundingLow() public {
        uint256 now_ = block.timestamp;
        _addTarget(1, now_ + 31 days, 30 days);
        uint256 expectedNext = reactive.targetNextCheck(1);

        _system().setReserves(0.5 ether);
        vm.warp(now_ + 100);

        vm.recordLogs();
        _deliver(_cronLog());
        Vm.Log[] memory logs = vm.getRecordedLogs();

        (bool heartbeatFound, uint256 heartbeatIndex) = _findLog(logs, HEARTBEAT_TOPIC);
        assertTrue(heartbeatFound);
        (uint256 timestamp, uint256 earliest, uint256 queueLen) =
            abi.decode(logs[heartbeatIndex].data, (uint256, uint256, uint256));
        assertEq(timestamp, block.timestamp);
        assertEq(earliest, expectedNext);
        assertEq(queueLen, 1);

        (bool fundingFound, uint256 fundingIndex) = _findLog(logs, FUNDING_LOW_TOPIC);
        assertTrue(fundingFound);
        assertEq(abi.decode(logs[fundingIndex].data, (uint256)), 0.5 ether);

        // A healthy reserve emits Heartbeat without FundingLow.
        _system().setReserves(2 ether);
        vm.recordLogs();
        _deliver(_cronLog());
        logs = vm.getRecordedLogs();
        assertTrue(_contains(logs, HEARTBEAT_TOPIC));
        assertFalse(_contains(logs, FUNDING_LOW_TOPIC));

        // A reverting reserve lookup must not stop the tick.
        _system().setReservesRevert(true);
        vm.recordLogs();
        _deliver(_cronLog());
        logs = vm.getRecordedLogs();
        assertTrue(_contains(logs, HEARTBEAT_TOPIC));
        assertFalse(_contains(logs, FUNDING_LOW_TOPIC));
    }

    function testSetVaultOnceAndUnauthorizedReactRejected() public {
        vm.expectRevert(SolynReactiveV2.VaultAlreadySet.selector);
        reactive.setVault(address(0x2222));

        SolynReactiveV2 fresh = new SolynReactiveV2(SEPOLIA_CHAIN_ID, _defaultTiers(), 30, 600, 120, 10, 1 ether);

        vm.prank(address(0xBEEF));
        vm.expectRevert();
        fresh.setVault(VAULT);

        fresh.setVault(VAULT);
        assertEq(fresh.vault(), VAULT);

        vm.expectRevert(SolynReactiveV2.VaultAlreadySet.selector);
        fresh.setVault(address(0x3333));

        IReactive.LogRecord memory cronLog = _cronLog();
        vm.prank(address(0xBEEF));
        vm.expectRevert();
        reactive.react(cronLog);
    }
}
