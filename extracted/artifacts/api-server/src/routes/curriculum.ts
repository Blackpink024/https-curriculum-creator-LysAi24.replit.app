import { Router, type IRouter } from "express";
import { eq, and, inArray } from "drizzle-orm";
import { db, curriculumEntriesTable, subjectsTable } from "@workspace/db";
import {
  ListCurriculumEntriesQueryParams,
  ListCurriculumEntriesResponse,
  CreateCurriculumEntryBody,
  GetCurriculumEntryParams,
  GetCurriculumEntryResponse,
  UpdateCurriculumEntryParams,
  UpdateCurriculumEntryBody,
  UpdateCurriculumEntryResponse,
  DeleteCurriculumEntryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function buildSubjectsMap(
  ids: number[]
): Promise<Record<number, typeof subjectsTable.$inferSelect>> {
  if (ids.length === 0) return {};
  const subjects = await db
    .select()
    .from(subjectsTable)
    .where(inArray(subjectsTable.id, ids));
  return Object.fromEntries(subjects.map((s) => [s.id, s]));
}

router.get("/curriculum", async (req, res): Promise<void> => {
  const query = ListCurriculumEntriesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.programId) {
    conditions.push(eq(curriculumEntriesTable.programId, query.data.programId));
  }
  if (query.data.year) {
    conditions.push(eq(curriculumEntriesTable.year, query.data.year));
  }
  if (query.data.semester) {
    conditions.push(eq(curriculumEntriesTable.semester, query.data.semester));
  }

  const rawEntries = await db
    .select()
    .from(curriculumEntriesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(curriculumEntriesTable.year, curriculumEntriesTable.semester);

  const subjectIds = [
    ...new Set([
      ...rawEntries.map((e) => e.subjectId),
      ...rawEntries
        .filter((e) => e.prerequisiteSubjectId != null)
        .map((e) => e.prerequisiteSubjectId!),
    ]),
  ];

  const subjectsMap = await buildSubjectsMap(subjectIds);

  const entries = rawEntries.map((entry) => ({
    ...entry,
    subject: subjectsMap[entry.subjectId],
    prerequisiteSubject:
      entry.prerequisiteSubjectId != null
        ? (subjectsMap[entry.prerequisiteSubjectId] ?? null)
        : null,
  }));

  res.json(ListCurriculumEntriesResponse.parse(entries));
});

router.get("/curriculum/:id", async (req, res): Promise<void> => {
  const params = GetCurriculumEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [entry] = await db
    .select()
    .from(curriculumEntriesTable)
    .where(eq(curriculumEntriesTable.id, params.data.id));
  if (!entry) {
    res.status(404).json({ error: "Curriculum entry not found" });
    return;
  }
  const relatedIds = [
    entry.subjectId,
    ...(entry.prerequisiteSubjectId != null ? [entry.prerequisiteSubjectId] : []),
  ];
  const subjectsMap = await buildSubjectsMap(relatedIds);
  res.json(
    GetCurriculumEntryResponse.parse({
      ...entry,
      subject: subjectsMap[entry.subjectId],
      prerequisiteSubject:
        entry.prerequisiteSubjectId != null
          ? (subjectsMap[entry.prerequisiteSubjectId] ?? null)
          : null,
    })
  );
});

router.post("/curriculum", async (req, res): Promise<void> => {
  const parsed = CreateCurriculumEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .insert(curriculumEntriesTable)
    .values({
      programId: parsed.data.programId,
      subjectId: parsed.data.subjectId,
      year: parsed.data.year,
      semester: parsed.data.semester,
      prerequisiteSubjectId: parsed.data.prerequisiteSubjectId ?? null,
    })
    .returning();

  const subject = await db
    .select()
    .from(subjectsTable)
    .where(eq(subjectsTable.id, entry.subjectId))
    .then((r) => r[0]);

  let prereq = null;
  if (entry.prerequisiteSubjectId != null) {
    prereq = await db
      .select()
      .from(subjectsTable)
      .where(eq(subjectsTable.id, entry.prerequisiteSubjectId))
      .then((r) => r[0] ?? null);
  }

  res.status(201).json({
    ...entry,
    subject,
    prerequisiteSubject: prereq,
  });
});

router.patch("/curriculum/:id", async (req, res): Promise<void> => {
  const params = UpdateCurriculumEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateCurriculumEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.year !== undefined) updateData.year = parsed.data.year;
  if (parsed.data.semester !== undefined)
    updateData.semester = parsed.data.semester;
  if ("prerequisiteSubjectId" in parsed.data)
    updateData.prerequisiteSubjectId = parsed.data.prerequisiteSubjectId;

  const [entry] = await db
    .update(curriculumEntriesTable)
    .set(updateData)
    .where(eq(curriculumEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Curriculum entry not found" });
    return;
  }

  const subject = await db
    .select()
    .from(subjectsTable)
    .where(eq(subjectsTable.id, entry.subjectId))
    .then((r) => r[0]);

  let prereq = null;
  if (entry.prerequisiteSubjectId != null) {
    prereq = await db
      .select()
      .from(subjectsTable)
      .where(eq(subjectsTable.id, entry.prerequisiteSubjectId))
      .then((r) => r[0] ?? null);
  }

  res.json(UpdateCurriculumEntryResponse.parse({ ...entry, subject, prerequisiteSubject: prereq }));
});

router.delete("/curriculum/:id", async (req, res): Promise<void> => {
  const params = DeleteCurriculumEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [entry] = await db
    .delete(curriculumEntriesTable)
    .where(eq(curriculumEntriesTable.id, params.data.id))
    .returning();
  if (!entry) {
    res.status(404).json({ error: "Curriculum entry not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
