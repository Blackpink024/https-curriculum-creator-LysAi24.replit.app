import {
  pgTable,
  serial,
  integer,
  varchar,
  timestamp,
  text,
} from "drizzle-orm/pg-core";

export const dataExchangeRequestsTable = pgTable("data_exchange_requests", {
  id: serial("id").primaryKey(),
  systemName: varchar("system_name", { length: 50 }).notNull(),
  direction: varchar("direction", { length: 20 }).notNull(),
  requestType: varchar("request_type", { length: 50 }).notNull(),
  partnerUrl: varchar("partner_url", { length: 500 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
  message: text("message"),
  originRequestId: integer("origin_request_id"),
});

export type DataExchangeRequest = typeof dataExchangeRequestsTable.$inferSelect;
export type NewDataExchangeRequest = typeof dataExchangeRequestsTable.$inferInsert;
