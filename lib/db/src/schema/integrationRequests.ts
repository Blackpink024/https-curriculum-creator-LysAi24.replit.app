import {
  pgTable,
  serial,
  varchar,
  timestamp,
} from "drizzle-orm/pg-core";

export const integrationRequestsTable = pgTable("integration_requests", {
  id: serial("id").primaryKey(),
  endpoint: varchar("endpoint", { length: 100 }).notNull(),
  callerIp: varchar("caller_ip", { length: 45 }),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
});

export type IntegrationRequest = typeof integrationRequestsTable.$inferSelect;
