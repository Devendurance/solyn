// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";

import { SolynVault } from "../../src/SolynVault.sol";
import { EthReserve } from "../../src/EthReserve.sol";
import { SolynENSv2Adapter } from "../../src/adapters/SolynENSv2Adapter.sol";
import { MockERC20 } from "../mocks/MockERC20.sol";

interface IENSv2RegistryFork {
    function findTokenId(string calldata label) external view returns (uint256);
    function getExpiry(uint256 tokenId) external view returns (uint64);
    function getOwner(uint256 tokenId) external view returns (address);
}

contract SolynENSv2ForkTest is Test {
    address internal constant OWNER = 0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90;
    address internal constant REACTIVE = address(0xBEEF);
    address internal constant CALLBACK_PROXY = 0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4;
    address internal constant REGISTRY = 0x657eA849311d3D5823348ddEd7C2AaAFb3EDE09E;
    address internal constant REGISTRAR = 0xAbe76F6C8DFcEd81AA5A2bB8034202A7136b94ca;
    address internal constant PAYMENT = 0x16f95D91DBa7dA3Aca778Ec053dF0FF6C6A8aA8e;
    address internal constant ENS_NAME_OWNER = OWNER;
    string internal constant LABEL = "solyn-v2-101";
    uint64 internal constant DURATION = 28 days;
    uint64 internal constant WINDOW = 90 days;
    uint64 internal constant MIN_INTERVAL = 27 days;
    uint64 internal constant GRACE = 28 days;
    uint256 internal constant DEPOSIT = 5_000_000;
    uint256 internal constant MAX_COST = 5_000_000;

    function testForkRenewsRealENSv2Name() public {
        string memory rpc = vm.envOr("SEPOLIA_RPC_URL", string("https://ethereum-sepolia-rpc.publicnode.com"));
        uint256 forkId = vm.createFork(rpc, 12_269_700);
        vm.selectFork(forkId);

        IENSv2RegistryFork registry = IENSv2RegistryFork(REGISTRY);
        uint256 tokenId = registry.findTokenId(LABEL);
        uint256 oldExpiry = registry.getExpiry(tokenId);
        assertGt(oldExpiry, block.timestamp);
        assertEq(registry.getOwner(tokenId), ENS_NAME_OWNER);

        EthReserve reserve = new EthReserve();
        SolynENSv2Adapter adapter = new SolynENSv2Adapter(REGISTRY, REGISTRAR, PAYMENT);

        address[] memory adapters = new address[](1);
        adapters[0] = address(adapter);

        SolynVault vault =
            new SolynVault(IPayable(payable(CALLBACK_PROXY)), REACTIVE, PAYMENT, address(reserve), adapters);
        reserve.setVault(address(vault));

        MockERC20 payment = MockERC20(PAYMENT);
        vm.startPrank(OWNER);
        payment.mint(OWNER, 10_000_000);
        payment.approve(address(vault), DEPOSIT);
        uint256 targetId = vault.addTarget(
            address(adapter),
            bytes32(tokenId),
            PAYMENT,
            WINDOW,
            DURATION,
            MIN_INTERVAL,
            GRACE,
            MAX_COST,
            abi.encode(LABEL),
            address(0)
        );
        vault.deposit(targetId, DEPOSIT);
        vm.stopPrank();

        vm.prank(CALLBACK_PROXY);
        vault.checkAndRenew(REACTIVE, targetId);

        uint256 newExpiry = registry.getExpiry(tokenId);
        assertGt(newExpiry, oldExpiry);
        assertEq(registry.getOwner(tokenId), ENS_NAME_OWNER);
        assertEq(vault.targetExpiry(targetId), newExpiry);
        assertEq(vault.targetBalance(targetId), DEPOSIT - adapterQuote(adapter, tokenId));
    }

    function adapterQuote(SolynENSv2Adapter adapter, uint256 tokenId) internal view returns (uint256) {
        (, uint256 cost) = adapter.quote(bytes32(tokenId), DURATION, abi.encode(LABEL));
        return cost;
    }
}
