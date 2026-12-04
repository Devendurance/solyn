// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { Test } from "forge-std/Test.sol";

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";

import { SolynVault } from "../../src/SolynVault.sol";
import { EthReserve } from "../../src/EthReserve.sol";
import { MockERC20 } from "../mocks/MockERC20.sol";
import { MockRenewable } from "../mocks/MockRenewable.sol";
import { MockCallbackProxy } from "../mocks/MockCallbackProxy.sol";

contract SolynVaultHandler is Test {
    SolynVault public immutable vault;
    EthReserve public immutable reserve;
    MockERC20 public immutable usdc;
    MockERC20 public immutable ensUsdc;
    MockRenewable public immutable ethTarget;
    MockRenewable public immutable usdcTarget;
    MockRenewable public immutable ensTarget;
    address public immutable proxy;
    address public immutable reactive;

    uint256 public constant ETH_ID = 1;
    uint256 public constant USDC_ID = 2;
    uint256 public constant ENS_ID = 3;

    mapping(uint256 => uint256) public maxExpiry;
    mapping(uint256 => uint256) public cancelledExpiry;
    bool private initialized;

    constructor(
        SolynVault vault_,
        EthReserve reserve_,
        MockERC20 usdc_,
        MockERC20 ensUsdc_,
        MockRenewable ethTarget_,
        MockRenewable usdcTarget_,
        MockRenewable ensTarget_,
        address proxy_,
        address reactive_
    ) {
        vault = vault_;
        reserve = reserve_;
        usdc = usdc_;
        ensUsdc = ensUsdc_;
        ethTarget = ethTarget_;
        usdcTarget = usdcTarget_;
        ensTarget = ensTarget_;
        proxy = proxy_;
        reactive = reactive_;
    }

    receive() external payable { }

    function addTargets() external {
        if (initialized) return;
        initialized = true;
        vm.deal(address(this), 20 ether);

        uint256 id = vault.addTarget{ value: 1 ether }(
            address(ethTarget),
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
        require(id == ETH_ID, "eth id");

        id = vault.addTarget(
            address(usdcTarget),
            bytes32(uint256(2)),
            address(usdc),
            30 days,
            30 days,
            29 days,
            7 days,
            2e6,
            "",
            address(0)
        );
        require(id == USDC_ID, "usdc id");

        id = vault.addTarget(
            address(ensTarget),
            bytes32(uint256(3)),
            address(ensUsdc),
            30 days,
            30 days,
            29 days,
            7 days,
            2e6,
            "",
            address(0)
        );
        require(id == ENS_ID, "ens id");

        usdc.mint(address(this), 100e6);
        usdc.approve(address(vault), type(uint256).max);
        ensUsdc.mint(address(this), 100e6);
        ensUsdc.approve(address(vault), type(uint256).max);

        vault.deposit(USDC_ID, 10e6);
        vault.deposit(ENS_ID, 10e6);

        _recordAll();
    }

    function depositEth(uint256 amount) external {
        amount = bound(amount, 1, 1 ether);
        vault.depositETH{ value: amount }(ETH_ID);
        _recordAll();
    }

    function depositUsdc(uint256 amount) external {
        amount = bound(amount, 1, 10e6);
        usdc.mint(address(this), amount);
        vault.deposit(USDC_ID, amount);
        _recordAll();
    }

    function withdrawEth(uint256 amount) external {
        uint256 balance = vault.targetBalance(ETH_ID);
        if (balance == 0) return;
        amount = bound(amount, 1, balance);
        vault.withdraw(ETH_ID, amount);
        _recordAll();
    }

    function withdrawUsdc(uint256 amount) external {
        uint256 balance = vault.targetBalance(USDC_ID);
        if (balance == 0) return;
        amount = bound(amount, 1, balance);
        vault.withdraw(USDC_ID, amount);
        _recordAll();
    }

    function renew(uint256 targetId) external {
        targetId = bound(targetId, 1, 3);
        vm.prank(proxy);
        vault.checkAndRenew(reactive, targetId);
        _recordAll();
    }

    function pause(uint256 targetId) external {
        targetId = bound(targetId, 1, 3);
        try vault.pause(targetId) { } catch { }
        _recordAll();
    }

    function resume(uint256 targetId) external {
        targetId = bound(targetId, 1, 3);
        try vault.resume(targetId) { } catch { }
        _recordAll();
    }

    function cancel(uint256 targetId) external {
        targetId = bound(targetId, 1, 3);
        try vault.cancel(targetId) {
            cancelledExpiry[targetId] = vault.targetExpiry(targetId);
        } catch { }
        _recordAll();
    }

    function warp(uint256 seconds_) external {
        vm.warp(block.timestamp + bound(seconds_, 1, 30 days));
        _recordAll();
    }

    function _recordAll() internal {
        for (uint256 i = 1; i <= 3; i++) {
            uint256 e = vault.targetExpiry(i);
            if (e > maxExpiry[i]) maxExpiry[i] = e;
        }
    }
}

contract SolynVaultInvariantTest is Test {
    MockERC20 internal usdc;
    MockERC20 internal ensUsdc;
    EthReserve internal reserve;
    MockRenewable internal ethTarget;
    MockRenewable internal usdcTarget;
    MockRenewable internal ensTarget;
    MockCallbackProxy internal proxy;
    SolynVault internal vault;
    SolynVaultHandler internal handler;

    address internal constant REACTIVE = address(0xBEEF);

    function setUp() public {
        usdc = new MockERC20("USD Coin", "USDC");
        ensUsdc = new MockERC20("ENS USD Coin", "USDC");
        reserve = new EthReserve();
        proxy = new MockCallbackProxy();

        ethTarget = new MockRenewable(address(0), 0.1 ether, block.timestamp + 30 days, address(this));
        usdcTarget = new MockRenewable(address(usdc), 1e6, block.timestamp + 30 days, address(this));
        ensTarget = new MockRenewable(address(ensUsdc), 2e6, block.timestamp + 30 days, address(this));

        address[] memory adapters = new address[](3);
        adapters[0] = address(ethTarget);
        adapters[1] = address(usdcTarget);
        adapters[2] = address(ensTarget);

        vault = new SolynVault(IPayable(payable(address(proxy))), REACTIVE, address(usdc), address(reserve), adapters);
        reserve.setVault(address(vault));

        handler = new SolynVaultHandler(
            vault, reserve, usdc, ensUsdc, ethTarget, usdcTarget, ensTarget, address(proxy), REACTIVE
        );

        ethTarget.setOwner(address(handler));
        usdcTarget.setOwner(address(handler));
        ensTarget.setOwner(address(handler));

        handler.addTargets();
        targetContract(address(handler));
    }

    function invariant_ethReserveMatchesTarget() public view {
        assertEq(reserve.balanceOf(1), vault.targetBalance(1));
    }

    function invariant_erc20VaultIsSolvent() public view {
        assertGe(usdc.balanceOf(address(vault)), vault.targetBalance(2));
        assertGe(ensUsdc.balanceOf(address(vault)), vault.targetBalance(3));
    }

    function invariant_expiryNeverMovesBackward() public view {
        for (uint256 i = 1; i <= 3; i++) {
            assertGe(vault.targetExpiry(i), handler.maxExpiry(i));
        }
    }

    function invariant_cancelledTargetExpiryIsFrozen() public view {
        for (uint256 i = 1; i <= 3; i++) {
            if (vault.targetCancelled(i)) {
                assertEq(vault.targetExpiry(i), handler.cancelledExpiry(i));
            }
        }
    }

    function invariant_balancesAreBoundedByVaultAssets() public view {
        assertLe(vault.targetBalance(1), address(reserve).balance);
    }
}
