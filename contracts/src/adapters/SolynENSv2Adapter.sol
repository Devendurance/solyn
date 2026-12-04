// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

import { IRenewable } from "../interfaces/IRenewable.sol";

interface IETHRegistry {
    function getExpiry(uint256 tokenId) external view returns (uint64);
    function getOwner(uint256 tokenId) external view returns (address);
    function findTokenId(string calldata label) external view returns (uint256);
}

interface IETHRegistrar {
    struct RenewData {
        string label;
        uint64 duration;
        bytes32 referrer;
    }

    function getRenewPrice(string calldata label, uint64 duration, address paymentToken) external view returns (uint256);

    function renew(RenewData calldata rd, address paymentToken) external;
}

/// @title SolynENSv2Adapter
/// @notice Renews an ENSv2 `.eth` name through the ENSv2 ETHRegistrar.
/// @dev The target key is the ENSv2 registry token ID. The data field is `abi.encode(string label)`.
///      The payment token is the ENS test USDC configured at deployment.
contract SolynENSv2Adapter is IRenewable {
    using SafeERC20 for IERC20;

    error InvalidLabel();
    error InvalidTargetKey();
    error InvalidDuration();
    error EthNotAccepted();
    error ZeroAddress();

    IETHRegistry public immutable REGISTRY;
    IETHRegistrar public immutable REGISTRAR;
    address public immutable PAYMENT_TOKEN;

    constructor(address registry_, address registrar_, address paymentToken_) {
        if (registry_ == address(0) || registrar_ == address(0) || paymentToken_ == address(0)) {
            revert ZeroAddress();
        }
        REGISTRY = IETHRegistry(registry_);
        REGISTRAR = IETHRegistrar(registrar_);
        PAYMENT_TOKEN = paymentToken_;
    }

    /// @inheritdoc IRenewable
    function expiryOf(bytes32 targetKey) external view returns (uint256) {
        return REGISTRY.getExpiry(uint256(targetKey));
    }

    /// @inheritdoc IRenewable
    function ownerOf(bytes32 targetKey) external view returns (address) {
        return REGISTRY.getOwner(uint256(targetKey));
    }

    /// @inheritdoc IRenewable
    function quote(bytes32 targetKey, uint256 duration, bytes calldata data)
        public
        view
        returns (address asset, uint256 cost)
    {
        if (duration == 0 || duration > type(uint64).max) revert InvalidDuration();
        string memory label = _decodeLabel(targetKey, data);
        uint256 cost_ = REGISTRAR.getRenewPrice(label, uint64(duration), PAYMENT_TOKEN);
        return (PAYMENT_TOKEN, cost_);
    }

    /// @inheritdoc IRenewable
    function renew(bytes32 targetKey, uint256 duration, bytes calldata data)
        external
        payable
        returns (uint256 newExpiry)
    {
        if (msg.value != 0) revert EthNotAccepted();
        if (duration == 0 || duration > type(uint64).max) revert InvalidDuration();

        string memory label = _decodeLabel(targetKey, data);
        uint256 cost = REGISTRAR.getRenewPrice(label, uint64(duration), PAYMENT_TOKEN);

        IERC20(PAYMENT_TOKEN).safeTransferFrom(msg.sender, address(this), cost);
        IERC20(PAYMENT_TOKEN).forceApprove(address(REGISTRAR), cost);

        REGISTRAR.renew(
            IETHRegistrar.RenewData({ label: label, duration: uint64(duration), referrer: bytes32(0) }), PAYMENT_TOKEN
        );

        IERC20(PAYMENT_TOKEN).forceApprove(address(REGISTRAR), 0);

        return REGISTRY.getExpiry(uint256(targetKey));
    }

    function _decodeLabel(bytes32 targetKey, bytes calldata data) internal view returns (string memory label) {
        label = abi.decode(data, (string));
        if (bytes(label).length == 0) revert InvalidLabel();
        uint256 tokenId = REGISTRY.findTokenId(label);
        if (bytes32(tokenId) != targetKey) revert InvalidTargetKey();
    }
}
