import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import {
  db,
  classSchedulesTable,
  enrollmentDataTable,
  programsTable,
  subjectsTable,
  curriculumEntriesTable,
  integrationRequestsTable,
  dataExchangeRequestsTable,
} from "@workspace/db";
import {
  ListClassSchedulesQueryParams,
  ListClassSchedulesResponse,
  ReceiveClassSchedulesBody,
  DeleteClassScheduleParams,
  ListEnrollmentDataQueryParams,
  ListEnrollmentDataResponse,
  ReceiveEnrollmentDataBody,
  DeleteEnrollmentDataParams,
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

/**
 * Helper: Build a clean curriculum payload without internal timestamps.
 * Used by both GET /api/integrations/curriculum and POST /api/integrations/push-curriculum.
 *
 * External payload shape:
 *   programs: [{ id, code, name, college, years }]
 *   subjects: [{ id, code, name }]
 *   curriculumEntries: [{ id, programId, subjectId, yearLevel, semester }]
 *
 * Note: The DB column is `year`; it is exposed as `yearLevel` in the external API.
 */
async function buildCurriculumPayload() {
  const [programRows, subjectRows, entryRows] = await Promise.all([
    db.select({
      id: programsTable.id,
      code: programsTable.code,
      name: programsTable.name,
      college: programsTable.college,
      years: programsTable.years,
    }).from(programsTable),
    db.select({
      id: subjectsTable.id,
      code: subjectsTable.code,
      name: subjectsTable.name,
    }).from(subjectsTable),
    db.select({
      id: curriculumEntriesTable.id,
      programId: curriculumEntriesTable.programId,
      subjectId: curriculumEntriesTable.subjectId,
      yearLevel: curriculumEntriesTable.year,
      semester: curriculumEntriesTable.semester,
    }).from(curriculumEntriesTable),
  ]);
  return {
    programs: programRows,
    subjects: subjectRows,
    curriculumEntries: entryRows,
  };
}

/**
 * GET /api/integrations/curriculum
 *
 * Public endpoint for the partner (Class Schedule System) to pull curriculum data
 * on-demand. Returns a clean payload — no internal timestamps.
 * Each request is logged to the integration_requests table.
 *
 * Response shape:
 * {
 *   programs: [{ id, code, name, college, years, active }],
 *   subjects: [{ id, code, name, units, type, lectureHours, labHours }],
 *   curriculumEntries: [{ id, programId, subjectId, year, semester, prerequisiteSubjectId }]
 * }
 *
 * Note: Use the `id` field in programs/subjects when sending schedules back via
 * POST /api/integrations/class-schedule — set programId and subjectId to those values.
 */
router.get(
  "/integrations/curriculum",
  async (req, res): Promise<void> => {
    const callerIp = (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim()
      ?? req.socket.remoteAddress
      ?? null;

    const payload = await buildCurriculumPayload();

    await db.insert(integrationRequestsTable).values({
      endpoint: "GET /api/integrations/curriculum",
      callerIp,
    }).catch((err: unknown) => {
      console.warn("[integrations] Failed to log pull request:", err instanceof Error ? err.message : String(err));
    });

    res.json(payload);
  },
);

/**
 * GET /api/integrations/request-log
 *
 * Returns recent integration pull requests for Dashboard notification.
 * Query param: limit (default 10, max 50)
 */
router.get(
  "/integrations/request-log",
  async (req, res): Promise<void> => {
    const rawLimit = Number(req.query.limit ?? 10);
    const limit = isNaN(rawLimit) || rawLimit < 1 ? 10 : Math.min(rawLimit, 50);

    const rows = await db
      .select()
      .from(integrationRequestsTable)
      .orderBy(desc(integrationRequestsTable.requestedAt))
      .limit(limit);

    res.json(rows);
  },
);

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

    const baseQuery = db
      .select({
        id: classSchedulesTable.id,
        subjectId: classSchedulesTable.subjectId,
        programId: classSchedulesTable.programId,
        section: classSchedulesTable.section,
        dayOfWeek: classSchedulesTable.dayOfWeek,
        startTime: classSchedulesTable.startTime,
        endTime: classSchedulesTable.endTime,
        room: classSchedulesTable.room,
        teacherName: classSchedulesTable.teacherName,
        academicYear: classSchedulesTable.academicYear,
        semester: classSchedulesTable.semester,
        receivedAt: classSchedulesTable.receivedAt,
        subjectName: subjectsTable.name,
        programName: programsTable.name,
      })
      .from(classSchedulesTable)
      .leftJoin(subjectsTable, eq(classSchedulesTable.subjectId, subjectsTable.id))
      .leftJoin(programsTable, eq(classSchedulesTable.programId, programsTable.id));

    const entries =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(classSchedulesTable.receivedAt)
        : await baseQuery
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
 *       "subjectId":  5,                 // optional – use the id from GET /api/integrations/curriculum
 *       "programId":  2,                 // optional – use the id from GET /api/integrations/curriculum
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
 * own subjects/programs tables. Call GET /api/integrations/curriculum first to
 * get the correct IDs. Any unrecognised IDs are automatically set to null.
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

    const payload = await buildCurriculumPayload();
    const payloadJson = JSON.stringify(payload);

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
          body: payloadJson,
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
      sent: {
        programs: payload.programs.length,
        subjects: payload.subjects.length,
        curriculumEntries: payload.curriculumEntries.length,
      },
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

router.get(
  "/integrations/enrollment-data",
  async (req, res): Promise<void> => {
    const parsed = ListEnrollmentDataQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const conditions = [];
    if (parsed.data.programId !== undefined) {
      conditions.push(eq(enrollmentDataTable.programId, parsed.data.programId));
    }
    if (parsed.data.subjectId !== undefined) {
      conditions.push(eq(enrollmentDataTable.subjectId, parsed.data.subjectId));
    }
    if (parsed.data.academicYear !== undefined) {
      conditions.push(eq(enrollmentDataTable.academicYear, parsed.data.academicYear));
    }

    const baseQuery = db
      .select({
        id: enrollmentDataTable.id,
        subjectId: enrollmentDataTable.subjectId,
        programId: enrollmentDataTable.programId,
        section: enrollmentDataTable.section,
        studentCount: enrollmentDataTable.studentCount,
        academicYear: enrollmentDataTable.academicYear,
        semester: enrollmentDataTable.semester,
        receivedAt: enrollmentDataTable.receivedAt,
        subjectName: subjectsTable.name,
        programName: programsTable.name,
      })
      .from(enrollmentDataTable)
      .leftJoin(subjectsTable, eq(enrollmentDataTable.subjectId, subjectsTable.id))
      .leftJoin(programsTable, eq(enrollmentDataTable.programId, programsTable.id));

    const entries =
      conditions.length > 0
        ? await baseQuery.where(and(...conditions)).orderBy(enrollmentDataTable.receivedAt)
        : await baseQuery.orderBy(enrollmentDataTable.receivedAt);

    res.json(ListEnrollmentDataResponse.parse(entries));
  },
);

router.post(
  "/integrations/enrollment-data",
  async (req, res): Promise<void> => {
    const parsed = ReceiveEnrollmentDataBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    if (parsed.data.enrollments.length === 0) {
      res.status(400).json({ error: "enrollments array must contain at least one entry" });
      return;
    }

    const [existingSubjects, existingPrograms] = await Promise.all([
      db.select({ id: subjectsTable.id }).from(subjectsTable),
      db.select({ id: programsTable.id }).from(programsTable),
    ]);
    const validSubjectIds = new Set(existingSubjects.map((s) => s.id));
    const validProgramIds = new Set(existingPrograms.map((p) => p.id));

    const rows = parsed.data.enrollments.map((e) => ({
      subjectId: e.subjectId != null && validSubjectIds.has(e.subjectId) ? e.subjectId : null,
      programId: e.programId != null && validProgramIds.has(e.programId) ? e.programId : null,
      section: e.section ?? null,
      studentCount: e.studentCount ?? null,
      academicYear: e.academicYear ?? null,
      semester: e.semester ?? null,
    }));

    try {
      await db.insert(enrollmentDataTable).values(rows);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(422).json({ error: `Failed to store enrollment data: ${msg}` });
      return;
    }

    res.status(201).json({
      received: rows.length,
      message: `${rows.length} enrollment entry(ies) received and stored.`,
    });
  },
);

router.delete(
  "/integrations/enrollment-data/:id",
  async (req, res): Promise<void> => {
    const params = DeleteEnrollmentDataParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const [deleted] = await db
      .delete(enrollmentDataTable)
      .where(eq(enrollmentDataTable.id, params.data.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Enrollment entry not found" });
      return;
    }

    res.sendStatus(204);
  },
);

router.post(
  "/integrations/push-curriculum-to-enrollment",
  async (req, res): Promise<void> => {
    const parsed = validatePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.reason });
      return;
    }

    const { partnerUrl } = parsed;
    const payload = await buildCurriculumPayload();
    const payloadJson = JSON.stringify(payload);

    const endpointsToTry = [
      `${partnerUrl}/api/integrations/curriculum`,
      `${partnerUrl}/api/curriculum-sync`,
      `${partnerUrl}/api/integrations/curriculum-sync`,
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
          body: payloadJson,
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
      const endpointNotFound = `Partner system has no curriculum receive endpoint. Tried: ${triedPaths.join(", ")}. Ask the Enrollment System team to add POST /api/integrations/curriculum.`;
      res.status(502).json({
        error: gotAnyHttpResponse || !networkError ? endpointNotFound : `Could not reach partner system: ${networkError}`,
      });
      return;
    }

    const text = await response.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { data = text; }

    if (!response.ok) {
      res.status(502).json({ error: `Partner system responded with ${response.status}`, detail: data });
      return;
    }

    res.json({
      sent: {
        programs: payload.programs.length,
        subjects: payload.subjects.length,
        curriculumEntries: payload.curriculumEntries.length,
      },
      partnerResponse: data,
    });
  },
);

