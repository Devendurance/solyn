// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";

import { SolynVault } from "../src/SolynVault.sol";
import { SolynReactive } from "../src/SolynReactive.sol";
import { EthReserve } from "../src/EthReserve.sol";
import { MockERC20 } from "./mocks/MockERC20.sol";
import { MockRenewable } from "./mocks/MockRenewable.sol";
import { MockCallbackProxy } from "./mocks/MockCallbackProxy.sol";
import { MockSystem } from "./mocks/MockSystem.sol";

contract SolynLoopTest is Test {
    uint256 internal constant SEPOLIA_CHAIN_ID = 11155111;
    uint256 internal constant CRON_TOPIC = 0x04463f7c1651e6b9774d7f85c85bb94654e3c46ca79b0c16fb16d4183307b687;
    address internal constant SYSTEM_ADDR = 0x8888888888888888888888888888888888888888;

    bytes32 internal constant TARGET_ADDED_TOPIC = keccak256(
        "TargetAdded(uint256,address,address,bytes32,address,uint256,uint256,uint256,uint256,uint256,uint256,address)"
    );
    bytes32 internal constant RENEWED_TOPIC = keccak256("Renewed(uint256,uint256,uint256,uint256,address,uint256)");
    bytes32 internal constant RENEWAL_FAILED_TOPIC = keccak256("RenewalFailed(uint256,string,uint256,uint256)");

    MockERC20 internal usdc;
    EthReserve internal reserve;
    MockRenewable internal target;
    MockCallbackProxy internal proxy;
    MockSystem internal system;
    SolynVault internal vault;
    SolynReactive internal reactive;

    uint256 internal constant COST = 0.1 ether;

    function setUp() public {
        vm.warp(1_700_000_000);

        usdc = new MockERC20("USD Coin", "USDC");
        reserve = new EthReserve();
        proxy = new MockCallbackProxy();
        target = new MockRenewable(address(0), COST, block.timestamp + 30 days, address(this));

        system = new MockSystem();
        vm.etch(SYSTEM_ADDR, address(system).code);

        reactive = new SolynReactive(SEPOLIA_CHAIN_ID, CRON_TOPIC, 30, 600, 120);

        address[] memory adapters = new address[](1);
        adapters[0] = address(target);

        vault = new SolynVault(
            IPayable(payable(address(proxy))), address(reactive), address(usdc), address(reserve), adapters
        );
        reserve.setVault(address(vault));
        reactive.setVault(address(vault));

        vm.deal(address(this), 100 ether);
        usdc.mint(address(this), 100e6);
        usdc.approve(address(vault), type(uint256).max);
    }

    function _system() internal view returns (MockSystem) {
        return MockSystem(payable(SYSTEM_ADDR));
    }

    function _addTarget(uint256 value) internal returns (uint256 id) {
        id = vault.addTarget{ value: value }(
            address(target),
            bytes32(uint256(1)),
            address(0),
            30 days,
            30 days,
            29 days,
            7 days,
            0.2 ether,
            "",
            address(0)
        );
        _deliverAdded(id);
    }

    function _deliverAdded(uint256 id) internal {
        bytes memory data = abi.encode(
            address(target),
            bytes32(uint256(1)),
            address(0),
            vault.targetExpiry(id),
            uint256(30 days),
            uint256(30 days),
            uint256(29 days),
            uint256(7 days),
            uint256(0.2 ether),
            address(0)
        );
        IReactive.LogRecord memory log_ = IReactive.LogRecord({
            chainId: SEPOLIA_CHAIN_ID,
            contractAddress: address(vault),
            topic0: uint256(TARGET_ADDED_TOPIC),
            topic1: id,
            topic2: uint256(uint160(address(this))),
            topic3: 0,
            data: data,
            blockNumber: block.number,
            opCode: 0,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
        vm.prank(SYSTEM_ADDR);
        reactive.react(log_);
    }

    function _deliverCron() internal {
        IReactive.LogRecord memory log_ = IReactive.LogRecord({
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
        vm.prank(SYSTEM_ADDR);
        reactive.react(log_);
    }

    function _callbackTargetId() internal view returns (uint256 id) {
        bytes memory payload = _system().lastPayload();
        require(payload.length == 68, "unexpected payload length");
        assembly {
            id := mload(add(payload, 68))
        }
    }

    function _deliverRenewed(uint256 id, uint256 oldExpiry, uint256 newExpiry, uint256 cost) internal {
        bytes memory data = abi.encode(oldExpiry, newExpiry, cost, address(0), block.timestamp);
        IReactive.LogRecord memory log_ = IReactive.LogRecord({
            chainId: SEPOLIA_CHAIN_ID,
            contractAddress: address(vault),
            topic0: uint256(RENEWED_TOPIC),
            topic1: id,
            topic2: 0,
            topic3: 0,
            data: data,
            blockNumber: block.number,
            opCode: 0,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
        vm.prank(SYSTEM_ADDR);
        reactive.react(log_);
    }

    function _deliverFailed(uint256 id, string memory reason, uint256 cost, uint256 balance) internal {
        bytes memory data = abi.encode(reason, cost, balance);
        IReactive.LogRecord memory log_ = IReactive.LogRecord({
            chainId: SEPOLIA_CHAIN_ID,
            contractAddress: address(vault),
            topic0: uint256(RENEWAL_FAILED_TOPIC),
            topic1: id,
            topic2: 0,
            topic3: 0,
            data: data,
            blockNumber: block.number,
            opCode: 0,
            blockHash: 0,
            txHash: 0,
            logIndex: 0
        });
        vm.prank(SYSTEM_ADDR);
        reactive.react(log_);
    }

    function testFullLoop() public {
        uint256 id = _addTarget(1 ether);
        uint256 oldExpiry = vault.targetExpiry(id);

        vm.warp(oldExpiry - 30 days);
        _deliverCron();

        assertEq(_callbackTargetId(), id);
        assertEq(_system().lastRecipient(), address(vault));

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);

        uint256 newExpiry = vault.targetExpiry(id);
        assertGt(newExpiry, oldExpiry);
        assertEq(target.renewCount(), 1);

        _deliverRenewed(id, oldExpiry, newExpiry, COST);

        assertEq(reactive.targetExpiry(id), newExpiry);
        assertFalse(reactive.targetPending(id));
        assertEq(reactive.targetFailureCount(id), 0);
    }

    function testLowBalanceRecovery() public {
        uint256 id = _addTarget(0.05 ether);
        uint256 oldExpiry = vault.targetExpiry(id);

        vm.warp(oldExpiry - 30 days);
        _deliverCron();

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);

        assertEq(target.renewCount(), 0);
        assertEq(vault.targetBalance(id), 0.05 ether);

        _deliverFailed(id, "insufficient_balance", COST, 0.05 ether);
        assertEq(reactive.targetFailureCount(id), 1);

        vault.depositETH{ value: 0.1 ether }(id);
        assertEq(vault.targetBalance(id), 0.15 ether);

        vm.warp(block.timestamp + 31);
        _deliverCron();

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);

        uint256 newExpiry = vault.targetExpiry(id);
        assertGt(newExpiry, oldExpiry);
        assertEq(target.renewCount(), 1);

        _deliverRenewed(id, oldExpiry, newExpiry, COST);
        assertEq(reactive.targetFailureCount(id), 0);
        assertEq(reactive.targetExpiry(id), newExpiry);
    }

    function testDuplicateCallbackDoesNotRenewTwice() public {
        uint256 id = _addTarget(1 ether);
        uint256 oldExpiry = vault.targetExpiry(id);

        vm.warp(oldExpiry - 30 days);
        _deliverCron();

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);
        assertEq(target.renewCount(), 1);

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);
        assertEq(target.renewCount(), 1);
    }

    function testPausedTargetCallbackRejected() public {
        uint256 id = _addTarget(1 ether);
        vault.pause(id);

        vm.warp(block.timestamp + 1 days);
        _deliverCron();

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);

        assertEq(target.renewCount(), 0);
        assertFalse(vault.targetActive(id));
    }

    function testStaleCallbackAfterGraceDoesNotRenew() public {
        uint256 id = _addTarget(1 ether);
        uint256 oldExpiry = vault.targetExpiry(id);

        vm.warp(oldExpiry + 8 days);
        _deliverCron();

        vm.prank(address(proxy));
        vault.checkAndRenew(address(reactive), id);

        assertEq(target.renewCount(), 0);
        assertFalse(vault.targetActive(id));
    }
}
