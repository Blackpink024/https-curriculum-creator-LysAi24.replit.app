import {
  pgTable,
  serial,
  integer,
  varchar,
  timestamp,
} from "drizzle-orm/pg-core";
import { programsTable } from "./programs";
import { subjectsTable } from "./subjects";

export const enrollmentDataTable = pgTable("enrollment_data", {
  id: serial("id").primaryKey(),
  subjectId: integer("subject_id").references(() => subjectsTable.id, {
    onDelete: "set null",
  }),
  programId: integer("program_id").references(() => programsTable.id, {
    onDelete: "set null",
  }),
  section: varchar("section", { length: 100 }),
  studentCount: integer("student_count"),
  academicYear: varchar("academic_year", { length: 20 }),
  semester: integer("semester"),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
});

export type EnrollmentData = typeof enrollmentDataTable.$inferSelect;
