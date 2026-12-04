import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const targets = pgTable(
  "targets",
  {
    id: text("id").primaryKey(),
    chainId: integer("chain_id").notNull(),
    vaultAddress: text("vault_address").notNull(),
    targetId: text("target_id").notNull(),
    owner: text("owner").notNull(),
    guardian: text("guardian"),
    adapter: text("adapter").notNull(),
    targetKey: text("target_key").notNull(),
    kind: text("kind").notNull(),
    label: text("label").notNull(),
    asset: text("asset").notNull(),
    expiry: timestamp("expiry", { withTimezone: true, mode: "date" }).notNull(),
    renewalWindow: integer("renewal_window").notNull(),
    renewalDuration: integer("renewal_duration").notNull(),
    minRenewalInterval: integer("min_renewal_interval").notNull(),
    gracePeriod: integer("grace_period").notNull(),
    maxCost: numeric("max_cost", { precision: 78, scale: 0 }).notNull(),
    balance: numeric("balance", { precision: 78, scale: 0 }).notNull().default("0"),
    status: text("status").notNull().default("active"),
    active: boolean("active").notNull().default(true),
    cancelled: boolean("cancelled").notNull().default(false),
    lastRenewedAt: timestamp("last_renewed_at", { withTimezone: true, mode: "date" }),
    lastRenewedExpiry: timestamp("last_renewed_expiry", { withTimezone: true, mode: "date" }),
    createdTxHash: text("created_tx_hash").notNull(),
    createdBlock: bigint("created_block", { mode: "number" }).notNull(),
    updatedBlock: bigint("updated_block", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("targets_owner_idx").on(t.owner),
    index("targets_status_idx").on(t.status),
    index("targets_expiry_idx").on(t.expiry),
    uniqueIndex("targets_chain_vault_target_uq").on(t.chainId, t.vaultAddress, t.targetId),
  ],
);

export const renewals = pgTable(
  "renewals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetId: text("target_id")
      .notNull()
      .references(() => targets.id, { onDelete: "cascade" }),
    cycleExpiry: timestamp("cycle_expiry", { withTimezone: true, mode: "date" }),
    status: text("status").notNull(),
    reason: text("reason"),
    amount: numeric("amount", { precision: 78, scale: 0 }),
    originTxHash: text("origin_tx_hash"),
    reactiveTxHash: text("reactive_tx_hash"),
    reactiveBlock: bigint("reactive_block", { mode: "number" }),
    callbackTxHash: text("callback_tx_hash"),
    callbackBlock: bigint("callback_block", { mode: "number" }),
    oldExpiry: timestamp("old_expiry", { withTimezone: true, mode: "date" }),
    newExpiry: timestamp("new_expiry", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    index("renewals_target_idx").on(t.targetId, t.createdAt),
    index("renewals_status_idx").on(t.status),
    uniqueIndex("renewals_callback_tx_uq").on(t.callbackTxHash),
  ],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chainId: integer("chain_id").notNull(),
    txHash: text("tx_hash").notNull(),
    logIndex: integer("log_index").notNull(),
    blockNumber: bigint("block_number", { mode: "number" }).notNull(),
    blockTimestamp: timestamp("block_timestamp", { withTimezone: true, mode: "date" }),
    contractAddress: text("contract_address").notNull(),
    eventName: text("event_name").notNull(),
    targetId: text("target_id"),
    payload: jsonb("payload").notNull(),
    processed: boolean("processed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("events_chain_tx_log_uq").on(t.chainId, t.txHash, t.logIndex),
    index("events_target_idx").on(t.targetId),
    index("events_name_idx").on(t.eventName),
  ],
);

export const indexerState = pgTable(
  "indexer_state",
  {
    chainId: integer("chain_id").notNull(),
    contractAddress: text("contract_address").notNull(),
    lastBlock: bigint("last_block", { mode: "number" }).notNull(),
    lastBlockHash: text("last_block_hash"),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.chainId, t.contractAddress] })],
);

export const healthSnapshots = pgTable(
  "health_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetId: text("target_id")
      .notNull()
      .references(() => targets.id, { onDelete: "cascade" }),
    capturedAt: timestamp("captured_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    status: text("status").notNull(),
    balance: numeric("balance", { precision: 78, scale: 0 }).notNull(),
    expiry: timestamp("expiry", { withTimezone: true, mode: "date" }).notNull(),
    reactiveReserve: numeric("reactive_reserve", { precision: 78, scale: 0 }),
    callbackReserve: numeric("callback_reserve", { precision: 78, scale: 0 }),
    notes: text("notes"),
  },
  (t) => [index("health_target_idx").on(t.targetId, t.capturedAt)],
);

export type Target = typeof targets.$inferSelect;
export type NewTarget = typeof targets.$inferInsert;
export type Renewal = typeof renewals.$inferSelect;
export type NewRenewal = typeof renewals.$inferInsert;
export type EventRow = typeof events.$inferSelect;
export type NewEventRow = typeof events.$inferInsert;
export type IndexerState = typeof indexerState.$inferSelect;
