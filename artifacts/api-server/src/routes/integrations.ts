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

const PRIVATE_HOSTNAME_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|169\.254\.|::1|fc00:|fd[0-9a-f]{2}:|fe80:)/i;

function validatePartnerUrl(body: unknown): { ok: true; partnerUrl: string } | { ok: false; reason: string } {
  if (
    body === null ||
    typeof body !== "object" ||
    !("partnerUrl" in body) ||
    typeof (body as Record<string, unknown>).partnerUrl !== "string" ||
    (body as Record<string, unknown>).partnerUrl === ""
  ) {
    return { ok: false, reason: "partnerUrl is required and must be a non-empty string." };
  }

  const raw = (body as Record<string, unknown>).partnerUrl as string;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, reason: "partnerUrl is not a valid URL." };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "partnerUrl must use the https:// protocol." };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOSTNAME_RE.test(host)) {
    return { ok: false, reason: "partnerUrl must not point to a private or local network address." };
  }

  const numericIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
  if (numericIp) {
    return { ok: false, reason: "partnerUrl must use a hostname, not a raw IP address." };
  }

  return { ok: true, partnerUrl: raw.replace(/\/$/, "") };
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

/**
 * Receive class schedule data from the Class Schedule System.
 *
 * Expected JSON body:
 * {
 *   "schedules": [
 *     {
 *       "dayOfWeek":  "Monday",          // required – day of week string
 *       "startTime":  "08:00",           // required – HH:MM format
 *       "endTime":    "09:30",           // required – HH:MM format
 *       "subjectId":  5,                 // optional – curriculum system subject ID (nulled if unknown)
 *       "programId":  2,                 // optional – curriculum system program ID (nulled if unknown)
 *       "section":    "BSCS-1A",         // optional
 *       "room":       "Room 101",        // optional
 *       "teacherName":"Juan dela Cruz",  // optional
 *       "academicYear":"2025-2026",      // optional
 *       "semester":   1                  // optional – integer
 *     }
 *   ]
 * }
 *
 * Returns 201 { received: number, message: string } on success.
 * Returns 400 on validation error. Returns 422 on unexpected DB error.
 *
 * Note: subjectId and programId must reference IDs in the Curriculum System's
 * own subjects/programs tables. Any unrecognised IDs are automatically set to
 * null so the record is still stored.
 */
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

    const [existingSubjects, existingPrograms] = await Promise.all([
      db.select({ id: subjectsTable.id }).from(subjectsTable),
      db.select({ id: programsTable.id }).from(programsTable),
    ]);
    const validSubjectIds = new Set(existingSubjects.map((s) => s.id));
    const validProgramIds = new Set(existingPrograms.map((p) => p.id));

    const rows = parsed.data.schedules.map((s) => ({
      ...s,
      subjectId: s.subjectId != null && validSubjectIds.has(s.subjectId) ? s.subjectId : null,
      programId: s.programId != null && validProgramIds.has(s.programId) ? s.programId : null,
    }));

    try {
      await db.insert(classSchedulesTable).values(rows);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(422).json({ error: `Failed to store schedule data: ${msg}` });
      return;
    }

    res.status(201).json({
      received: rows.length,
      message: `${rows.length} schedule entry(ies) received and stored.`,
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
    const parsed = validatePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.reason });
      return;
    }

    const { partnerUrl } = parsed;
    const baseUrl = partnerUrl;

    const [programs, subjects, curriculumEntries] = await Promise.all([
      db.select().from(programsTable),
      db.select().from(subjectsTable),
      db.select().from(curriculumEntriesTable),
    ]);

    const payload = JSON.stringify({ programs, subjects, curriculumEntries });
    const endpointsToTry = [
      `${baseUrl}/api/integrations/curriculum`,
      `${baseUrl}/api/curriculum-sync`,
      `${baseUrl}/api/integrations/curriculum-sync`,
    ];

    let response: Response | null = null;
    let networkError = "";
    let gotAnyHttpResponse = false;
    const triedPaths: string[] = [];
    for (const endpoint of endpointsToTry) {
      triedPaths.push(endpoint);
      try {
        const r = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: AbortSignal.timeout(15000),
        });
        gotAnyHttpResponse = true;
        if (r.status !== 404) {
          response = r;
          break;
        }
      } catch (err: unknown) {
        if (!gotAnyHttpResponse) {
          networkError = err instanceof Error ? err.message : String(err);
        }
      }
    }

    if (!response) {
      const endpointNotFound = `Partner system has no curriculum receive endpoint. Tried: ${triedPaths.join(", ")}. Ask the Class Schedule System team to add POST /api/integrations/curriculum.`;
      res.status(502).json({
        error: gotAnyHttpResponse || !networkError ? endpointNotFound : `Could not reach partner system: ${networkError}`,
      });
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
    const parsed = validatePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.reason });
      return;
    }

    const { partnerUrl } = parsed;
    const baseUrl = partnerUrl;

    const endpointsToTry = [
      `${baseUrl}/api/schedules`,
      `${baseUrl}/api/integrations/class-schedule`,
    ];

    let response: Response | null = null;
    let lastError = "";
    for (const endpoint of endpointsToTry) {
      try {
        const r = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
        if (r.status !== 404) {
          response = r;
          break;
        }
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    if (!response) {
      res.status(502).json({ error: `Could not reach partner system: ${lastError}` });
      return;
    }

    if (!response.ok) {
      res.status(502).json({ error: `Partner system responded with ${response.status}` });
      return;
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      res.status(502).json({ error: "Partner system returned invalid JSON." });
      return;
    }

    let schedules: Array<Record<string, unknown>>;
    if (Array.isArray(body)) {
      schedules = body as Array<Record<string, unknown>>;
    } else if (
      body !== null &&
      typeof body === "object" &&
      "schedules" in body &&
      Array.isArray((body as Record<string, unknown>).schedules)
    ) {
      schedules = (body as { schedules: Array<Record<string, unknown>> }).schedules;
    } else {
      res.status(502).json({ error: "Partner system did not return a recognised schedule format." });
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
