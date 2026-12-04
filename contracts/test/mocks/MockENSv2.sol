// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

import { IETHRegistrar } from "../../src/adapters/SolynENSv2Adapter.sol";

contract MockENSv2Registry {
    mapping(uint256 => uint64) public expiries;
    mapping(uint256 => address) public owners;
    mapping(string => uint256) public tokenIds;

    function setName(string calldata label, uint256 tokenId, address owner, uint64 expiry) external {
        tokenIds[label] = tokenId;
        owners[tokenId] = owner;
        expiries[tokenId] = expiry;
    }

    function setExpiry(uint256 tokenId, uint64 expiry) external {
        expiries[tokenId] = expiry;
    }

    function getExpiry(uint256 tokenId) external view returns (uint64) {
        return expiries[tokenId];
    }

    function getOwner(uint256 tokenId) external view returns (address) {
        return owners[tokenId];
    }

    function findTokenId(string calldata label) external view returns (uint256) {
        return tokenIds[label];
    }
}

contract MockENSv2Registrar {
    MockENSv2Registry public immutable REGISTRY;
    uint256 public price;

    constructor(address registry_, uint256 price_) {
        REGISTRY = MockENSv2Registry(registry_);
        price = price_;
    }

    function setPrice(uint256 price_) external {
        price = price_;
    }

    function getRenewPrice(string calldata, uint64, address) external view returns (uint256) {
        return price;
    }

    function renew(IETHRegistrar.RenewData calldata rd, address paymentToken) external {
        IERC20(paymentToken).transferFrom(msg.sender, address(this), price);
        uint256 tokenId = REGISTRY.findTokenId(rd.label);
        REGISTRY.setExpiry(tokenId, REGISTRY.getExpiry(tokenId) + rd.duration);
    }
}
