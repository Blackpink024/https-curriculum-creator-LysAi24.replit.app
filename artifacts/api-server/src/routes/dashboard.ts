import { Router, type IRouter } from "express";
import { db, programsTable, subjectsTable, curriculumEntriesTable, usersTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const [programCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(programsTable);
  const [subjectCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subjectsTable);
  const [curriculumEntryCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(curriculumEntriesTable);
  const [userCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable);

  res.json({
    programCount: programCount.count,
    subjectCount: subjectCount.count,
    curriculumEntryCount: curriculumEntryCount.count,
    userCount: userCount.count,
  });
});

export default router;
