import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, classSchedulesTable } from "@workspace/db";
import {
  ListClassSchedulesQueryParams,
  ListClassSchedulesResponse,
  ReceiveClassSchedulesBody,
  DeleteClassScheduleParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get(
  "/integrations/class-schedule",
  async (req, res): Promise<void> => {
    const parsed = ListClassSchedulesQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const conditions = [];
    if (parsed.data.programId !== undefined) {
      conditions.push(
        eq(classSchedulesTable.programId, parsed.data.programId),
      );
    }
    if (parsed.data.subjectId !== undefined) {
      conditions.push(
        eq(classSchedulesTable.subjectId, parsed.data.subjectId),
      );
    }

    const entries =
      conditions.length > 0
        ? await db
            .select()
            .from(classSchedulesTable)
            .where(and(...conditions))
            .orderBy(classSchedulesTable.receivedAt)
        : await db
            .select()
            .from(classSchedulesTable)
            .orderBy(classSchedulesTable.receivedAt);

    res.json(ListClassSchedulesResponse.parse(entries));
  },
);

router.post(
  "/integrations/class-schedule",
  async (req, res): Promise<void> => {
    const parsed = ReceiveClassSchedulesBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    if (parsed.data.schedules.length === 0) {
      res
        .status(400)
        .json({ error: "schedules array must contain at least one entry" });
      return;
    }

    await db.insert(classSchedulesTable).values(parsed.data.schedules);

    res.status(201).json({
      received: parsed.data.schedules.length,
      message: `${parsed.data.schedules.length} schedule entry(ies) received and stored.`,
    });
  },
);

router.delete(
  "/integrations/class-schedule/:id",
  async (req, res): Promise<void> => {
    const params = DeleteClassScheduleParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [deleted] = await db
      .delete(classSchedulesTable)
      .where(eq(classSchedulesTable.id, params.data.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Class schedule entry not found" });
      return;
    }

    res.sendStatus(204);
  },
);

export default router;
