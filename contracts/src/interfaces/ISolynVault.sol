// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @notice Canonical events and callback entry points for the Solyn vault.
interface ISolynVault {
    event TargetAdded(
        uint256 indexed targetId,
        address indexed owner,
        address adapter,
        bytes32 targetKey,
        address asset,
        uint256 expiry,
        uint256 renewalWindow,
        uint256 renewalDuration,
        uint256 minRenewalInterval,
        uint256 gracePeriod,
        uint256 maxCost,
        address guardian
    );

    event TargetUpdated(
        uint256 indexed targetId,
        uint256 renewalWindow,
        uint256 renewalDuration,
        uint256 minRenewalInterval,
        uint256 gracePeriod,
        uint256 maxCost
    );

    event TargetPaused(uint256 indexed targetId);
    event TargetResumed(uint256 indexed targetId);
    event TargetCancelled(uint256 indexed targetId);
    event GuardianSet(uint256 indexed targetId, address guardian);

    event Deposited(uint256 indexed targetId, address indexed from, address asset, uint256 amount);
    event Withdrawn(uint256 indexed targetId, address indexed to, address asset, uint256 amount);

    event Renewed(
        uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry, uint256 cost, address asset, uint256 timestamp
    );

    event RenewalFailed(uint256 indexed targetId, string reason, uint256 cost, uint256 balance);
    event NotDue(uint256 indexed targetId, uint256 expiry);
    event TargetSynced(uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry);
    event Lapsed(uint256 indexed targetId, uint256 expiry, uint256 graceDeadline);
    event OwnershipChanged(uint256 indexed targetId, address expectedOwner, address actualOwner);
    event DebtCovered(uint256 amount);

    /// @notice Callback entry point. The first argument is replaced by the callback proxy.
    function checkAndRenew(address reactive_, uint256 targetId) external;

    /// @notice Settles callback fee debt from the vault's own ETH balance.
    function coverDebt() external;
}
