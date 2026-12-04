// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";

import { SolynVault } from "../src/SolynVault.sol";
import { EthReserve } from "../src/EthReserve.sol";
import { MockERC20 } from "./mocks/MockERC20.sol";
import { MockRenewable } from "./mocks/MockRenewable.sol";
import { MockCallbackProxy } from "./mocks/MockCallbackProxy.sol";

contract SolynVaultTest is Test {
    MockERC20 internal usdc;
    MockERC20 internal ensUsdc;
    EthReserve internal reserve;
    MockRenewable internal ethTarget;
    MockRenewable internal usdcTarget;
    MockRenewable internal ensTarget;
    MockCallbackProxy internal proxy;
    SolynVault internal vault;

    address internal constant REACTIVE = address(0xBEEF);
    address internal constant GUARDIAN = address(0xB0B);
    address internal constant STRANGER = address(0xDEAD);

    bytes32 internal constant KEY_1 = bytes32(uint256(1));
    bytes32 internal constant KEY_2 = bytes32(uint256(2));

    uint256 internal constant ETH_COST = 0.1 ether;
    uint256 internal constant USDC_COST = 1e6;
    uint256 internal constant DAY = 1 days;

    function setUp() public {
        usdc = new MockERC20("USD Coin", "USDC");
        ensUsdc = new MockERC20("ENS USD Coin", "USDC");
        reserve = new EthReserve();
        proxy = new MockCallbackProxy();

        ethTarget = new MockRenewable(address(0), ETH_COST, block.timestamp + 30 days, address(this));
        usdcTarget = new MockRenewable(address(usdc), USDC_COST, block.timestamp + 30 days, address(this));
        ensTarget = new MockRenewable(address(ensUsdc), 2e6, block.timestamp + 30 days, address(this));

        address[] memory adapters = new address[](3);
        adapters[0] = address(ethTarget);
        adapters[1] = address(usdcTarget);
        adapters[2] = address(ensTarget);

        vault = new SolynVault(IPayable(payable(address(proxy))), REACTIVE, address(usdc), address(reserve), adapters);
        reserve.setVault(address(vault));

        vm.deal(address(this), 100 ether);
        usdc.mint(address(this), 100e6);
        usdc.approve(address(vault), type(uint256).max);
        ensUsdc.mint(address(this), 100e6);
        ensUsdc.approve(address(vault), type(uint256).max);
    }

    function _addEthTarget(uint256 value) internal returns (uint256 id) {
        id = vault.addTarget{ value: value }(
            address(ethTarget), KEY_1, address(0), 30 days, 30 days, 29 days, 7 days, 0.2 ether, "", GUARDIAN
        );
    }

    function _addUsdcTarget(uint256 maxCost) internal returns (uint256 id) {
        id = vault.addTarget(
            address(usdcTarget), KEY_2, address(usdc), 30 days, 30 days, 29 days, 7 days, maxCost, "", GUARDIAN
        );
    }

    receive() external payable { }

    function testAddAndRenewEth() public {
        uint256 id = _addEthTarget(1 ether);
        uint256 oldExpiry = vault.targetExpiry(id);

        assertEq(vault.targetBalance(id), 1 ether);
        assertEq(reserve.balanceOf(id), 1 ether);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ethTarget.renewCount(), 1);
        assertEq(ethTarget.lastPaid(), ETH_COST);
        assertGt(vault.targetExpiry(id), oldExpiry);
        assertEq(vault.targetBalance(id), 1 ether - ETH_COST);
        assertEq(reserve.balanceOf(id), 1 ether - ETH_COST);
    }

    function testAddAndRenewSecondErc20() public {
        uint256 id = vault.addTarget(
            address(ensTarget), KEY_2, address(ensUsdc), 30 days, 30 days, 29 days, 7 days, 2e6, "", GUARDIAN
        );
        vault.deposit(id, 10e6);
        uint256 oldExpiry = vault.targetExpiry(id);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ensTarget.renewCount(), 1);
        assertEq(ensTarget.lastPaid(), 2e6);
        assertGt(vault.targetExpiry(id), oldExpiry);
        assertEq(vault.targetBalance(id), 8e6);
        assertEq(ensUsdc.balanceOf(address(ensTarget)), 2e6);
        assertEq(usdc.balanceOf(address(ensTarget)), 0);
    }

    function testAddAndRenewUsdc() public {
        uint256 id = _addUsdcTarget(2e6);
        vault.deposit(id, 10e6);

        uint256 oldExpiry = vault.targetExpiry(id);
        assertEq(vault.targetBalance(id), 10e6);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(usdcTarget.renewCount(), 1);
        assertEq(usdcTarget.lastPaid(), USDC_COST);
        assertGt(vault.targetExpiry(id), oldExpiry);
        assertEq(vault.targetBalance(id), 9e6);
        assertEq(usdc.balanceOf(address(usdcTarget)), USDC_COST);
    }

    function testDirectCallRejected() public {
        uint256 id = _addEthTarget(1 ether);

        vm.expectRevert();
        vault.checkAndRenew(REACTIVE, id);
    }

    function testWrongReactiveRejected() public {
        uint256 id = _addEthTarget(1 ether);

        vm.prank(address(proxy));
        vm.expectRevert();
        vault.checkAndRenew(STRANGER, id);
    }

    function testDuplicateDoesNotPayTwice() public {
        uint256 id = _addEthTarget(1 ether);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);
        assertEq(ethTarget.renewCount(), 1);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);
        assertEq(ethTarget.renewCount(), 1);
    }

    function testInsufficientBalanceFails() public {
        uint256 id = _addUsdcTarget(2e6);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(usdcTarget.renewCount(), 0);
        assertEq(vault.targetBalance(id), 0);
        assertTrue(vault.targetActive(id));
    }

    function testCostAboveCapFails() public {
        uint256 id = _addUsdcTarget(2e6);
        vault.deposit(id, 10e6);
        usdcTarget.setCost(3e6);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(usdcTarget.renewCount(), 0);
        assertEq(vault.targetBalance(id), 10e6);
    }

    function testPausedRejectedByGuardian() public {
        uint256 id = _addEthTarget(1 ether);

        vm.prank(GUARDIAN);
        vault.pause(id);
        assertFalse(vault.targetActive(id));

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);
        assertEq(ethTarget.renewCount(), 0);
    }

    function testResumeAllowsRenewal() public {
        uint256 id = _addEthTarget(1 ether);

        vm.prank(GUARDIAN);
        vault.pause(id);
        vault.resume(id);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);
        assertEq(ethTarget.renewCount(), 1);
    }

    function testCancelledRejected() public {
        uint256 id = _addEthTarget(1 ether);
        vault.cancel(id);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ethTarget.renewCount(), 0);
        assertTrue(vault.targetCancelled(id));
    }

    function testOwnershipChangedStopsTarget() public {
        uint256 id = _addEthTarget(1 ether);
        ethTarget.setOwner(STRANGER);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ethTarget.renewCount(), 0);
        assertFalse(vault.targetActive(id));
    }

    function testNotDue() public {
        ethTarget.setExpiry(block.timestamp + 100 days);
        uint256 id = _addEthTarget(1 ether);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ethTarget.renewCount(), 0);
    }

    function testLapsedAfterGrace() public {
        ethTarget.setExpiry(block.timestamp + 1 days);
        uint256 id = _addEthTarget(1 ether);

        vm.warp(block.timestamp + 10 days);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ethTarget.renewCount(), 0);
        assertFalse(vault.targetActive(id));
    }

    function testWithdrawReturnsFunds() public {
        uint256 id = _addEthTarget(1 ether);
        uint256 before = address(this).balance;

        vault.withdraw(id, 0.4 ether);

        assertEq(vault.targetBalance(id), 0.6 ether);
        assertEq(reserve.balanceOf(id), 0.6 ether);
        assertEq(address(this).balance, before + 0.4 ether);
    }

    function testGuardianCanDepositButNotWithdraw() public {
        uint256 id = _addEthTarget(1 ether);
        vm.deal(GUARDIAN, 2 ether);

        vm.prank(GUARDIAN);
        vault.depositETH{ value: 1 ether }(id);
        assertEq(vault.targetBalance(id), 2 ether);

        vm.prank(GUARDIAN);
        vm.expectRevert();
        vault.withdraw(id, 1 ether);
    }

    function testUpdateRule() public {
        uint256 id = _addEthTarget(1 ether);

        vault.updateRule(id, 10 days, 20 days, 19 days, 5 days, 0.15 ether);

        (uint256 window, uint256 duration, uint256 minInterval, uint256 grace, uint256 maxCost) = vault.targetRule(id);
        assertEq(window, 10 days);
        assertEq(duration, 20 days);
        assertEq(minInterval, 19 days);
        assertEq(grace, 5 days);
        assertEq(maxCost, 0.15 ether);
    }

    function testCoverDebtUsesVaultBalanceOnly() public {
        uint256 id = _addEthTarget(1 ether);
        vm.deal(address(vault), 0.05 ether);
        proxy.setDebt(address(vault), 0.02 ether);

        uint256 before = address(proxy).balance;
        vault.coverDebt();

        assertEq(address(proxy).balance, before + 0.02 ether);
        assertEq(reserve.balanceOf(id), 1 ether);
    }

    function testInvalidRuleRejected() public {
        vm.expectRevert();
        vault.addTarget(address(ethTarget), KEY_1, address(0), 0, 30 days, 0, 7 days, 0.2 ether, "", GUARDIAN);
    }

    function testAdapterNotAllowedRejected() public {
        MockRenewable other = new MockRenewable(address(0), ETH_COST, block.timestamp + 30 days, address(this));
        vm.expectRevert();
        vault.addTarget{ value: 1 ether }(
            address(other), KEY_1, address(0), 30 days, 30 days, 29 days, 7 days, 0.2 ether, "", GUARDIAN
        );
    }

    function testOwnerMismatchRejected() public {
        ethTarget.setOwner(STRANGER);
        vm.expectRevert();
        vault.addTarget{ value: 1 ether }(
            address(ethTarget), KEY_1, address(0), 30 days, 30 days, 29 days, 7 days, 0.2 ether, "", GUARDIAN
        );
    }

    function testRenewalThatDoesNotAdvanceReverts() public {
        uint256 id = _addEthTarget(1 ether);
        uint256 oldExpiry = vault.targetExpiry(id);
        ethTarget.setShouldNotAdvance(true);

        vm.prank(address(proxy));
        vm.expectRevert(SolynVault.RenewalDidNotAdvance.selector);
        vault.checkAndRenew(REACTIVE, id);

        assertEq(ethTarget.renewCount(), 0);
        assertEq(vault.targetExpiry(id), oldExpiry);
        assertEq(vault.targetBalance(id), 1 ether);
    }

    function testMinimumRenewalIntervalStopsSecondRenewal() public {
        uint256 id = vault.addTarget{ value: 1 ether }(
            address(ethTarget),
            bytes32(uint256(9)),
            address(0),
            60 days,
            30 days,
            29 days,
            7 days,
            0.2 ether,
            "",
            GUARDIAN
        );

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);
        assertEq(ethTarget.renewCount(), 1);

        vm.prank(address(proxy));
        vault.checkAndRenew(REACTIVE, id);
        assertEq(ethTarget.renewCount(), 1);
    }
}
