// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { CarePolicy } from "../src/targets/CarePolicy.sol";
import { MockERC20 } from "./mocks/MockERC20.sol";

contract CarePolicyTest is Test {
    MockERC20 internal usdc;
    CarePolicy internal policy;

    bytes32 internal policyId;
    uint256 internal constant PREMIUM = 1e6;
    uint256 internal constant TERM = 120;
    uint256 internal constant GRACE = 300;

    function setUp() public {
        usdc = new MockERC20("USD Coin", "USDC");
        policy = new CarePolicy(address(usdc), PREMIUM, TERM, GRACE, "CarePlus demo coverage");

        usdc.mint(address(this), 100e6);
        usdc.approve(address(policy), type(uint256).max);

        policyId = policy.purchase();
    }

    function testPurchase() public {
        assertEq(policy.policyCount(), 1);
        assertEq(policy.expiryOf(policyId), block.timestamp + TERM);
        assertEq(policy.ownerOf(policyId), address(this));
        assertEq(usdc.balanceOf(address(policy)), PREMIUM);
    }

    function testActiveGraceAndLapsedStatus() public {
        assertEq(policy.status(policyId), 0);

        vm.warp(block.timestamp + TERM + 1);
        assertEq(policy.status(policyId), 1);

        vm.warp(block.timestamp + GRACE + 1);
        assertEq(policy.status(policyId), 2);
    }

    function testRenewBeforeExpiry() public {
        uint256 oldExpiry = policy.expiryOf(policyId);
        vm.warp(block.timestamp + 60);

        uint256 newExpiry = policy.renew(policyId, TERM, "");
        assertEq(newExpiry, oldExpiry + TERM);
        assertEq(policy.expiryOf(policyId), oldExpiry + TERM);
    }

    function testRenewDuringGraceRestartsFromNow() public {
        uint256 oldExpiry = policy.expiryOf(policyId);
        vm.warp(oldExpiry + 10);

        uint256 newExpiry = policy.renew(policyId, TERM, "");
        assertEq(newExpiry, oldExpiry + 10 + TERM);
    }

    function testRenewAfterGraceFails() public {
        vm.warp(block.timestamp + TERM + GRACE + 1);
        vm.expectRevert();
        policy.renew(policyId, TERM, "");
    }

    function testInvalidDurationFails() public {
        vm.expectRevert();
        policy.renew(policyId, TERM + 1, "");
    }

    function testQuoteForUnknownPolicyFails() public {
        vm.expectRevert();
        policy.quote(bytes32(uint256(999)), TERM, "");
    }

    function testWithdrawRevenue() public {
        policy.withdrawRevenue(address(0xB0B), PREMIUM);
        assertEq(usdc.balanceOf(address(0xB0B)), PREMIUM);
        assertEq(usdc.balanceOf(address(policy)), 0);
    }

    function testOnlyOwnerCanWithdrawRevenue() public {
        vm.prank(address(0xB0B));
        vm.expectRevert();
        policy.withdrawRevenue(address(0xB0B), PREMIUM);
    }
}
