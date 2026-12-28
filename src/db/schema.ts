import {
  pgTable, pgEnum, uuid, text, varchar, boolean, integer, numeric,
  timestamp, jsonb, uniqueIndex, index, serial,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------
export const userRoleEnum = pgEnum("user_role", [
  "customer", "super_admin", "admin", "support", "finance", "verifier", "auditor",
]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);
export const cardFormatEnum = pgEnum("card_format", ["physical", "ecode"]);
export const sellStatusEnum = pgEnum("sell_order_status", [
  "draft", "submitted", "under_review", "awaiting_info",
  "verification", "approved", "rejected", "completed", "cancelled",
]);
export const buyStatusEnum = pgEnum("buy_order_status", [
  "pending", "paid", "processing", "fulfilled", "failed", "cancelled", "refunded",
]);
export const txStatusEnum = pgEnum("tx_status", [
  "pending", "processing", "successful", "failed", "cancelled", "reversed",
]);
export const withdrawalStatusEnum = pgEnum("withdrawal_status", [
  "pending", "under_review", "approved", "processing", "successful", "failed", "reversed", "rejected",
]);
export const inventoryStatusEnum = pgEnum("inventory_status", [
  "available", "reserved", "sold", "disabled", "expired",
]);
export const ticketStatusEnum = pgEnum("ticket_status", [
  "open", "assigned", "in_progress", "waiting_user", "resolved", "closed",
]);
export const ledgerAccountTypeEnum = pgEnum("ledger_account_type", [
  "asset", "liability", "equity", "revenue", "expense",
]);
export const contentStatusEnum = pgEnum("content_status", ["draft", "published"]);

// ---------- Users & Auth ----------
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  email: varchar("email", { length: 190 }).unique(),
  phone: varchar("phone", { length: 32 }).unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("customer"),
  status: userStatusEnum("status").notNull().default("active"),
  countryId: integer("country_id"),
  preferredCurrency: varchar("preferred_currency", { length: 3 }).notNull().default("NGN"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  referredById: uuid("referred_by_id"),
  failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("users_role_idx").on(t.role), index("users_referred_idx").on(t.referredById)]);

