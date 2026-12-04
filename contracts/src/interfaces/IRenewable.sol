// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @notice A renewable target that Solyn can quote and renew.
/// @dev The target key is adapter-specific. For ENS it is the labelhash. For a policy it is the policy ID.
interface IRenewable {
    /// @notice Returns the current expiry as a Unix timestamp.
    function expiryOf(bytes32 targetKey) external view returns (uint256);

    /// @notice Returns the current owner of the target.
    function ownerOf(bytes32 targetKey) external view returns (address);

    /// @notice Quotes the asset and cost for a renewal.
    /// @param targetKey Adapter-specific target identifier.
    /// @param duration Renewal duration in seconds.
    /// @param data Adapter-specific parameters.
    /// @return asset Address(0) for ETH, otherwise the ERC20 token.
    /// @return cost The exact amount the adapter needs for the renewal.
    function quote(bytes32 targetKey, uint256 duration, bytes calldata data)
        external
        view
        returns (address asset, uint256 cost);

    /// @notice Renews the target and returns the new expiry.
    /// @dev For ETH renewals the caller sends the quoted cost as msg.value.
    function renew(bytes32 targetKey, uint256 duration, bytes calldata data)
        external
        payable
        returns (uint256 newExpiry);
}
