// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @notice Minimal ENS base registrar mock. The token ID is the labelhash.
contract MockENSBaseRegistrar {
    mapping(uint256 => uint256) public nameExpires;
    mapping(uint256 => address) public ownerOf;

    function setName(uint256 id, address owner_, uint256 expiry_) external {
        ownerOf[id] = owner_;
        nameExpires[id] = expiry_;
    }

    function setExpiry(uint256 id, uint256 expiry_) external {
        nameExpires[id] = expiry_;
    }
}

/// @notice Minimal ENS controller mock with the current Sepolia renew signature.
contract MockENSController {
    MockENSBaseRegistrar public immutable BASE;
    uint256 public price;

    constructor(address base_, uint256 price_) {
        BASE = MockENSBaseRegistrar(base_);
        price = price_;
    }

    function setPrice(uint256 price_) external {
        price = price_;
    }

    function rentPrice(string calldata, uint256) external view returns (uint256 base, uint256 premium) {
        return (price, 0);
    }

    function renew(string calldata label, uint256 duration, bytes32) external payable {
        require(msg.value >= price, "insufficient");
        uint256 id = uint256(keccak256(bytes(label)));
        uint256 current = BASE.nameExpires(id);
        uint256 start = current > block.timestamp ? current : block.timestamp;
        BASE.setExpiry(id, start + duration);
    }
}