export const userSessions = pgTable("user_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  userAgent: text("user_agent"),
  ip: varchar("ip", { length: 64 }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const userVerifications = pgTable("user_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  target: varchar("target", { length: 190 }).notNull(), // email or phone
  purpose: varchar("purpose", { length: 40 }).notNull(), // verify_email | verify_phone | password_reset
  codeHash: varchar("code_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("verif_target_idx").on(t.target, t.purpose)]);

export const userSecurityEvents = pgTable("user_security_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 48 }).notNull(),
  ip: varchar("ip", { length: 64 }),
  userAgent: text("user_agent"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sec_events_user_idx").on(t.userId, t.createdAt)]);

export const notificationPreferences = pgTable("user_notification_preferences", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  tradeEmails: boolean("trade_emails").notNull().default(true),
  depositEmails: boolean("deposit_emails").notNull().default(true),
  withdrawalEmails: boolean("withdrawal_emails").notNull().default(true),
  referralEmails: boolean("referral_emails").notNull().default(true),
  securityEmails: boolean("security_emails").notNull().default(true),
  marketingEmails: boolean("marketing_emails").notNull().default(false),
  inApp: boolean("in_app").notNull().default(true),
  sms: boolean("sms").notNull().default(false),
});

// ---------- Countries & Currencies ----------
export const countries = pgTable("countries", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  iso2: varchar("iso2", { length: 2 }).notNull().unique(),
  iso3: varchar("iso3", { length: 3 }).notNull().unique(),
  callingCode: varchar("calling_code", { length: 8 }).notNull(),
  defaultCurrency: varchar("default_currency", { length: 3 }).notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(100),
});

export const currencies = pgTable("currencies", {
  code: varchar("code", { length: 3 }).primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  symbol: varchar("symbol", { length: 8 }).notNull(),
  decimals: integer("decimals").notNull().default(2),
  active: boolean("active").notNull().default(true),
});

export const exchangeRates = pgTable("exchange_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  baseCurrency: varchar("base_currency", { length: 3 }).notNull(),
  targetCurrency: varchar("target_currency", { length: 3 }).notNull(),
  rate: numeric("rate", { precision: 24, scale: 8 }).notNull(),
  source: varchar("source", { length: 40 }).notNull().default("seed"),
  retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("fx_pair_idx").on(t.baseCurrency, t.targetCurrency)]);

// ---------- Gift Card Catalog ----------
export const giftCardCategories = pgTable("gift_card_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 140 }).notNull().unique(),
  description: text("description"),
  color: varchar("color", { length: 9 }).notNull().default("#191916"),
  displayOrder: integer("display_order").notNull().default(100),
  active: boolean("active").notNull().default(true),
});

export const giftCardBrands = pgTable("gift_card_brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  categoryId: uuid("category_id").notNull().references(() => giftCardCategories.id),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 140 }).notNull().unique(),
  description: text("description"),
  imageUrl: varchar("image_url", { length: 500 }),
  color: varchar("color", { length: 9 }).notNull().default("#191916"),
  textColor: varchar("text_color", { length: 9 }).notNull().default("#FFFFFF"),
  terms: text("terms"),
  active: boolean("active").notNull().default(true),
  buyEnabled: boolean("buy_enabled").notNull().default(true),
  sellEnabled: boolean("sell_enabled").notNull().default(true),
  displayOrder: integer("display_order").notNull().default(100),
}, (t) => [index("brands_category_idx").on(t.categoryId)]);

export const giftCardBrandCountries = pgTable("gift_card_brand_countries", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => giftCardBrands.id, { onDelete: "cascade" }),
  countryId: integer("country_id").notNull().references(() => countries.id),
  denominations: jsonb("denominations").notNull().default([]), // number[] of allowed face values
  active: boolean("active").notNull().default(true),
}, (t) => [uniqueIndex("brand_country_idx").on(t.brandId, t.countryId)]);

export const giftCardRates = pgTable("gift_card_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => giftCardBrands.id, { onDelete: "cascade" }),
  countryId: integer("country_id").notNull().references(() => countries.id),
  format: cardFormatEnum("format").notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  minAmount: numeric("min_amount", { precision: 20, scale: 2 }).notNull().default("0"),
  maxAmount: numeric("max_amount", { precision: 20, scale: 2 }).notNull().default("1000000"),
  sellRate: numeric("sell_rate", { precision: 10, scale: 6 }).notNull(), // fraction of face value we pay
  buyRate: numeric("buy_rate", { precision: 10, scale: 6 }).notNull(), // multiplier of face value user pays
  flatFee: numeric("flat_fee", { precision: 20, scale: 2 }).notNull().default("0"),
  active: boolean("active").notNull().default(true),
  effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("rates_lookup_idx").on(t.brandId, t.countryId, t.format, t.active)]);

export const giftCardRateHistories = pgTable("gift_card_rate_histories", {
  id: uuid("id").primaryKey().defaultRandom(),
  rateId: uuid("rate_id").references(() => giftCardRates.id, { onDelete: "set null" }),
  brandId: uuid("brand_id").notNull(),
  countryId: integer("country_id").notNull(),
  format: cardFormatEnum("format").notNull(),
  prevSellRate: numeric("prev_sell_rate", { precision: 10, scale: 6 }),
  newSellRate: numeric("new_sell_rate", { precision: 10, scale: 6 }).notNull(),
  prevBuyRate: numeric("prev_buy_rate", { precision: 10, scale: 6 }),
  newBuyRate: numeric("new_buy_rate", { precision: 10, scale: 6 }).notNull(),
  changedBy: uuid("changed_by"),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("rate_hist_brand_idx").on(t.brandId, t.createdAt)]);

