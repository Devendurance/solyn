// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { IReactive } from "@reactive/src/interfaces/IReactive.sol";

import { SolynReactive } from "../src/SolynReactive.sol";
import { MockSystem } from "./mocks/MockSystem.sol";

contract SolynReactiveTest is Test {
    uint256 internal constant SEPOLIA_CHAIN_ID = 11155111;
    uint256 internal constant CRON_TOPIC = 0x04463f7c1651e6b9774d7f85c85bb94654e3c46ca79b0c16fb16d4183307b687;
    address internal constant SYSTEM_ADDR = 0x8888888888888888888888888888888888888888;
    address internal constant VAULT = address(0x1111);

    bytes32 internal constant TARGET_ADDED_TOPIC = keccak256(
        "TargetAdded(uint256,address,address,bytes32,address,uint256,uint256,uint256,uint256,uint256,uint256,address)"
    );
    bytes32 internal constant TARGET_UPDATED_TOPIC =
        keccak256("TargetUpdated(uint256,uint256,uint256,uint256,uint256,uint256)");
    bytes32 internal constant TARGET_PAUSED_TOPIC = keccak256("TargetPaused(uint256)");
    bytes32 internal constant TARGET_RESUMED_TOPIC = keccak256("TargetResumed(uint256)");
    bytes32 internal constant TARGET_CANCELLED_TOPIC = keccak256("TargetCancelled(uint256)");
    bytes32 internal constant RENEWED_TOPIC = keccak256("Renewed(uint256,uint256,uint256,uint256,address,uint256)");
    bytes32 internal constant RENEWAL_FAILED_TOPIC = keccak256("RenewalFailed(uint256,string,uint256,uint256)");
    bytes32 internal constant NOT_DUE_TOPIC = keccak256("NotDue(uint256,uint256)");
    bytes32 internal constant LAPSED_TOPIC = keccak256("Lapsed(uint256,uint256,uint256)");

    SolynReactive internal reactive;
    MockSystem internal system;

    function setUp() public {
        vm.warp(1_700_000_000);
        system = new MockSystem();
        vm.etch(SYSTEM_ADDR, address(system).code);

        reactive = new SolynReactive(SEPOLIA_CHAIN_ID, CRON_TOPIC, 30, 600, 120);
        reactive.setVault(VAULT);
    }

    function _system() internal view returns (MockSystem) {
        return MockSystem(payable(SYSTEM_ADDR));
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
            contractAddress: 0x0000000000000000000000000000000000fffFfF,
            topic0: CRON_TOPIC,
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

    function _addTarget(uint256 id, uint256 expiry) internal {
        bytes memory data = abi.encode(
            address(0xADA),
            bytes32(uint256(id)),
            address(0),
            expiry,
            uint256(30 days),
            uint256(30 days),
            uint256(29 days),
            uint256(7 days),
            uint256(1 ether),
            address(0)
        );
        _deliver(_log(TARGET_ADDED_TOPIC, id, uint256(uint160(address(this))), data));
    }

    function _callbackTargetId() internal view returns (uint256 id) {
        bytes memory payload = _system().lastPayload();
        require(payload.length == 68, "unexpected payload length");
        assembly {
            id := mload(add(payload, 68))
        }
    }

    function testCronConfiguration() public {
        assertGe(_system().subscribeCount(), 1);
        assertEq(reactive.CRON_TOPIC(), CRON_TOPIC);
    }

    function testSetVaultSubscribes() public {
        assertEq(reactive.vault(), VAULT);
        assertEq(_system().subscribeCount(), 12);
    }

    function testSetVaultTwiceRejected() public {
        vm.expectRevert();
        reactive.setVault(address(0x1234));
    }

    function testTargetAdded() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);

        assertEq(reactive.targetCount(), 1);
        assertEq(reactive.targetExpiry(1), expiry);
        assertEq(reactive.targetNextCheck(1), block.timestamp);
        assertTrue(reactive.targetActive(1));
        assertFalse(reactive.targetPending(1));
    }

    function testCronRequestsCallback() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);

        vm.warp(expiry - 30 days);

        _deliver(_cronLog());

        assertEq(_system().callbackCount(), 1);
        assertEq(_system().lastChainId(), SEPOLIA_CHAIN_ID);
        assertEq(_system().lastRecipient(), VAULT);
        assertEq(_callbackTargetId(), 1);
        assertTrue(reactive.targetPending(1));
    }

    function testRenewedUpdatesState() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);
        vm.warp(expiry - 30 days);
        _deliver(_cronLog());

        uint256 timestamp = block.timestamp;
        uint256 newExpiry = expiry + 30 days;
        bytes memory data = abi.encode(expiry, newExpiry, uint256(0.1 ether), address(0), timestamp);
        _deliver(_log(RENEWED_TOPIC, 1, 0, data));

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetExpiry(1), newExpiry);
        assertEq(reactive.targetNextCheck(1), newExpiry - 30 days);
        assertEq(reactive.targetFailureCount(1), 0);
    }

    function testRenewalFailedSchedulesRetry() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);
        vm.warp(expiry - 30 days);
        _deliver(_cronLog());

        bytes memory data = abi.encode("insufficient_balance", uint256(1 ether), uint256(0));
        _deliver(_log(RENEWAL_FAILED_TOPIC, 1, 0, data));

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetFailureCount(1), 1);
        assertGt(reactive.targetNextCheck(1), block.timestamp);
        assertLe(reactive.targetNextCheck(1), expiry + 7 days);
    }

    function testPendingTimeoutSchedulesRetry() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);
        vm.warp(expiry - 30 days);
        _deliver(_cronLog());

        vm.warp(block.timestamp + 121);
        _deliver(_cronLog());

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetFailureCount(1), 1);
    }

    function testPauseAndResume() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);

        _deliver(_log(TARGET_PAUSED_TOPIC, 1, 0, ""));
        assertFalse(reactive.targetActive(1));

        vm.warp(expiry - 30 days);
        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 0);

        _deliver(_log(TARGET_RESUMED_TOPIC, 1, 0, ""));
        assertTrue(reactive.targetActive(1));

        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 1);
    }

    function testCancelStops() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);

        _deliver(_log(TARGET_CANCELLED_TOPIC, 1, 0, ""));
        assertFalse(reactive.targetActive(1));

        vm.warp(expiry - 30 days);
        _deliver(_cronLog());
        assertEq(_system().callbackCount(), 0);
    }

    function testNotDueUpdatesExpiry() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);
        vm.warp(expiry - 30 days);
        _deliver(_cronLog());

        uint256 later = expiry + 100 days;
        _deliver(_log(NOT_DUE_TOPIC, 1, 0, abi.encode(later)));

        assertFalse(reactive.targetPending(1));
        assertEq(reactive.targetExpiry(1), later);
        assertEq(reactive.targetNextCheck(1), later - 30 days);
    }

    function testTargetUpdated() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);

        bytes memory data =
            abi.encode(uint256(10 days), uint256(20 days), uint256(19 days), uint256(5 days), uint256(2 ether));
        _deliver(_log(TARGET_UPDATED_TOPIC, 1, 0, data));

        (uint256 window, uint256 duration, uint256 minInterval, uint256 grace) = reactive.targetRule(1);
        assertEq(window, 10 days);
        assertEq(duration, 20 days);
        assertEq(minInterval, 19 days);
        assertEq(grace, 5 days);
    }

    function testLapsedStops() public {
        uint256 expiry = block.timestamp + 30 days;
        _addTarget(1, expiry);

        _deliver(_log(LAPSED_TOPIC, 1, 0, abi.encode(expiry, expiry + 7 days)));

        assertFalse(reactive.targetActive(1));
    }

    function testUnauthorizedReactRejected() public {
        uint256 expiry = block.timestamp + 30 days;
        bytes memory data = abi.encode(
            address(0xADA),
            bytes32(uint256(1)),
            address(0),
            expiry,
            uint256(30 days),
            uint256(30 days),
            uint256(29 days),
            uint256(7 days),
            uint256(1 ether),
            address(0)
        );

        vm.expectRevert();
        reactive.react(_log(TARGET_ADDED_TOPIC, 1, uint256(uint160(address(this))), data));
    }
}
