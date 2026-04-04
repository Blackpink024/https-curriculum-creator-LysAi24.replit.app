import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, classSchedulesTable, programsTable, subjectsTable, curriculumEntriesTable } from "@workspace/db";
import {
  ListClassSchedulesQueryParams,
  ListClassSchedulesResponse,
  ReceiveClassSchedulesBody,
  DeleteClassScheduleParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function parsePartnerUrl(body: unknown): { ok: true; partnerUrl: string } | { ok: false } {
  if (
    body !== null &&
    typeof body === "object" &&
    "partnerUrl" in body &&
    typeof (body as Record<string, unknown>).partnerUrl === "string" &&
    (body as Record<string, unknown>).partnerUrl !== ""
  ) {
    try {
      new URL((body as Record<string, unknown>).partnerUrl as string);
      return { ok: true, partnerUrl: (body as Record<string, unknown>).partnerUrl as string };
    } catch {
      return { ok: false };
    }
  }
  return { ok: false };
}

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

router.post(
  "/integrations/push-curriculum",
  async (req, res): Promise<void> => {
    const parsed = parsePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: "partnerUrl is required and must be a valid URL." });
      return;
    }

    const { partnerUrl } = parsed;
    const baseUrl = partnerUrl.replace(/\/$/, "");

    const [programs, subjects, curriculumEntries] = await Promise.all([
      db.select().from(programsTable),
      db.select().from(subjectsTable),
      db.select().from(curriculumEntriesTable),
    ]);

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/integrations/curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ programs, subjects, curriculumEntries }),
        signal: AbortSignal.timeout(15000),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({ error: `Could not reach partner system: ${msg}` });
      return;
    }

    const text = await response.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { data = text; }

    if (!response.ok) {
      res.status(502).json({
        error: `Partner system responded with ${response.status}`,
        detail: data,
      });
      return;
    }

    res.json({
      sent: { programs: programs.length, subjects: subjects.length, curriculumEntries: curriculumEntries.length },
      partnerResponse: data,
    });
  },
);

router.post(
  "/integrations/pull-schedules",
  async (req, res): Promise<void> => {
    const parsed = parsePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: "partnerUrl is required and must be a valid URL." });
      return;
    }

    const { partnerUrl } = parsed;
    const baseUrl = partnerUrl.replace(/\/$/, "");

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/schedules`, {
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 404) {
        response = await fetch(`${baseUrl}/api/integrations/class-schedule`, {
          signal: AbortSignal.timeout(15000),
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({ error: `Could not reach partner system: ${msg}` });
      return;
    }

    if (!response.ok) {
      res.status(502).json({ error: `Partner system responded with ${response.status}` });
      return;
    }

    let schedules: unknown;
    try {
      schedules = await response.json();
    } catch {
      res.status(502).json({ error: "Partner system returned invalid JSON." });
      return;
    }

    if (!Array.isArray(schedules)) {
      res.status(502).json({ error: "Partner system did not return an array of schedules." });
      return;
    }

    if (schedules.length === 0) {
      res.json({ imported: 0, message: "No schedules found on partner system." });
      return;
    }

    const rows = (schedules as Array<Record<string, unknown>>).map((s) => ({
      subjectId: typeof s.subjectId === "number" ? s.subjectId : null,
      programId: typeof s.programId === "number" ? s.programId : null,
      section: typeof s.section === "string" ? s.section : null,
      dayOfWeek: typeof s.dayOfWeek === "string" ? s.dayOfWeek : "Monday",
      startTime: typeof s.startTime === "string" ? s.startTime : "00:00",
      endTime: typeof s.endTime === "string" ? s.endTime : "00:00",
      room: typeof s.room === "string" ? s.room : null,
      teacherName: typeof s.teacherName === "string" ? s.teacherName : null,
      academicYear: typeof s.academicYear === "string" ? s.academicYear : null,
      semester: typeof s.semester === "number" ? s.semester : null,
    }));

    await db.insert(classSchedulesTable).values(rows);

    res.json({
      imported: rows.length,
      message: `${rows.length} schedule(s) pulled and stored from partner system.`,
    });
  },
);

export default router;
