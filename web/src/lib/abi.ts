import { parseAbi } from "viem";

export const vaultEvents = parseAbi([
  "event TargetAdded(uint256 indexed targetId, address indexed owner, address adapter, bytes32 targetKey, address asset, uint256 expiry, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, address guardian)",
  "event TargetUpdated(uint256 indexed targetId, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost)",
  "event TargetPaused(uint256 indexed targetId)",
  "event TargetResumed(uint256 indexed targetId)",
  "event TargetCancelled(uint256 indexed targetId)",
  "event GuardianSet(uint256 indexed targetId, address guardian)",
  "event Deposited(uint256 indexed targetId, address indexed from, address asset, uint256 amount)",
  "event Withdrawn(uint256 indexed targetId, address indexed to, address asset, uint256 amount)",
  "event Renewed(uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry, uint256 cost, address asset, uint256 timestamp)",
  "event RenewalFailed(uint256 indexed targetId, string reason, uint256 cost, uint256 balance)",
  "event NotDue(uint256 indexed targetId, uint256 expiry)",
  "event TargetSynced(uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry)",
  "event Lapsed(uint256 indexed targetId, uint256 expiry, uint256 graceDeadline)",
  "event OwnershipChanged(uint256 indexed targetId, address expectedOwner, address actualOwner)",
  "event DebtCovered(uint256 amount)",
]);

export const vaultReadAbi = parseAbi([
  "function targetCount() view returns (uint256)",
  "function targets(uint256 targetId) view returns (address owner, address guardian, address adapter, bytes32 targetKey, address asset, uint256 expiry, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, uint256 balance, uint256 lastRenewedAt, uint256 lastRenewedExpiry, bool active, bool cancelled, bytes data)",
  "function targetBalance(uint256 targetId) view returns (uint256)",
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "function targetActive(uint256 targetId) view returns (bool)",
  "function targetCancelled(uint256 targetId) view returns (bool)",
  "function targetRule(uint256 targetId) view returns (uint256 window, uint256 duration, uint256 minInterval, uint256 grace, uint256 maxCost)",
]);

export const reactiveEvents = parseAbi([
  "event VaultSet(address indexed vault)",
  "event TargetRegistered(uint256 indexed targetId, uint256 expiry)",
  "event CheckRequested(uint256 indexed targetId, string reason, uint256 timestamp)",
  "event RenewalConfirmed(uint256 indexed targetId, uint256 newExpiry, uint256 cost, uint256 timestamp)",
  "event RetryScheduled(uint256 indexed targetId, uint256 nextRetryAt, uint256 failureCount, string reason)",
  "event CheckTimedOut(uint256 indexed targetId, uint256 lastCheckAt)",
  "event TargetLapsed(uint256 indexed targetId)",
  "event StateUpdated(uint256 indexed targetId, uint256 expiry)",
  "event DebtCovered(uint256 amount)",
]);

export const reactiveReadAbi = parseAbi([
  "function targetCount() view returns (uint256)",
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "function targetNextCheck(uint256 targetId) view returns (uint256)",
  "function targetPending(uint256 targetId) view returns (bool)",
  "function targetFailureCount(uint256 targetId) view returns (uint256)",
  "function targetActive(uint256 targetId) view returns (bool)",
  "function targetRule(uint256 targetId) view returns (uint256 window, uint256 duration, uint256 minInterval, uint256 grace)",
  "function vault() view returns (address)",
  "function CRON_TOPIC() view returns (uint256)",
  "function RETRY_BASE_DELAY() view returns (uint256)",
  "function MAX_RETRY_DELAY() view returns (uint256)",
  "function PENDING_TIMEOUT() view returns (uint256)",
]);

export const renewableAbi = parseAbi([
  "function expiryOf(bytes32 targetKey) view returns (uint256)",
  "function ownerOf(bytes32 targetKey) view returns (address)",
  "function quote(bytes32 targetKey, uint256 duration, bytes data) view returns (address asset, uint256 cost)",
]);

export const policyEvents = parseAbi([
  "event PolicyPurchased(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium)",
  "event PolicyRenewed(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium, address indexed payer)",
  "event RevenueWithdrawn(address indexed to, uint256 amount)",
]);

export const policyReadAbi = parseAbi([
  "function policyCount() view returns (uint256)",
  "function policies(bytes32 policyId) view returns (address owner, uint256 coverageUntil, uint256 premiumPaid, uint256 purchasedAt)",
  "function expiryOf(bytes32 policyId) view returns (uint256)",
  "function ownerOf(bytes32 policyId) view returns (address)",
  "function status(bytes32 policyId) view returns (uint8)",
  "function PREMIUM() view returns (uint256)",
  "function TERM() view returns (uint256)",
  "function GRACE_PERIOD() view returns (uint256)",
  "function coverageLabel() view returns (string)",
]);

export const ensV2RegistryAbi = parseAbi([
  "function getExpiry(uint256 tokenId) view returns (uint64)",
  "function getOwner(uint256 tokenId) view returns (address)",
  "function findTokenId(string label) view returns (uint256)",
]);

export const ensV2RegistrarAbi = parseAbi([
  "function getRenewPrice(string label, uint64 duration, address paymentToken) view returns (uint256)",
  "function renew((string label, uint64 duration, bytes32 referrer) rd, address paymentToken)",
]);

export const ensControllerEvents = parseAbi([
  "event NameRenewed(string label, bytes32 indexed labelhash, uint256 cost, uint256 expires, bytes32 referrer)",
]);

export const ensBaseRegistrarAbi = parseAbi([
  "function nameExpires(uint256 id) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function GRACE_PERIOD() view returns (uint256)",
]);

export const erc20Abi = parseAbi([
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
]);

export const payerAbi = parseAbi([
  "function debt(address account) view returns (uint256)",
  "function reserves(address account) view returns (uint256)",
]);

export const vaultWriteAbi = parseAbi([
  "function addTarget(address adapter, bytes32 targetKey, address asset, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, bytes data, address guardian) payable returns (uint256)",
  "function deposit(uint256 targetId, uint256 amount)",
  "function depositETH(uint256 targetId) payable",
  "function withdraw(uint256 targetId, uint256 amount)",
  "function pause(uint256 targetId)",
  "function resume(uint256 targetId)",
  "function cancel(uint256 targetId)",
  "function updateRule(uint256 targetId, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost)",
  "function setGuardian(uint256 targetId, address guardian)",
  "function targetCount() view returns (uint256)",
]);

export const erc20WriteAbi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
]);

export const policyWriteAbi = parseAbi([
  "function purchase() returns (bytes32)",
  "function PREMIUM() view returns (uint256)",
  "function TERM() view returns (uint256)",
  "function GRACE_PERIOD() view returns (uint256)",
  "function coverageLabel() view returns (string)",
]);

export const faucetAbi = parseAbi(["function mint(address token, address to, uint256 amount)"]);

export const ensTokenFaucetAbi = parseAbi(["function mint(address to, uint256 amount)"]);

export const depositToAbi = parseAbi(["function depositTo(address account) payable"]);

export const vaultCallbackAbi = parseAbi([
  "function checkAndRenew(address reactive_, uint256 targetId)",
]);
