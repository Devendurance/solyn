export const liveV2 = {
  status: "live",
  note: "The production dashboard uses this V2 vault and V2 scheduler. The V1 vault is the archive.",
  contracts: {
    vault: "0x922e635e8d0e183235dedb7bb8c8c9f317d6d949",
    reactive: "0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b",
    policy: "0xd345585caac249fb7aa097804b159b6b12d3c7d3",
    reserve: "0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e",
  },
  firstRenewal: {
    reactiveTx: "0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c",
    callbackTx: "0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45",
    oldExpiry: "1796413572",
    newExpiry: "1796413872",
  },
  movedEns: "13758897",
  reactiveReserve: "5209670400000000000",
  callbackReserve: "69999999593814070",
} as const;
