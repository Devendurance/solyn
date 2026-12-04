// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { IRenewable } from "../../src/interfaces/IRenewable.sol";

/// @notice Controllable renewable target for vault and integration tests.
contract MockRenewable is IRenewable {
    address public asset;
    uint256 public cost;
    uint256 public expiry;
    address public owner;
    bool public shouldRevert;
    bool public shouldNotAdvance;
    uint256 public renewCount;
    uint256 public lastPaid;
    uint256 public lastDuration;

    constructor(address asset_, uint256 cost_, uint256 expiry_, address owner_) {
        asset = asset_;
        cost = cost_;
        expiry = expiry_;
        owner = owner_;
    }

    function setAsset(address asset_) external {
        asset = asset_;
    }

    function setCost(uint256 cost_) external {
        cost = cost_;
    }

    function setExpiry(uint256 expiry_) external {
        expiry = expiry_;
    }

    function setOwner(address owner_) external {
        owner = owner_;
    }

    function setShouldRevert(bool value) external {
        shouldRevert = value;
    }

    function setShouldNotAdvance(bool value) external {
        shouldNotAdvance = value;
    }

    function expiryOf(bytes32) external view returns (uint256) {
        return expiry;
    }

    function ownerOf(bytes32) external view returns (address) {
        return owner;
    }

    function quote(bytes32, uint256, bytes calldata) external view returns (address, uint256) {
        return (asset, cost);
    }

    function renew(bytes32, uint256 duration, bytes calldata) external payable returns (uint256) {
        if (shouldRevert) revert("mock renewal failed");
        if (asset == address(0)) {
            require(msg.value == cost, "bad value");
            lastPaid = msg.value;
        } else {
            IERC20(asset).transferFrom(msg.sender, address(this), cost);
            lastPaid = cost;
        }

        if (!shouldNotAdvance) expiry += duration;
        lastDuration = duration;
        renewCount++;
        return expiry;
    }

    receive() external payable { }
}
