import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// Amounts are stored in kobo (1 naira = 100 kobo) as integers to avoid float errors.
export const txKind = pgEnum("tx_kind", ["expense", "income", "transfer"]);

export const banks = pgTable(
  "banks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(), // FirstBank, OPay, Xara...
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("banks_user_name_uq").on(t.userId, t.name)],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(), // Food, Transport, Data and airtime...
  },
  (t) => [uniqueIndex("categories_user_name_uq").on(t.userId, t.name)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    kind: txKind("kind").notNull().default("expense"),
    amountKobo: integer("amount_kobo").notNull(),
    merchant: text("merchant"),
    note: text("note"),
    bankId: uuid("bank_id").references(() => banks.id, { onDelete: "set null" }),
    // null category = "needs review"
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    // true until the user confirms the category / type on the Review screen
    // Where it came from, e.g. "gmail:<message id>". Unique per user, so re-syncs never duplicate.
    sourceId: text("source_id"),
    needsReview: boolean("needs_review").notNull().default(false),
    occurredAt: timestamp("occurred_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("transactions_user_date_idx").on(t.userId, t.occurredAt),
    uniqueIndex("transactions_user_source_uq").on(t.userId, t.sourceId),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    // null category = overall monthly cap
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "cascade",
    }),
    limitKobo: integer("limit_kobo").notNull(),
  },
  (t) => [uniqueIndex("budgets_user_category_uq").on(t.userId, t.categoryId)],
);

// Secret key an iPhone Shortcut sends with each bank SMS. Only a hash is stored.
export const alertKeys = pgTable(
  "alert_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().unique(),
    keyHash: text("key_hash").notNull(),
    last4: text("last4").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("alert_keys_hash_uq").on(t.keyHash)],
);

// "If the alert text contains <keyword>, file it under <category>".
export const rules = pgTable(
  "rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    keyword: text("keyword").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("rules_user_keyword_uq").on(t.userId, t.keyword)],
);

// Read-only Gmail link used to pick up bank alert emails. The refresh token is encrypted.
export const gmailConnections = pgTable("gmail_connections", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique(),
  email: text("email").notNull(),
  refreshTokenEnc: text("refresh_token_enc").notNull(),
  // Comma-separated sender fragments, e.g. "firstbank.com.ng,opay"
  senders: text("senders").notNull(),
  lastSyncAt: timestamp("last_sync_at"),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
