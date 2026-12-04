export const stagingCanary = {
  status: "passed",
  note: "Separate V2 staging canary. The live app uses the live V2 vault. This staging target was paused after one compressed cycle.",
  contracts: {
    vault: "0xa6c493a2c33d622a401662b5682ab63f837207c5",
    reactive: "0x45c99212476cdecf89ab6843dc579e76ea31457b",
    policy: "0x8f831ccd411b01b145c545ecb7a7ee7c488b934f",
    reserve: "0xc249a1658482b660bed4944df5ba02b02576cb01",
  },
  renewal: {
    reactiveTx: "0xc295ddd94becb40d93d27b42691282b85ded420a11b3f54aed3f225dd4b5e8eb",
    callbackTx: "0x67057954d013291f2e9d202e8dc1491589923ae6ef64accdecb96b2befab10b9",
    firstCallbackTx: "0x26d8269c6cd096ac3ec5a3a5b88bd7dc3363cc6f7ee2ab01b44c939e502bb455",
    oldExpiry: "1796397708",
    newExpiry: "1796398008",
    reserve: "57955300000000000",
    debt: "0",
  },
  topUpTx: "0x68e7ce5f0ce350b73f0f58f1acc6009c8c03cca14823865651d29d69b4902336",
} as const;
