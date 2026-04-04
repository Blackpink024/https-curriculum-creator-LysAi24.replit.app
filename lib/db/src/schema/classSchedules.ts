import {
  pgTable,
  serial,
  integer,
  varchar,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { programsTable } from "./programs";
import { subjectsTable } from "./subjects";

export const classSchedulesTable = pgTable("class_schedules", {
  id: serial("id").primaryKey(),
  subjectId: integer("subject_id").references(() => subjectsTable.id, {
    onDelete: "set null",
  }),
  programId: integer("program_id").references(() => programsTable.id, {
    onDelete: "set null",
  }),
  section: varchar("section", { length: 100 }),
  dayOfWeek: varchar("day_of_week", { length: 20 }).notNull(),
  startTime: varchar("start_time", { length: 10 }).notNull(),
  endTime: varchar("end_time", { length: 10 }).notNull(),
  room: varchar("room", { length: 100 }),
  teacherName: varchar("teacher_name", { length: 200 }),
  academicYear: varchar("academic_year", { length: 20 }),
  semester: integer("semester"),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
});

export const insertClassScheduleSchema = createInsertSchema(
  classSchedulesTable,
).omit({
  id: true,
  receivedAt: true,
});
export type InsertClassSchedule = z.infer<typeof insertClassScheduleSchema>;
export type ClassSchedule = typeof classSchedulesTable.$inferSelect;
