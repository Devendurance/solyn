// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { SolynENSv2Adapter } from "../src/adapters/SolynENSv2Adapter.sol";
import { MockERC20 } from "./mocks/MockERC20.sol";
import { MockENSv2Registry, MockENSv2Registrar } from "./mocks/MockENSv2.sol";

contract SolynENSv2AdapterTest is Test {
    MockERC20 internal payment;
    MockENSv2Registry internal registry;
    MockENSv2Registrar internal registrar;
    SolynENSv2Adapter internal adapter;

    string internal constant LABEL = "solyn-v2-101";
    uint256 internal constant TOKEN_ID = 33487922086239221360992538884679258633944118030516793991743308665888635355136;
    uint256 internal constant PRICE = 613_701;

    function setUp() public {
        payment = new MockERC20("USD Coin", "USDC");
        registry = new MockENSv2Registry();
        registrar = new MockENSv2Registrar(address(registry), PRICE);
        adapter = new SolynENSv2Adapter(address(registry), address(registrar), address(payment));

        registry.setName(LABEL, TOKEN_ID, address(this), uint64(block.timestamp + 28 days));
        payment.mint(address(this), 100e6);
        payment.approve(address(adapter), type(uint256).max);
    }

    function testExpiryAndOwner() public {
        assertEq(adapter.expiryOf(bytes32(TOKEN_ID)), block.timestamp + 28 days);
        assertEq(adapter.ownerOf(bytes32(TOKEN_ID)), address(this));
    }

    function testQuote() public view {
        (address asset, uint256 cost) = adapter.quote(bytes32(TOKEN_ID), 28 days, abi.encode(LABEL));
        assertEq(asset, address(payment));
        assertEq(cost, PRICE);
    }

    function testInvalidKeyRejected() public {
        vm.expectRevert();
        adapter.quote(bytes32(TOKEN_ID + 1), 28 days, abi.encode(LABEL));
    }

    function testRenewPullsPaymentAndExtendsExpiry() public {
        uint256 oldExpiry = adapter.expiryOf(bytes32(TOKEN_ID));
        uint256 newExpiry = adapter.renew(bytes32(TOKEN_ID), 28 days, abi.encode(LABEL));

        assertEq(newExpiry, oldExpiry + 28 days);
        assertEq(adapter.expiryOf(bytes32(TOKEN_ID)), oldExpiry + 28 days);
        assertEq(payment.balanceOf(address(registrar)), PRICE);
    }

    function testEthRejected() public {
        vm.expectRevert();
        adapter.renew{ value: 1 wei }(bytes32(TOKEN_ID), 28 days, abi.encode(LABEL));
    }
}