router.post(
  "/integrations/pull-enrollment-data",
  async (req, res): Promise<void> => {
    const parsed = validatePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.reason });
      return;
    }

    const { partnerUrl } = parsed;

    const endpointsToTry = [
      `${partnerUrl}/api/enrollments`,
      `${partnerUrl}/api/integrations/enrollment-data`,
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

    let enrollments: Array<Record<string, unknown>>;
    if (Array.isArray(body)) {
      enrollments = body as Array<Record<string, unknown>>;
    } else if (
      body !== null &&
      typeof body === "object" &&
      "enrollments" in body &&
      Array.isArray((body as Record<string, unknown>).enrollments)
    ) {
      enrollments = (body as { enrollments: Array<Record<string, unknown>> }).enrollments;
    } else {
      res.status(502).json({ error: "Partner system did not return a recognised enrollment format." });
      return;
    }

    if (enrollments.length === 0) {
      res.json({ imported: 0, message: "No enrollment data found on partner system." });
      return;
    }

    const [existingSubjects, existingPrograms] = await Promise.all([
      db.select({ id: subjectsTable.id }).from(subjectsTable),
      db.select({ id: programsTable.id }).from(programsTable),
    ]);
    const validSubjectIds = new Set(existingSubjects.map((s) => s.id));
    const validProgramIds = new Set(existingPrograms.map((p) => p.id));

    const rows = enrollments.map((e) => {
      const rawSubjectId = typeof e.subjectId === "number" ? e.subjectId : null;
      const rawProgramId = typeof e.programId === "number" ? e.programId : null;
      return {
        subjectId: rawSubjectId != null && validSubjectIds.has(rawSubjectId) ? rawSubjectId : null,
        programId: rawProgramId != null && validProgramIds.has(rawProgramId) ? rawProgramId : null,
        section: typeof e.section === "string" ? e.section : null,
        studentCount: typeof e.studentCount === "number" ? e.studentCount : null,
        academicYear: typeof e.academicYear === "string" ? e.academicYear : null,
        semester: typeof e.semester === "number" ? e.semester : null,
      };
    });

    await db.insert(enrollmentDataTable).values(rows);

    res.json({
      imported: rows.length,
      message: `${rows.length} enrollment record(s) pulled and stored.`,
    });
  },
);

