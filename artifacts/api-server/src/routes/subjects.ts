import { Router, type IRouter } from "express";
import { eq, ilike, or } from "drizzle-orm";
import { db, subjectsTable } from "@workspace/db";
import {
  ListSubjectsQueryParams,
  ListSubjectsResponse,
  GetSubjectParams,
  GetSubjectResponse,
  CreateSubjectBody,
  UpdateSubjectParams,
  UpdateSubjectBody,
  UpdateSubjectResponse,
  DeleteSubjectParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/subjects", async (req, res): Promise<void> => {
  const query = ListSubjectsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  let subjects;
  if (query.data.search) {
    const searchTerm = `%${query.data.search}%`;
    subjects = await db
      .select()
      .from(subjectsTable)
      .where(
        or(
          ilike(subjectsTable.code, searchTerm),
          ilike(subjectsTable.name, searchTerm),
        ),
      )
      .orderBy(subjectsTable.code);
  } else {
    subjects = await db
      .select()
      .from(subjectsTable)
      .orderBy(subjectsTable.code);
  }

  res.json(ListSubjectsResponse.parse(subjects));
});

router.post("/subjects", async (req, res): Promise<void> => {
  const parsed = CreateSubjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [subject] = await db
    .insert(subjectsTable)
    .values({
      ...parsed.data,
      description: parsed.data.description ?? "",
      units: parsed.data.units ?? 3,
      type: parsed.data.type ?? "major",
      lectureHours: parsed.data.lectureHours ?? 3,
      labHours: parsed.data.labHours ?? 0,
    })
    .returning();
  res.status(201).json(GetSubjectResponse.parse(subject));
});

router.get("/subjects/:id", async (req, res): Promise<void> => {
  const params = GetSubjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [subject] = await db
    .select()
    .from(subjectsTable)
    .where(eq(subjectsTable.id, params.data.id));
  if (!subject) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  res.json(GetSubjectResponse.parse(subject));
});

router.patch("/subjects/:id", async (req, res): Promise<void> => {
  const params = UpdateSubjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateSubjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [subject] = await db
    .update(subjectsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(subjectsTable.id, params.data.id))
    .returning();
  if (!subject) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  res.json(UpdateSubjectResponse.parse(subject));
});

router.delete("/subjects/:id", async (req, res): Promise<void> => {
  const params = DeleteSubjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [subject] = await db
    .delete(subjectsTable)
    .where(eq(subjectsTable.id, params.data.id))
    .returning();
  if (!subject) {
    res.status(404).json({ error: "Subject not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