export const giftCardInventory = pgTable("gift_card_inventory", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => giftCardBrands.id),
  countryId: integer("country_id").notNull().references(() => countries.id),
  denomination: numeric("denomination", { precision: 20, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  codeEncrypted: text("code_encrypted").notNull(),
  pinEncrypted: text("pin_encrypted"),
  status: inventoryStatusEnum("status").notNull().default("available"),
  source: varchar("source", { length: 60 }).notNull().default("manual"),
  orderId: uuid("order_id"),
  soldAt: timestamp("sold_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("inventory_avail_idx").on(t.brandId, t.countryId, t.denomination, t.status)]);

// ---------- Trading ----------
export const sellOrders = pgTable("sell_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 24 }).notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  brandId: uuid("brand_id").notNull().references(() => giftCardBrands.id),
  countryId: integer("country_id").notNull().references(() => countries.id),
  format: cardFormatEnum("format").notNull(),
  amount: numeric("amount", { precision: 20, scale: 2 }).notNull(), // face value
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  rateApplied: numeric("rate_applied", { precision: 10, scale: 6 }).notNull(),
  feeAmount: numeric("fee_amount", { precision: 20, scale: 2 }).notNull().default("0"),
  payoutAmount: numeric("payout_amount", { precision: 20, scale: 2 }).notNull(), // in payout currency
  payoutCurrency: varchar("payout_currency", { length: 3 }).notNull(),
  fxRate: numeric("fx_rate", { precision: 24, scale: 8 }).notNull().default("1"),
  status: sellStatusEnum("status").notNull().default("submitted"),
  cardCodeEncrypted: text("card_code_encrypted"),
  serialNumber: varchar("serial_number", { length: 120 }),
  notes: text("notes"),
  adminNotes: text("admin_notes"),
  rejectionReason: text("rejection_reason"),
  reviewedBy: uuid("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  walletEntryId: uuid("wallet_entry_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sell_user_idx").on(t.userId, t.createdAt), index("sell_status_idx").on(t.status)]);

export const sellOrderImages = pgTable("sell_order_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => sellOrders.id, { onDelete: "cascade" }),
  filePath: text("file_path").notNull(),
  originalName: varchar("original_name", { length: 255 }).notNull(),
  mime: varchar("mime", { length: 80 }).notNull(),
  size: integer("size").notNull(),
  kind: varchar("kind", { length: 20 }).notNull().default("card"), // card | receipt
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sell_images_order_idx").on(t.orderId)]);

export const sellOrderStatusHistories = pgTable("sell_order_status_histories", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => sellOrders.id, { onDelete: "cascade" }),
  fromStatus: varchar("from_status", { length: 24 }),
  toStatus: varchar("to_status", { length: 24 }).notNull(),
  actorId: uuid("actor_id"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sell_hist_order_idx").on(t.orderId, t.createdAt)]);

export const buyOrders = pgTable("buy_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 24 }).notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  brandId: uuid("brand_id").notNull().references(() => giftCardBrands.id),
  countryId: integer("country_id").notNull().references(() => countries.id),
  denomination: numeric("denomination", { precision: 20, scale: 2 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitPrice: numeric("unit_price", { precision: 20, scale: 2 }).notNull(),
  feeAmount: numeric("fee_amount", { precision: 20, scale: 2 }).notNull().default("0"),
  totalAmount: numeric("total_amount", { precision: 20, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  status: buyStatusEnum("status").notNull().default("pending"),
  paymentMethod: varchar("payment_method", { length: 24 }).notNull().default("wallet"),
  deliveryType: varchar("delivery_type", { length: 16 }).notNull().default("instant"),
  walletEntryId: uuid("wallet_entry_id"),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("buy_user_idx").on(t.userId, t.createdAt), index("buy_status_idx").on(t.status)]);

export const buyOrderItems = pgTable("buy_order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => buyOrders.id, { onDelete: "cascade" }),
  inventoryId: uuid("inventory_id").references(() => giftCardInventory.id),
  denomination: numeric("denomination", { precision: 20, scale: 2 }).notNull(),
  price: numeric("price", { precision: 20, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("buy_items_order_idx").on(t.orderId)]);

export const giftCardDeliveries = pgTable("gift_card_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => buyOrders.id, { onDelete: "cascade" }),
  inventoryId: uuid("inventory_id").notNull().references(() => giftCardInventory.id),
  revealedBy: uuid("revealed_by").notNull(),
  revealedAt: timestamp("revealed_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("deliveries_order_idx").on(t.orderId)]);

// ---------- Financial ----------
export const wallets = pgTable("wallets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  balance: numeric("balance", { precision: 24, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("wallet_user_ccy_idx").on(t.userId, t.currencyCode)]);

export const ledgerAccounts = pgTable("ledger_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 120 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  type: ledgerAccountTypeEnum("type").notNull(),
  currencyCode: varchar("currency_code", { length: 3 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const journalEntries = pgTable("journal_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 40 }).notNull().unique(),
  idempotencyKey: varchar("idempotency_key", { length: 80 }).notNull().unique(),
  type: varchar("type", { length: 40 }).notNull(), // deposit | sale_credit | purchase | withdrawal_hold | ...
  memo: text("memo"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("journal_type_idx").on(t.type, t.createdAt)]);

export const journalEntryLines = pgTable("journal_entry_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  entryId: uuid("entry_id").notNull().references(() => journalEntries.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull().references(() => ledgerAccounts.id),
  debit: numeric("debit", { precision: 24, scale: 2 }).notNull().default("0"),
  credit: numeric("credit", { precision: 24, scale: 2 }).notNull().default("0"),
}, (t) => [index("lines_entry_idx").on(t.entryId), index("lines_account_idx").on(t.accountId)]);

export const deposits = pgTable("deposits", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 24 }).notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  amount: numeric("amount", { precision: 24, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  paymentAmount: numeric("payment_amount", { precision: 24, scale: 8 }),
  paymentCurrency: varchar("payment_currency", { length: 3 }),
  fxRate: numeric("fx_rate", { precision: 24, scale: 12 }),
  provider: varchar("provider", { length: 24 }).notNull(), // manual | paystack | nowpayments | flutterwave | monnify
  providerRef: varchar("provider_ref", { length: 120 }),
  proofPath: text("proof_path"),
  status: txStatusEnum("status").notNull().default("pending"),
  journalEntryId: uuid("journal_entry_id"),
  reviewedBy: uuid("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("deposits_user_idx").on(t.userId, t.createdAt), index("deposits_status_idx").on(t.status)]);

export const withdrawalBeneficiaries = pgTable("withdrawal_beneficiaries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  countryId: integer("country_id").notNull().references(() => countries.id),
  bankName: varchar("bank_name", { length: 120 }).notNull(),
  accountNumber: varchar("account_number", { length: 40 }).notNull(),
  accountName: varchar("account_name", { length: 160 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("beneficiary_unique_idx").on(t.userId, t.bankName, t.accountNumber)]);

export const withdrawals = pgTable("withdrawals", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 24 }).notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  beneficiaryId: uuid("beneficiary_id").references(() => withdrawalBeneficiaries.id),
  amount: numeric("amount", { precision: 24, scale: 2 }).notNull(),
  feeAmount: numeric("fee_amount", { precision: 24, scale: 2 }).notNull().default("0"),
  netAmount: numeric("net_amount", { precision: 24, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  status: withdrawalStatusEnum("status").notNull().default("pending"),
  providerRef: varchar("provider_ref", { length: 120 }),
  holdEntryId: uuid("hold_entry_id"),
  settleEntryId: uuid("settle_entry_id"),
  failureReason: text("failure_reason"),
  reviewedBy: uuid("reviewed_by"),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("wd_user_idx").on(t.userId, t.createdAt), index("wd_status_idx").on(t.status)]);

export const paymentWebhookEvents = pgTable("payment_webhook_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider: varchar("provider", { length: 24 }).notNull(),
  eventId: varchar("event_id", { length: 120 }),
  eventType: varchar("event_type", { length: 80 }).notNull(),
  payload: jsonb("payload").notNull(),
  signatureOk: boolean("signature_ok").notNull().default(false),
  processed: boolean("processed").notNull().default(false),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Referrals ----------
export const referralCodes = pgTable("referral_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 16 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referrals = pgTable("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  referrerId: uuid("referrer_id").notNull().references(() => users.id),
  referredId: uuid("referred_id").notNull().unique().references(() => users.id),
  code: varchar("code", { length: 16 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("registered"), // registered | rewarded
  rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("referrals_referrer_idx").on(t.referrerId)]);

export const referralRewards = pgTable("referral_rewards", {
  id: uuid("id").primaryKey().defaultRandom(),
  referralId: uuid("referral_id").notNull().references(() => referrals.id),
  referrerId: uuid("referrer_id").notNull().references(() => users.id),
  sourceReference: varchar("source_reference", { length: 40 }).notNull().unique(),
  amount: numeric("amount", { precision: 24, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("credited"), // credited | reversed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Notifications & Email ----------
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 48 }).notNull(),
  title: varchar("title", { length: 190 }).notNull(),
  body: text("body").notNull(),
  metadata: jsonb("metadata"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("notif_user_idx").on(t.userId, t.createdAt)]);

export const emailTemplates = pgTable("email_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  subject: varchar("subject", { length: 190 }).notNull(),
  htmlBody: text("html_body").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailDeliveryLogs = pgTable("email_delivery_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  toEmail: varchar("to_email", { length: 190 }).notNull(),
  subject: varchar("subject", { length: 190 }).notNull(),
  templateSlug: varchar("template_slug", { length: 60 }),
  status: varchar("status", { length: 20 }).notNull(), // sent | failed | skipped
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Support ----------
export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: varchar("reference", { length: 24 }).notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  category: varchar("category", { length: 40 }).notNull(),
  subject: varchar("subject", { length: 190 }).notNull(),
  status: ticketStatusEnum("status").notNull().default("open"),
  priority: varchar("priority", { length: 16 }).notNull().default("normal"),
  assignedTo: uuid("assigned_to"),
  relatedReference: varchar("related_reference", { length: 40 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("tickets_user_idx").on(t.userId), index("tickets_status_idx").on(t.status)]);

export const supportTicketMessages = pgTable("support_ticket_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id").notNull().references(() => supportTickets.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull(),
  isStaff: boolean("is_staff").notNull().default(false),
  isInternal: boolean("is_internal").notNull().default(false),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("ticket_msgs_idx").on(t.ticketId, t.createdAt)]);

// ---------- CMS ----------
export const websitePages = pgTable("website_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  title: varchar("title", { length: 190 }).notNull(),
  body: text("body").notNull(),
  status: contentStatusEnum("status").notNull().default("published"),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const faqs = pgTable("faqs", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: varchar("category", { length: 60 }).notNull().default("General"),
  question: varchar("question", { length: 255 }).notNull(),
  answer: text("answer").notNull(),
  displayOrder: integer("display_order").notNull().default(100),
  active: boolean("active").notNull().default(true),
});

export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull(),
  countryIso2: varchar("country_iso2", { length: 2 }).notNull().default("NG"),
  rating: integer("rating").notNull().default(5),
  body: text("body").notNull(),
  featured: boolean("featured").notNull().default(false),
  approved: boolean("approved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const blogPosts = pgTable("blog_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  title: varchar("title", { length: 190 }).notNull(),
  excerpt: text("excerpt"),
  body: text("body").notNull(),
  coverImageUrl: varchar("cover_image_url", { length: 500 }).notNull(),
  published: boolean("published").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const siteSettings = pgTable("site_settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: text("value").notNull(),
  group: varchar("group", { length: 40 }).notNull().default("general"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Administration ----------
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id"),
  action: varchar("action", { length: 80 }).notNull(),
  entity: varchar("entity", { length: 60 }).notNull(),
  entityId: varchar("entity_id", { length: 80 }),
  metadata: jsonb("metadata"),
  ip: varchar("ip", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_actor_idx").on(t.actorId, t.createdAt), index("audit_entity_idx").on(t.entity, t.entityId)]);
