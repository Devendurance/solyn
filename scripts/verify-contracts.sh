#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/../contracts"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

VAULT="0xb94f900f2a025078e759799d6b35c33d1543f044"
POLICY="0x6a947b418493688ab24d348b691fdf5196cb541a"
ADAPTER="0x042e43a3af79dfee0baf730087514b9f82ae1e96"
RESERVE="0x417332f25f55f5996cb1fe3ca9a655b42573da78"
REACTIVE="0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974"
CALLBACK_PROXY="0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4"
AAVE_USDC="0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8"
ENS_PAYMENT="0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e"
REGISTRY="0x657ea849311d3d5823348dded7c2aaafb3ede09e"
REGISTRAR="0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca"
CRON100="0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70"

cast abi-encode "constructor(address,address,address,address,address[])" \
  "$CALLBACK_PROXY" "$REACTIVE" "$AAVE_USDC" "$RESERVE" "[$ADAPTER,$POLICY]" > "$TMP/vault.args"
cast abi-encode "constructor(address,uint256,uint256,uint256,string)" \
  "$AAVE_USDC" 1000000 120 300 "CarePlus demo coverage" > "$TMP/policy.args"
cast abi-encode "constructor(address,address,address)" \
  "$REGISTRY" "$REGISTRAR" "$ENS_PAYMENT" > "$TMP/adapter.args"
cast abi-encode "constructor(uint256,uint256,uint256,uint256,uint256)" \
  11155111 "$CRON100" 30 600 120 > "$TMP/reactive.args"

LIVE_V2_POLICY="0xd345585caac249fb7aa097804b159b6b12d3c7d3"
LIVE_V2_VAULT="0x922e635e8d0e183235dedb7bb8c8c9f317d6d949"
LIVE_V2_RESERVE="0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e"
LIVE_V2_REACTIVE="0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b"

STAGING_POLICY="0x8f831ccd411b01b145c545ecb7a7ee7c488b934f"
STAGING_VAULT="0xa6c493a2c33d622a401662b5682ab63f837207c5"
STAGING_RESERVE="0xc249a1658482b660bed4944df5ba02b02576cb01"
STAGING_REACTIVE="0x45c99212476cdecf89ab6843dc579e76ea31457b"

cast abi-encode "constructor(address,uint256,uint256,uint256,string)" \
  "$AAVE_USDC" 1000000 300 600 "Solyn staging policy 001" > "$TMP/staging-policy.args"
cast abi-encode "constructor(address,address,address,address,address[])" \
  "$CALLBACK_PROXY" "$STAGING_REACTIVE" "$AAVE_USDC" "$STAGING_RESERVE" "[$STAGING_POLICY]" > "$TMP/staging-vault.args"
cast abi-encode "constructor(uint256,(uint256,uint256)[],uint256,uint256,uint256,uint256,uint256)" \
  11155111 "[($CRON100,300)]" 30 300 180 8 100000000000000000 > "$TMP/v2.args"
cast abi-encode "constructor(address,uint256,uint256,uint256,string)" \
  "$AAVE_USDC" 1000000 300 600 "Solyn live coverage 001" > "$TMP/live-v2-policy.args"
cast abi-encode "constructor(address,address,address,address,address[])" \
  "$CALLBACK_PROXY" "$LIVE_V2_REACTIVE" "$AAVE_USDC" "$LIVE_V2_RESERVE" "[$ADAPTER,$LIVE_V2_POLICY]" > "$TMP/live-v2-vault.args"

echo "Verifying EthReserve on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch "$RESERVE" src/EthReserve.sol:EthReserve

echo "Verifying SolynVault on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \
  --constructor-args "$TMP/vault.args" "$VAULT" src/SolynVault.sol:SolynVault

echo "Verifying CarePolicy on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \
  --constructor-args "$TMP/policy.args" "$POLICY" src/targets/CarePolicy.sol:CarePolicy

echo "Verifying SolynENSv2Adapter on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \
  --constructor-args "$TMP/adapter.args" "$ADAPTER" src/adapters/SolynENSv2Adapter.sol:SolynENSv2Adapter

echo "Verifying SolynReactive on Sourcify"
forge verify-contract --chain 5318007 --verifier sourcify --watch \
  --constructor-args "$TMP/reactive.args" "$REACTIVE" src/SolynReactive.sol:SolynReactive

echo "Verifying live V2 EthReserve on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch "$LIVE_V2_RESERVE" src/EthReserve.sol:EthReserve

echo "Verifying live V2 CarePolicy on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \\
  --constructor-args "$TMP/live-v2-policy.args" "$LIVE_V2_POLICY" src/targets/CarePolicy.sol:CarePolicy

echo "Verifying live V2 SolynVault on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \\
  --constructor-args "$TMP/live-v2-vault.args" "$LIVE_V2_VAULT" src/SolynVault.sol:SolynVault

echo "Verifying live V2 SolynReactiveV2 on Sourcify"
forge verify-contract --chain 5318007 --verifier sourcify --watch \\
  --constructor-args "$TMP/v2.args" "$LIVE_V2_REACTIVE" src/SolynReactiveV2.sol:SolynReactiveV2

echo "Verifying staging EthReserve on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch "$STAGING_RESERVE" src/EthReserve.sol:EthReserve

echo "Verifying staging CarePolicy on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \
  --constructor-args "$TMP/staging-policy.args" "$STAGING_POLICY" src/targets/CarePolicy.sol:CarePolicy

echo "Verifying staging SolynVault on Sourcify"
forge verify-contract --chain 11155111 --verifier sourcify --watch \
  --constructor-args "$TMP/staging-vault.args" "$STAGING_VAULT" src/SolynVault.sol:SolynVault

echo "Verifying staging SolynReactiveV2 on Sourcify"
forge verify-contract --chain 5318007 --verifier sourcify --watch \
  --constructor-args "$TMP/v2.args" "$STAGING_REACTIVE" src/SolynReactiveV2.sol:SolynReactiveV2