/**
 * POST /api/integrations/exchange-requests
 *
 * Create an outgoing data exchange request to a partner system.
 * Notifies the partner by POSTing to their /api/integrations/incoming-exchange-request.
 *
 * Body: { partnerUrl, systemName, requestType }
 *   systemName: "class_schedule" | "enrollment"
 *   requestType: "send_curriculum" | "pull_schedules" | "send_enrollment" | "pull_enrollment"
 */
router.post(
  "/integrations/exchange-requests",
  async (req, res): Promise<void> => {
    const parsed = validatePartnerUrl(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.reason });
      return;
    }

    const { partnerUrl } = parsed;
    const body = req.body as Record<string, unknown>;
    const systemName = typeof body.systemName === "string" ? body.systemName : null;
    const requestType = typeof body.requestType === "string" ? body.requestType : null;

    const validSystemNames = ["class_schedule", "enrollment"];
    const validRequestTypes = ["send_curriculum", "pull_schedules", "send_enrollment", "pull_enrollment"];

    if (!systemName || !validSystemNames.includes(systemName)) {
      res.status(400).json({ error: "systemName must be 'class_schedule' or 'enrollment'." });
      return;
    }
    if (!requestType || !validRequestTypes.includes(requestType)) {
      res.status(400).json({ error: "requestType must be one of: send_curriculum, pull_schedules, send_enrollment, pull_enrollment." });
      return;
    }

    const [record] = await db.insert(dataExchangeRequestsTable).values({
      systemName,
      direction: "outgoing",
      requestType,
      partnerUrl,
      status: "pending",
    }).returning();

    const ourOrigin = `${req.protocol}://${req.get("host")}`;

    let partnerNotified = false;
    let partnerError: string | null = null;
    try {
      const notifyRes = await fetch(`${partnerUrl}/api/integrations/incoming-exchange-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originRequestId: record.id,
          requestType,
          systemName: "curriculum_management",
          callbackUrl: ourOrigin,
          requestedAt: record.requestedAt,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (notifyRes.ok || notifyRes.status === 201) {
        partnerNotified = true;
      } else {
        partnerError = `Partner responded with status ${notifyRes.status}.`;
      }
    } catch (err: unknown) {
      partnerError = err instanceof Error ? err.message : String(err);
    }

    if (!partnerNotified) {
      await db.update(dataExchangeRequestsTable)
        .set({ status: "rejected", resolvedAt: new Date(), message: `Could not reach partner: ${partnerError ?? "unknown error"}` })
        .where(eq(dataExchangeRequestsTable.id, record.id));
      res.status(502).json({ error: `Could not notify partner system. ${partnerError ?? "Network error."}` });
      return;
    }

    res.status(201).json({ id: record.id, status: "pending", message: "Request sent to partner system." });
  },
);

/**
 * POST /api/integrations/incoming-exchange-request
 *
 * Receives a data exchange request from a partner system.
 * Saves it as a pending incoming request for admin review.
 */
router.post(
  "/integrations/incoming-exchange-request",
  async (req, res): Promise<void> => {
    const VALID_REQUEST_TYPES = ["send_curriculum", "pull_schedules", "send_enrollment", "pull_enrollment"];
    const VALID_SYSTEM_NAMES = ["class_schedule", "enrollment", "curriculum_management", "unknown"];

    const body = req.body as Record<string, unknown>;
    const requestType = typeof body.requestType === "string" ? body.requestType : null;
    const rawSystemName = typeof body.systemName === "string" ? body.systemName : "unknown";
    const systemName = VALID_SYSTEM_NAMES.includes(rawSystemName) ? rawSystemName : "unknown";
    const callbackUrl = typeof body.callbackUrl === "string" ? body.callbackUrl : null;
    const originRequestId = typeof body.originRequestId === "number" ? body.originRequestId : null;

    if (!requestType) {
      res.status(400).json({ error: "requestType is required." });
      return;
    }

    if (!VALID_REQUEST_TYPES.includes(requestType)) {
      res.status(400).json({ error: `requestType must be one of: ${VALID_REQUEST_TYPES.join(", ")}.` });
      return;
    }

    if (!callbackUrl) {
      res.status(400).json({ error: "callbackUrl is required." });
      return;
    }

    let parsedCallback: URL;
    try {
      parsedCallback = new URL(callbackUrl);
    } catch {
      res.status(400).json({ error: "callbackUrl is not a valid URL." });
      return;
    }

    if (parsedCallback.protocol !== "https:" && parsedCallback.protocol !== "http:") {
      res.status(400).json({ error: "callbackUrl must use http:// or https://." });
      return;
    }

    const host = parsedCallback.hostname.toLowerCase();
    if (parsedCallback.protocol === "http:" && PRIVATE_HOSTNAME_RE.test(host)) {
      res.status(400).json({ error: "callbackUrl with http:// must not point to a private network." });
      return;
    }

    const partnerUrl = callbackUrl.replace(/\/$/, "");

    const [record] = await db.insert(dataExchangeRequestsTable).values({
      systemName,
      direction: "incoming",
      requestType,
      partnerUrl,
      status: "pending",
      originRequestId,
    }).returning();

    res.status(201).json({ received: true, id: record.id });
  },
);

/**
 * GET /api/integrations/exchange-requests
 *
 * List all data exchange requests (incoming + outgoing).
 * Query params: direction ("incoming" | "outgoing"), status ("pending" | "approved" | "rejected"), systemName
 */
router.get(
  "/integrations/exchange-requests",
  async (req, res): Promise<void> => {
    const { direction, status, systemName } = req.query as Record<string, string | undefined>;

    const conditions = [];
    if (direction) conditions.push(eq(dataExchangeRequestsTable.direction, direction));
    if (status) conditions.push(eq(dataExchangeRequestsTable.status, status));
    if (systemName) conditions.push(eq(dataExchangeRequestsTable.systemName, systemName));

    const rows = conditions.length > 0
      ? await db.select().from(dataExchangeRequestsTable).where(and(...conditions)).orderBy(desc(dataExchangeRequestsTable.requestedAt))
      : await db.select().from(dataExchangeRequestsTable).orderBy(desc(dataExchangeRequestsTable.requestedAt));

    res.json(rows);
  },
);

/**
 * POST /api/integrations/exchange-requests/:id/approve
 *
 * Approve an incoming request and execute the data transfer.
 */
router.post(
  "/integrations/exchange-requests/:id/approve",
  async (req, res): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid request ID." });
      return;
    }

    const [record] = await db.select().from(dataExchangeRequestsTable).where(eq(dataExchangeRequestsTable.id, id));
    if (!record) {
      res.status(404).json({ error: "Exchange request not found." });
      return;
    }
    if (record.direction !== "incoming") {
      res.status(400).json({ error: "Only incoming requests can be approved here." });
      return;
    }
    if (record.status !== "pending") {
      res.status(400).json({ error: `Request is already ${record.status}.` });
      return;
    }

    let transferResult: Record<string, unknown> = {};
    let transferError: string | null = null;

    try {
      if (record.requestType === "send_curriculum") {
        const payload = await buildCurriculumPayload();
        const endpointsToTry = [
          `${record.partnerUrl}/api/integrations/curriculum`,
          `${record.partnerUrl}/api/curriculum-sync`,
          `${record.partnerUrl}/api/integrations/curriculum-sync`,
        ];
        let sent = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(15000),
            });
            if (r.ok) {
              transferResult = { sent: { programs: payload.programs.length, subjects: payload.subjects.length, curriculumEntries: payload.curriculumEntries.length } };
              sent = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!sent && !transferError) {
          transferError = "No reachable curriculum endpoint found on the partner system.";
        }
      } else if (record.requestType === "pull_schedules") {
        const endpointsToTry = [`${record.partnerUrl}/api/schedules`, `${record.partnerUrl}/api/integrations/class-schedule`];
        let pulled = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
            if (r.ok) {
              const body = await r.json() as unknown;
              const schedules: Array<Record<string, unknown>> = Array.isArray(body) ? body as Array<Record<string, unknown>> :
                (body && typeof body === "object" && "schedules" in body && Array.isArray((body as Record<string, unknown>).schedules))
                  ? (body as { schedules: Array<Record<string, unknown>> }).schedules : [];
              if (schedules.length > 0) {
                const rows = schedules.map((s) => ({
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
                transferResult = { imported: rows.length };
              } else {
                transferResult = { imported: 0 };
              }
              pulled = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!pulled && !transferError) {
          transferError = "No reachable schedule endpoint found on the partner system.";
        }
      } else if (record.requestType === "send_enrollment") {
        const payload = await buildCurriculumPayload();
        const endpointsToTry = [
          `${record.partnerUrl}/api/integrations/curriculum`,
          `${record.partnerUrl}/api/curriculum-sync`,
          `${record.partnerUrl}/api/integrations/curriculum-sync`,
        ];
        let sent = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(15000),
            });
            if (r.ok) {
              transferResult = { sent: { programs: payload.programs.length, subjects: payload.subjects.length, curriculumEntries: payload.curriculumEntries.length } };
              sent = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!sent && !transferError) {
          transferError = "No reachable curriculum endpoint found on the partner system.";
        }
      } else if (record.requestType === "pull_enrollment") {
        const endpointsToTry = [`${record.partnerUrl}/api/enrollments`, `${record.partnerUrl}/api/integrations/enrollment-data`];
        const [existingSubjects, existingPrograms] = await Promise.all([
          db.select({ id: subjectsTable.id }).from(subjectsTable),
          db.select({ id: programsTable.id }).from(programsTable),
        ]);
        const validSubjectIds = new Set(existingSubjects.map((s) => s.id));
        const validProgramIds = new Set(existingPrograms.map((p) => p.id));
        let pulled = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
            if (r.ok) {
              const body = await r.json() as unknown;
              const enrollments: Array<Record<string, unknown>> = Array.isArray(body) ? body as Array<Record<string, unknown>> :
                (body && typeof body === "object" && "enrollments" in body && Array.isArray((body as Record<string, unknown>).enrollments))
                  ? (body as { enrollments: Array<Record<string, unknown>> }).enrollments : [];
              if (enrollments.length > 0) {
                const rows = enrollments.map((e) => {
                  const rawSubjectId = typeof e.subjectId === "number" ? e.subjectId : null;
                  const rawProgramId = typeof e.programId === "number" ? e.programId : null;
                  return {
                    subjectId: rawSubjectId != null && validSubjectIds.has(rawSubjectId) ? rawSubjectId : null,
                    programId: rawProgramId != null && validProgramIds.has(rawProgramId) ? rawProgramId : null,
                    section: typeof e.section === "string" ? e.section : null,
                    studentCount: typeof e.studentCount === "number" ? e.studentCount : null,
                    academicYear: typeof e.academicYear === "string" ? e.academicYear : null,
                    semester: typeof e.semester === "number" ? e.semester : null,
                  };
                });
                await db.insert(enrollmentDataTable).values(rows);
                transferResult = { imported: rows.length };
              } else {
                transferResult = { imported: 0 };
              }
              pulled = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!pulled && !transferError) {
          transferError = "No reachable enrollment endpoint found on the partner system.";
        }
      }
    } catch (err: unknown) {
      transferError = err instanceof Error ? err.message : String(err);
      console.warn("[exchange-request] Transfer error after approval:", transferError);
    }

    const finalStatus = transferError ? "rejected" : "approved";
    const finalMessage = transferError ?? null;

    await db.update(dataExchangeRequestsTable)
      .set({ status: finalStatus, resolvedAt: new Date(), message: finalMessage })
      .where(eq(dataExchangeRequestsTable.id, id));

    if (record.originRequestId != null) {
      try {
        await fetch(`${record.partnerUrl}/api/integrations/incoming-exchange-request/${record.originRequestId}/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: finalStatus, message: finalMessage }),
          signal: AbortSignal.timeout(5000),
        });
      } catch { }
    }

    if (transferError) {
      res.status(502).json({ approved: false, error: transferError, transferResult });
      return;
    }

    res.json({ approved: true, transferResult });
  },
);

