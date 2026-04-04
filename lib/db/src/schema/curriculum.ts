import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { programsTable } from "./programs";
import { subjectsTable } from "./subjects";

export const curriculumEntriesTable = pgTable("curriculum_entries", {
  id: serial("id").primaryKey(),
  programId: integer("program_id")
    .notNull()
    .references(() => programsTable.id, { onDelete: "cascade" }),
  subjectId: integer("subject_id")
    .notNull()
    .references(() => subjectsTable.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  semester: integer("semester").notNull(),
  prerequisiteSubjectId: integer("prerequisite_subject_id").references(
    () => subjectsTable.id,
    { onDelete: "set null" },
  ),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCurriculumEntrySchema = createInsertSchema(
  curriculumEntriesTable,
).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCurriculumEntry = z.infer<typeof insertCurriculumEntrySchema>;
export type CurriculumEntry = typeof curriculumEntriesTable.$inferSelect;
