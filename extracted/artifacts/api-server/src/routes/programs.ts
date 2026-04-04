import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, programsTable } from "@workspace/db";
import {
  ListProgramsResponse,
  GetProgramParams,
  GetProgramResponse,
  CreateProgramBody,
  UpdateProgramParams,
  UpdateProgramBody,
  UpdateProgramResponse,
  DeleteProgramParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/programs", async (_req, res): Promise<void> => {
  const programs = await db
    .select()
    .from(programsTable)
    .orderBy(programsTable.code);
  res.json(ListProgramsResponse.parse(programs));
});

router.post("/programs", async (req, res): Promise<void> => {
  const parsed = CreateProgramBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [program] = await db
    .insert(programsTable)
    .values({
      ...parsed.data,
      years: parsed.data.years ?? 4,
      active: parsed.data.active ?? true,
    })
    .returning();
  res.status(201).json(GetProgramResponse.parse(program));
});

router.get("/programs/:id", async (req, res): Promise<void> => {
  const params = GetProgramParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [program] = await db
    .select()
    .from(programsTable)
    .where(eq(programsTable.id, params.data.id));
  if (!program) {
    res.status(404).json({ error: "Program not found" });
    return;
  }
  res.json(GetProgramResponse.parse(program));
});

router.patch("/programs/:id", async (req, res): Promise<void> => {
  const params = UpdateProgramParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateProgramBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [program] = await db
    .update(programsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(programsTable.id, params.data.id))
    .returning();
  if (!program) {
    res.status(404).json({ error: "Program not found" });
    return;
  }
  res.json(UpdateProgramResponse.parse(program));
});

router.delete("/programs/:id", async (req, res): Promise<void> => {
  const params = DeleteProgramParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [program] = await db
    .delete(programsTable)
    .where(eq(programsTable.id, params.data.id))
    .returning();
  if (!program) {
    res.status(404).json({ error: "Program not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