/**
 * POST /api/integrations/exchange-requests/:id/reject
 *
 * Reject an incoming exchange request.
 */
router.post(
  "/integrations/exchange-requests/:id/reject",
  async (req, res): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid request ID." });
      return;
    }

    const [record] = await db.select().from(dataExchangeRequestsTable).where(eq(dataExchangeRequestsTable.id, id));
    if (!record) {
      res.status(404).json({ error: "Exchange request not found." });
      return;
    }
    if (record.direction !== "incoming") {
      res.status(400).json({ error: "Only incoming requests can be rejected here." });
      return;
    }
    if (record.status !== "pending") {
      res.status(400).json({ error: `Request is already ${record.status}.` });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const message = typeof body.message === "string" ? body.message : null;

    await db.update(dataExchangeRequestsTable)
      .set({ status: "rejected", resolvedAt: new Date(), message })
      .where(eq(dataExchangeRequestsTable.id, id));

    if (record.originRequestId != null) {
      try {
        await fetch(`${record.partnerUrl}/api/integrations/incoming-exchange-request/${record.originRequestId}/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "rejected", message }),
          signal: AbortSignal.timeout(5000),
        });
      } catch { }
    }

    res.json({ rejected: true });
  },
);

/**
 * POST /api/integrations/incoming-exchange-request/:id/status
 *
 * Receive a status update (approved/rejected) from the partner for an outgoing request.
 * When approved, execute the actual data transfer for our outgoing request.
 */
router.post(
  "/integrations/incoming-exchange-request/:id/status",
  async (req, res): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid request ID." });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const partnerStatus = typeof body.status === "string" ? body.status : null;
    const partnerMessage = typeof body.message === "string" ? body.message : null;

    if (!partnerStatus || !["approved", "rejected"].includes(partnerStatus)) {
      res.status(400).json({ error: "status must be 'approved' or 'rejected'." });
      return;
    }

    const [record] = await db.select().from(dataExchangeRequestsTable).where(eq(dataExchangeRequestsTable.id, id));
    if (!record) {
      res.status(404).json({ error: "Exchange request not found." });
      return;
    }

    if (partnerStatus === "rejected") {
      await db.update(dataExchangeRequestsTable)
        .set({ status: "rejected", resolvedAt: new Date(), ...(partnerMessage ? { message: partnerMessage } : {}) })
        .where(eq(dataExchangeRequestsTable.id, id));
      res.json({ updated: true });
      return;
    }

    let transferResult: Record<string, unknown> = {};
    let transferError: string | null = null;

    try {
      if (record.requestType === "send_curriculum") {
        const payload = await buildCurriculumPayload();
        const endpointsToTry = [
          `${record.partnerUrl}/api/integrations/curriculum`,
          `${record.partnerUrl}/api/curriculum-sync`,
          `${record.partnerUrl}/api/integrations/curriculum-sync`,
        ];
        let sent = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(15000),
            });
            if (r.ok) {
              transferResult = { sent: { programs: payload.programs.length, subjects: payload.subjects.length, curriculumEntries: payload.curriculumEntries.length } };
              sent = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!sent && !transferError) {
          transferError = "No reachable curriculum endpoint found on the partner system.";
        }
      } else if (record.requestType === "pull_schedules") {
        const endpointsToTry = [`${record.partnerUrl}/api/schedules`, `${record.partnerUrl}/api/integrations/class-schedule`];
        let pulled = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
            if (r.ok) {
              const respBody = await r.json() as unknown;
              const schedules: Array<Record<string, unknown>> = Array.isArray(respBody) ? respBody as Array<Record<string, unknown>> :
                (respBody && typeof respBody === "object" && "schedules" in respBody && Array.isArray((respBody as Record<string, unknown>).schedules))
                  ? (respBody as { schedules: Array<Record<string, unknown>> }).schedules : [];
              if (schedules.length > 0) {
                const rows = schedules.map((s) => ({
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
                transferResult = { imported: rows.length };
              } else {
                transferResult = { imported: 0 };
              }
              pulled = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!pulled && !transferError) {
          transferError = "No reachable schedule endpoint found on the partner system.";
        }
      } else if (record.requestType === "send_enrollment") {
        const payload = await buildCurriculumPayload();
        const endpointsToTry = [
          `${record.partnerUrl}/api/integrations/curriculum`,
          `${record.partnerUrl}/api/curriculum-sync`,
          `${record.partnerUrl}/api/integrations/curriculum-sync`,
        ];
        let sent = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(15000),
            });
            if (r.ok) {
              transferResult = { sent: { programs: payload.programs.length, subjects: payload.subjects.length, curriculumEntries: payload.curriculumEntries.length } };
              sent = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!sent && !transferError) {
          transferError = "No reachable curriculum endpoint found on the partner system.";
        }
      } else if (record.requestType === "pull_enrollment") {
        const endpointsToTry = [`${record.partnerUrl}/api/enrollments`, `${record.partnerUrl}/api/integrations/enrollment-data`];
        const [existingSubjects, existingPrograms] = await Promise.all([
          db.select({ id: subjectsTable.id }).from(subjectsTable),
          db.select({ id: programsTable.id }).from(programsTable),
        ]);
        const validSubjectIds = new Set(existingSubjects.map((s) => s.id));
        const validProgramIds = new Set(existingPrograms.map((p) => p.id));
        let pulled = false;
        for (const endpoint of endpointsToTry) {
          try {
            const r = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
            if (r.ok) {
              const respBody = await r.json() as unknown;
              const enrollments: Array<Record<string, unknown>> = Array.isArray(respBody) ? respBody as Array<Record<string, unknown>> :
                (respBody && typeof respBody === "object" && "enrollments" in respBody && Array.isArray((respBody as Record<string, unknown>).enrollments))
                  ? (respBody as { enrollments: Array<Record<string, unknown>> }).enrollments : [];
              if (enrollments.length > 0) {
                const rows = enrollments.map((e) => {
                  const rawSubjectId = typeof e.subjectId === "number" ? e.subjectId : null;
                  const rawProgramId = typeof e.programId === "number" ? e.programId : null;
                  return {
                    subjectId: rawSubjectId != null && validSubjectIds.has(rawSubjectId) ? rawSubjectId : null,
                    programId: rawProgramId != null && validProgramIds.has(rawProgramId) ? rawProgramId : null,
                    section: typeof e.section === "string" ? e.section : null,
                    studentCount: typeof e.studentCount === "number" ? e.studentCount : null,
                    academicYear: typeof e.academicYear === "string" ? e.academicYear : null,
                    semester: typeof e.semester === "number" ? e.semester : null,
                  };
                });
                await db.insert(enrollmentDataTable).values(rows);
                transferResult = { imported: rows.length };
              } else {
                transferResult = { imported: 0 };
              }
              pulled = true;
              break;
            } else if (r.status !== 404) {
              transferError = `Partner responded with status ${r.status} at ${endpoint}`;
              break;
            }
          } catch { }
        }
        if (!pulled && !transferError) {
          transferError = "No reachable enrollment endpoint found on the partner system.";
        }
      }
    } catch (err: unknown) {
      transferError = err instanceof Error ? err.message : String(err);
      console.warn("[exchange-request/status] Transfer error after outgoing approval:", transferError);
    }

    const finalStatus = transferError ? "rejected" : "approved";
    const finalMessage = transferError ?? partnerMessage ?? null;

    await db.update(dataExchangeRequestsTable)
      .set({ status: finalStatus, resolvedAt: new Date(), message: finalMessage })
      .where(eq(dataExchangeRequestsTable.id, id));

    res.json({ updated: true, status: finalStatus, transferResult, ...(transferError ? { error: transferError } : {}) });
  },
);

export default router;
