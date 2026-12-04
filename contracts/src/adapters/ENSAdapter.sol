// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { IRenewable } from "../interfaces/IRenewable.sol";

interface IENSController {
    function rentPrice(string calldata label, uint256 duration) external view returns (uint256 base, uint256 premium);

    function renew(string calldata label, uint256 duration, bytes32 referrer) external payable;
}

interface IENSBaseRegistrar {
    function nameExpires(uint256 id) external view returns (uint256);
    function ownerOf(uint256 tokenId) external view returns (address);
}

/// @title ENSAdapter
/// @notice Renews an unwrapped `.eth` second-level name through the ENS controller.
/// @dev The target key is the labelhash `keccak256(bytes(label))`.
///      The data field is `abi.encode(string label)`.
contract ENSAdapter is IRenewable {
    error InvalidLabel();
    error InvalidDuration();
    error InsufficientPayment();
    error RefundFailed();
    error ZeroAddress();

    IENSController public immutable CONTROLLER;
    IENSBaseRegistrar public immutable BASE_REGISTRAR;

    constructor(address controller_, address baseRegistrar_) {
        if (controller_ == address(0) || baseRegistrar_ == address(0)) revert ZeroAddress();
        CONTROLLER = IENSController(controller_);
        BASE_REGISTRAR = IENSBaseRegistrar(baseRegistrar_);
    }

    /// @inheritdoc IRenewable
    function expiryOf(bytes32 targetKey) external view returns (uint256) {
        return BASE_REGISTRAR.nameExpires(uint256(targetKey));
    }

    /// @inheritdoc IRenewable
    function ownerOf(bytes32 targetKey) external view returns (address) {
        try BASE_REGISTRAR.ownerOf(uint256(targetKey)) returns (address owner_) {
            return owner_;
        } catch {
            return address(0);
        }
    }

    /// @inheritdoc IRenewable
    function quote(bytes32 targetKey, uint256 duration, bytes calldata data)
        public
        view
        returns (address asset, uint256 cost)
    {
        if (duration == 0) revert InvalidDuration();
        string memory label = _decodeLabel(targetKey, data);
        (uint256 base, uint256 premium) = CONTROLLER.rentPrice(label, duration);
        return (address(0), base + premium);
    }

    /// @inheritdoc IRenewable
    function renew(bytes32 targetKey, uint256 duration, bytes calldata data)
        external
        payable
        returns (uint256 newExpiry)
    {
        if (duration == 0) revert InvalidDuration();
        string memory label = _decodeLabel(targetKey, data);

        (uint256 base, uint256 premium) = CONTROLLER.rentPrice(label, duration);
        uint256 cost = base + premium;
        if (msg.value < cost) revert InsufficientPayment();

        CONTROLLER.renew{ value: cost }(label, duration, bytes32(0));

        uint256 refund = msg.value - cost;
        if (refund > 0) {
            (bool success,) = payable(msg.sender).call{ value: refund }("");
            if (!success) revert RefundFailed();
        }

        return BASE_REGISTRAR.nameExpires(uint256(targetKey));
    }

    function _decodeLabel(bytes32 targetKey, bytes calldata data) internal pure returns (string memory label) {
        label = abi.decode(data, (string));
        if (keccak256(bytes(label)) != targetKey) revert InvalidLabel();
        if (bytes(label).length == 0) revert InvalidLabel();
    }
}
