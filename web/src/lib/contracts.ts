export const addresses = {
  sepolia: {
    vault: (process.env.SOLYN_VAULT_ADDRESS ?? "") as `0x${string}`,
    reactive: (process.env.SOLYN_REACTIVE_ADDRESS ?? "") as `0x${string}`,
    policy: (process.env.CARE_POLICY_ADDRESS ?? "") as `0x${string}`,
    ensAdapter: (process.env.ENS_ADAPTER_ADDRESS ?? "") as `0x${string}`,
    ensV2Adapter: (process.env.ENS_V2_ADAPTER_ADDRESS ?? "") as `0x${string}`,
    ensV2Registrar: (process.env.ENS_V2_REGISTRAR_ADDRESS ?? "0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca") as `0x${string}`,
    ensV2Registry: (process.env.ENS_V2_REGISTRY_ADDRESS ?? "0x657ea849311d3d5823348dded7c2aaafb3ede09e") as `0x${string}`,
    ensPaymentToken: (process.env.ENS_PAYMENT_TOKEN_ADDRESS ?? "0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e") as `0x${string}`,
    ethReserve: (process.env.ETH_RESERVE_ADDRESS ?? "") as `0x${string}`,
    ensController: (process.env.ENS_CONTROLLER_ADDRESS ??
      "0xfb3cE5D01e0f33f41DbB39035dB9745962F1f968") as `0x${string}`,
    ensBaseRegistrar: (process.env.ENS_BASE_REGISTRAR_ADDRESS ??
      "0x57f1887a8bf19b14fc0df6fd9b2acc9af147ea85") as `0x${string}`,
    usdc: (process.env.USDC_ADDRESS ?? "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8") as `0x${string}`,
    callbackProxy: (process.env.CALLBACK_PROXY_ADDRESS ??
      "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4") as `0x${string}`,
  },
  lasna: {
    reactive: (process.env.SOLYN_REACTIVE_ADDRESS ?? "") as `0x${string}`,
    system: "0x8888888888888888888888888888888888888888" as `0x${string}`,
  },
} as const;

export const deployBlocks = {
  sepoliaVault: process.env.SOLYN_DEPLOY_BLOCK ? Number(process.env.SOLYN_DEPLOY_BLOCK) : 0,
  lasnaReactive: process.env.SOLYN_REACTIVE_DEPLOY_BLOCK ? Number(process.env.SOLYN_REACTIVE_DEPLOY_BLOCK) : 0,
  sepoliaPolicy: process.env.CARE_POLICY_DEPLOY_BLOCK ? Number(process.env.CARE_POLICY_DEPLOY_BLOCK) : 0,
} as const;

export function isArchivedVault(vaultAddress: string | null | undefined): boolean {
  const current = addresses.sepolia.vault;
  if (!current || !vaultAddress) return false;
  return vaultAddress.toLowerCase() !== current.toLowerCase();
}

export function requireAddress(value: string, label: string): `0x${string}` {
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error(`${label} is not configured`);
  }
  return value as `0x${string}`;
}

export function configuredAddresses() {
  return {
    vault: addresses.sepolia.vault || null,
    reactive: addresses.lasna.reactive || null,
    policy: addresses.sepolia.policy || null,
    ensAdapter: addresses.sepolia.ensAdapter || null,
    ensV2Adapter: addresses.sepolia.ensV2Adapter || null,
    ensV2Registrar: addresses.sepolia.ensV2Registrar,
    ensV2Registry: addresses.sepolia.ensV2Registry,
    ensPaymentToken: addresses.sepolia.ensPaymentToken,
    ethReserve: addresses.sepolia.ethReserve || null,
    ensController: addresses.sepolia.ensController,
    ensBaseRegistrar: addresses.sepolia.ensBaseRegistrar,
    usdc: addresses.sepolia.usdc,
    callbackProxy: addresses.sepolia.callbackProxy,
    lasnaSystem: addresses.lasna.system,
  };
}
