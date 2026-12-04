// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { ENSAdapter } from "../src/adapters/ENSAdapter.sol";
import { MockENSBaseRegistrar, MockENSController } from "./mocks/MockENS.sol";

contract ENSAdapterTest is Test {
    MockENSBaseRegistrar internal base;
    MockENSController internal controller;
    ENSAdapter internal adapter;

    string internal constant LABEL = "solyn-demo";
    bytes32 internal key;
    uint256 internal constant PRICE = 0.0003 ether;

    receive() external payable { }

    function setUp() public {
        base = new MockENSBaseRegistrar();
        controller = new MockENSController(address(base), PRICE);
        adapter = new ENSAdapter(address(controller), address(base));

        key = keccak256(bytes(LABEL));
        base.setName(uint256(key), address(this), block.timestamp + 28 days);
    }

    function testExpiryAndOwner() public {
        assertEq(adapter.expiryOf(key), block.timestamp + 28 days);
        assertEq(adapter.ownerOf(key), address(this));
    }

    function testUnknownOwnerReturnsZero() public {
        assertEq(adapter.ownerOf(bytes32(uint256(999))), address(0));
    }

    function testQuote() public view {
        (address asset, uint256 cost) = adapter.quote(key, 28 days, abi.encode(LABEL));
        assertEq(asset, address(0));
        assertEq(cost, PRICE);
    }

    function testInvalidLabelRejected() public {
        vm.expectRevert();
        adapter.quote(key, 28 days, abi.encode("wrong-label"));
    }

    function testRenewExtendsExpiryAndRefunds() public {
        uint256 oldExpiry = adapter.expiryOf(key);
        uint256 before = address(this).balance;

        uint256 newExpiry = adapter.renew{ value: PRICE + 1 wei }(key, 28 days, abi.encode(LABEL));

        assertEq(newExpiry, oldExpiry + 28 days);
        assertEq(adapter.expiryOf(key), oldExpiry + 28 days);
        assertEq(address(this).balance, before - PRICE);
    }

    function testInsufficientPaymentRejected() public {
        vm.expectRevert();
        adapter.renew{ value: PRICE - 1 }(key, 28 days, abi.encode(LABEL));
    }
}
