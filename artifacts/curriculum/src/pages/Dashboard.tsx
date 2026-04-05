import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  BookCopy,
  Calendar,
  Library,
  Users,
  BarChart3,
  Info,
  Settings2,
  ExternalLink,
  Link2,
  CalendarDays,
  Inbox,
  Send,
  Download,
  Loader2,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Clock,
} from "lucide-react";
import {
  useGetDashboardSummary,
  useListClassSchedules,
  useListEnrollmentData,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const PARTNER_URL_KEY = "cms_partner_class_schedule_url";
const ENROLLMENT_URL_KEY = "cms_enrollment_system_url";

const modules = [
  {
    icon: BookOpen,
    title: "Curriculum Management",
    desc: "Create and manage curriculum structures.",
    href: "/curriculum",
  },
  {
    icon: BookCopy,
    title: "Subject Management",
    desc: "Manage subjects under each curriculum.",
    href: "/subjects",
  },
  {
    icon: Calendar,
    title: "Lesson Planning",
    desc: "Organize weekly lessons and course content.",
    href: "/curriculum",
  },
  {
    icon: Library,
    title: "Learning Materials",
    desc: "Upload and manage teaching resources.",
    href: "/learning-materials",
  },
  {
    icon: Users,
    title: "Teacher Assignment",
    desc: "Assign teachers to subjects and lessons.",
    href: "/teacher-assignment",
  },
  {
    icon: BarChart3,
    title: "Reports & Analytics",
    desc: "Generate reports on curriculum performance.",
    href: "/reports",
  },
];

const DAY_ORDER = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function sortByDay(a: { dayOfWeek: string }, b: { dayOfWeek: string }) {
  return (
    (DAY_ORDER.indexOf(a.dayOfWeek) ?? 99) -
    (DAY_ORDER.indexOf(b.dayOfWeek) ?? 99)
  );
}

type ToastType = "success" | "error" | "info";

interface Toast {
  id: number;
  type: ToastType;
  message: string;
}

let toastCounter = 0;

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins} minute${diffMins === 1 ? "" : "s"} ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs} hour${diffHrs === 1 ? "" : "s"} ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
}

function SetupGuideSection({
  label,
  code,
  copied,
  onCopy,
}: {
  label: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-lg border border-gray-100 bg-gray-50 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-gray-100 border-b border-gray-200">
        <p className="text-[11px] font-semibold text-gray-700">{label}</p>
        <button
          onClick={onCopy}
          className="flex items-center gap-1 text-[10px] font-medium text-gray-500 hover:text-gray-800 transition-colors px-2 py-0.5 rounded bg-white border border-gray-200 hover:border-gray-300"
        >
          {copied ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <pre className="px-3 py-3 text-[10.5px] text-gray-700 font-mono whitespace-pre overflow-x-auto leading-relaxed">
        {code}
      </pre>
    </div>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { data: summary } = useGetDashboardSummary();
  const { data: schedules, isLoading: schedulesLoading } =
    useListClassSchedules({});
  const { data: enrollments = [] } = useListEnrollmentData();

  const [partnerUrl, setPartnerUrl] = useState("");
  const [enrollmentUrl, setEnrollmentUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [enrollmentSending, setEnrollmentSending] = useState(false);
  const [enrollmentPulling, setEnrollmentPulling] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [showEnrollmentSetupGuide, setShowEnrollmentSetupGuide] = useState(false);
  const [copiedA, setCopiedA] = useState(false);
  const [copiedB, setCopiedB] = useState(false);
  const [copiedC, setCopiedC] = useState(false);
  const [copiedEnrA, setCopiedEnrA] = useState(false);
  const [copiedEnrB, setCopiedEnrB] = useState(false);
  const [copiedEnrC, setCopiedEnrC] = useState(false);
  const [lastPartnerPull, setLastPartnerPull] = useState<Date | null>(null);
  const [lastEnrollmentPull, setLastEnrollmentPull] = useState<Date | null>(null);

  useEffect(() => {
    let saved = localStorage.getItem(PARTNER_URL_KEY) ?? "";
    if (saved && !/^https?:\/\//i.test(saved)) {
      saved = `https://${saved}`;
      localStorage.setItem(PARTNER_URL_KEY, saved);
    }
    setPartnerUrl(saved);

    let savedEnr = localStorage.getItem(ENROLLMENT_URL_KEY) ?? "";
    if (savedEnr && !/^https?:\/\//i.test(savedEnr)) {
      savedEnr = `https://${savedEnr}`;
      localStorage.setItem(ENROLLMENT_URL_KEY, savedEnr);
    }
    setEnrollmentUrl(savedEnr);
  }, []);

  const fetchLastPull = useCallback(async () => {
    try {
      const res = await fetch(`${window.location.origin}/api/integrations/request-log?limit=1`);
      if (!res.ok) return;
      const rows = await res.json() as Array<{ requestedAt: string }>;
      if (rows.length > 0) {
        setLastPartnerPull(new Date(rows[0].requestedAt));
      }
    } catch {
    }
  }, []);

  const fetchLastEnrollmentPull = useCallback(async () => {
    try {
      if (enrollments.length > 0) {
        const latest = enrollments[enrollments.length - 1];
        if (latest?.receivedAt) {
          setLastEnrollmentPull(new Date(latest.receivedAt));
        }
      }
    } catch {
    }
  }, [enrollments]);

  useEffect(() => {
    fetchLastEnrollmentPull();
  }, [fetchLastEnrollmentPull]);

  useEffect(() => {
    fetchLastPull();
    const interval = setInterval(fetchLastPull, 60000);
    return () => clearInterval(interval);
  }, [fetchLastPull]);

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = ++toastCounter;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);

  const apiBase = `${window.location.origin}/api`;

  const copyToClipboard = useCallback((text: string, setter: (v: boolean) => void) => {
    const doSet = () => { setter(true); setTimeout(() => setter(false), 2000); };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(doSet).catch(() => {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        doSet();
      });
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      doSet();
    }
  }, []);

  const handleSend = async () => {
    if (!partnerUrl || sending) return;
    setSending(true);
    try {
      const res = await fetch(`${apiBase}/integrations/push-curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg: string = data.error ?? "Failed to send data to Class Schedule System.";
        if (/no curriculum receive endpoint/i.test(msg)) {
          addToast("error", "Partner hasn't set up their receive endpoint yet — see the Setup Guide below.");
          setShowSetupGuide(true);
        } else {
          addToast("error", msg);
        }
      } else {
        const { sent } = data as { sent: { programs: number; subjects: number; curriculumEntries: number } };
        addToast(
          "success",
          `Sent ${sent.programs} programs, ${sent.subjects} subjects, and ${sent.curriculumEntries} curriculum entries.`,
        );
        setShowSetupGuide(false);
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setSending(false);
    }
  };

  const handlePull = async () => {
    if (!partnerUrl || pulling) return;
    setPulling(true);
    try {
      const res = await fetch(`${apiBase}/integrations/pull-schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast("error", data.error ?? "Failed to pull schedules from Class Schedule System.");
      } else {
        const { imported } = data as { imported: number };
        addToast("success", `Pulled ${imported} schedule(s) from partner system.`);
        await queryClient.invalidateQueries({ queryKey: ["class-schedules"] });
        await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setPulling(false);
    }
  };

  const handleEnrollmentSend = async () => {
    if (!enrollmentUrl || enrollmentSending) return;
    setEnrollmentSending(true);
    try {
      const res = await fetch(`${apiBase}/integrations/push-curriculum-to-enrollment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerUrl: enrollmentUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast("error", data.error ?? "Failed to send data to Enrollment System.");
      } else {
        const { sent } = data as { sent: { programs: number; subjects: number; curriculumEntries: number } };
        addToast(
          "success",
          `Sent ${sent.programs} programs, ${sent.subjects} subjects, and ${sent.curriculumEntries} curriculum entries to Enrollment System.`,
        );
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setEnrollmentSending(false);
    }
  };

  const handleEnrollmentPull = async () => {
    if (!enrollmentUrl || enrollmentPulling) return;
    setEnrollmentPulling(true);
    try {
      const res = await fetch(`${apiBase}/integrations/pull-enrollment-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerUrl: enrollmentUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast("error", data.error ?? "Failed to pull enrollment data from Enrollment System.");
      } else {
        const { imported } = data as { imported: number };
        addToast("success", `Pulled ${imported} enrollment record(s) from Enrollment System.`);
        await queryClient.invalidateQueries({ queryKey: ["/api/integrations/enrollment-data"] });
        setLastEnrollmentPull(new Date());
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setEnrollmentPulling(false);
    }
  };

  const sortedSchedules = schedules ? [...schedules].sort(sortByDay) : [];
  const hasPartnerUrl = Boolean(partnerUrl);
  const hasEnrollmentUrl = Boolean(enrollmentUrl);

  return (
    <div className="max-w-5xl mx-auto">
      {/* Toast container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 px-4 py-3 rounded-lg shadow-lg text-sm pointer-events-auto max-w-sm border ${
              t.type === "success"
                ? "bg-white border-green-200 text-green-800"
                : t.type === "error"
                ? "bg-white border-red-200 text-red-800"
                : "bg-white border-blue-200 text-blue-800"
            }`}
          >
            {t.type === "success" ? (
              <CheckCircle size={16} className="text-green-500 flex-shrink-0 mt-0.5" />
            ) : t.type === "error" ? (
              <XCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          School Management System
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Welcome back, EDISAN J - 3229. Here's what's happening today.
        </p>
      </div>

      <div className="mb-3">
        <p className="text-sm font-semibold text-gray-800">System Modules</p>
        <p className="text-xs text-gray-400">Select a module to get started</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link key={mod.title} href={mod.href}>
              <div className="bg-white border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow cursor-pointer h-full">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center mb-4">
                  <Icon size={20} className="text-blue-600" />
                </div>
                <h3 className="font-semibold text-gray-900 text-sm mb-1">
                  {mod.title}
                </h3>
                <p className="text-gray-500 text-xs mb-3">{mod.desc}</p>
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-green-500 inline-block"></span>
                  <span className="text-xs text-green-600">Active</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Connected Systems */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Link2 size={15} className="text-gray-500" />
          <p className="text-sm font-semibold text-gray-800">Connected Systems</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <ExternalLink size={14} className="text-blue-500 flex-shrink-0" />
                <h3 className="text-sm font-semibold text-gray-900">Class Schedule System</h3>
                {hasPartnerUrl ? (
                  <span className="text-[10px] bg-green-50 text-green-700 border border-green-200 px-1.5 py-0.5 rounded-full">
                    Connected
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full">
                    URL not set
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mb-2">
                Manages class timetables, room assignments, and schedule conflicts across programs.
              </p>
              {hasPartnerUrl ? (
                <p className="text-[11px] text-gray-400 font-mono truncate">{partnerUrl}</p>
              ) : (
                <p className="text-[11px] text-amber-600 italic">
                  Go to Settings → Connected Systems to configure the partner URL.
                </p>
              )}
              <div className="flex items-center gap-1 mt-1">
                <Clock size={10} className={lastPartnerPull ? "text-blue-400" : "text-gray-300"} />
                <span className={`text-[10px] ${lastPartnerPull ? "text-blue-500" : "text-gray-400 italic"}`}>
                  {lastPartnerPull
                    ? `Partner last pulled our data: ${formatRelativeTime(lastPartnerPull)}`
                    : "Partner has not pulled our data yet"}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-2 flex-shrink-0">
              {hasPartnerUrl && (
                <a
                  href={partnerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-lg hover:bg-gray-200 transition-colors text-center"
                >
                  Open ↗
                </a>
              )}
              <button
                onClick={handleSend}
                disabled={!hasPartnerUrl || sending}
                title={!hasPartnerUrl ? "Configure the partner URL in Settings first" : "Push programs, subjects and curriculum to the Class Schedule System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasPartnerUrl && !sending
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {sending ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Send size={12} />
                )}
                {sending ? "Sending…" : "Send Curriculum Data →"}
              </button>
              <button
                onClick={handlePull}
                disabled={!hasPartnerUrl || pulling}
                title={!hasPartnerUrl ? "Configure the partner URL in Settings first" : "Pull schedule data from the Class Schedule System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasPartnerUrl && !pulling
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {pulling ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {pulling ? "Pulling…" : "← Pull Schedules"}
              </button>
            </div>
          </div>

          {/* Setup Guide — collapsible */}
          <div className="mt-4 border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setShowSetupGuide((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors text-left"
              >
                {showSetupGuide ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                Setup Guide — what the Class Schedule System team needs to implement
              </button>
              {showSetupGuide && (
                <button
                  onClick={() => copyToClipboard(
                    `=== SECTION A: Add this endpoint to the Class Schedule System ===\n\nPOST /api/integrations/curriculum\n\nReceives curriculum data. Expected JSON body:\n{\n  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "years": 4 }],\n  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1", "lectureHours": 3, "labHours": 0 }],\n  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "year": 1, "semester": 1 }]\n}\nReturn any HTTP 200 or 201 JSON on success, e.g. { "received": true }.\n\n=== SECTION B: Push schedule data TO the Curriculum System ===\n\nPOST ${window.location.origin}/api/integrations/class-schedule\n\nRequired body:\n{\n  "schedules": [\n    {\n      "dayOfWeek":    "Monday",\n      "startTime":    "08:00",\n      "endTime":      "09:30",\n      "section":      "BSCS-1A",\n      "room":         "Room 101",\n      "teacherName":  "Juan Dela Cruz",\n      "academicYear": "2025-2026",\n      "semester":     1,\n      "subjectId":    1,\n      "programId":    1\n    }\n  ]\n}\nReturns 201 { "received": N, "message": "..." } on success.\n\n=== SECTION C: Pull curriculum data (no push needed) ===\n\nGET ${window.location.origin}/api/integrations/curriculum\n\nReturns current programs, subjects, and curriculum entries (no timestamps).\nUse the "id" from programs as programId and "id" from subjects as subjectId when pushing schedules.`,
                    setCopiedA,
                  )}
                  className="flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-800 transition-colors"
                >
                  {copiedA ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                  {copiedA ? "Copied!" : "Copy all instructions"}
                </button>
              )}
            </div>
            {showSetupGuide && (
              <div className="mt-3 space-y-4">
                {/* Section A */}
                <SetupGuideSection
                  label="A. Add this endpoint to the Class Schedule System (so we can push data TO them)"
                  code={`POST /api/integrations/curriculum\n\n` +
`Receives curriculum data from this system. Expected JSON body:\n` +
`{\n` +
`  "programs": [\n` +
`    { "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }\n` +
`  ],\n` +
`  "subjects": [\n` +
`    { "id": 1, "code": "CS101", "name": "Programming 1" }\n` +
`  ],\n` +
`  "curriculumEntries": [\n` +
`    { "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }\n` +
`  ]\n` +
`}\n\n` +
`Return any HTTP 200 or 201 JSON on success, e.g. { "received": true }.\n\n` +
`TIP: Instead of waiting for a push, the partner can also call:\n` +
`  GET ${window.location.origin}/api/integrations/curriculum\n` +
`to pull the latest curriculum data at any time (see Section C below).\n\n` +
`IMPORTANT: The "id" in each program/subject is what to use as\n` +
`  programId / subjectId when pushing schedules back to us.`}
                  copied={copiedA}
                  onCopy={() => copyToClipboard(
                    `POST /api/integrations/curriculum\n\nReceives curriculum data from the Curriculum System. Expected JSON body:\n{\n  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }],\n  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n}\nReturn any HTTP 200 or 201 JSON on success, e.g. { "received": true }.\n\nTIP: Alternatively, call GET /api/integrations/curriculum to pull data instead of waiting for a push.\nIMPORTANT: Use the "id" from programs as programId, and "id" from subjects as subjectId when pushing schedules.`,
                    setCopiedA,
                  )}
                />
                {/* Section C */}
                <SetupGuideSection
                  label="C. Alternative — partner can pull curriculum data (no push needed)"
                  code={`GET ${window.location.origin}/api/integrations/curriculum\n\n` +
`No body required. Returns a clean curriculum snapshot:\n` +
`{\n` +
`  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }],\n` +
`  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n` +
`  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n` +
`}\n\n` +
`IMPORTANT: When pushing schedules back, use the "id" values above as:\n` +
`  - programId  ← the "id" from the programs list\n` +
`  - subjectId  ← the "id" from the subjects list`}
                  copied={copiedC}
                  onCopy={() => copyToClipboard(
                    `GET ${window.location.origin}/api/integrations/curriculum\n\nNo body required. Returns:\n{\n  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }],\n  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n}\nIMPORTANT: Use the "id" from programs as programId, and "id" from subjects as subjectId when pushing schedules.`,
                    setCopiedC,
                  )}
                />
                {/* Section B */}
                <SetupGuideSection
                  label="B. Push schedule data TO the Curriculum System"
                  code={`POST ${window.location.origin}/api/integrations/class-schedule\n\n` +
`Required body:\n` +
`{\n` +
`  "schedules": [\n` +
`    {\n` +
`      "dayOfWeek":    "Monday",        ← required\n` +
`      "startTime":    "08:00",         ← required (HH:MM)\n` +
`      "endTime":      "09:30",         ← required (HH:MM)\n` +
`      "section":      "BSCS-1A",      ← optional\n` +
`      "room":         "Room 101",      ← optional\n` +
`      "teacherName":  "Juan Dela Cruz",← optional\n` +
`      "academicYear": "2025-2026",     ← optional\n` +
`      "semester":     1,              ← optional (integer)\n` +
`      "subjectId":    null,           ← optional (null if unknown)\n` +
`      "programId":    null            ← optional (null if unknown)\n` +
`    }\n` +
`  ]\n` +
`}\n\n` +
`Returns 201 { "received": N, "message": "..." } on success.`}
                  copied={copiedB}
                  onCopy={() => copyToClipboard(
                    `POST ${window.location.origin}/api/integrations/class-schedule\n\nRequired body:\n{\n  "schedules": [\n    {\n      "dayOfWeek":    "Monday",\n      "startTime":    "08:00",\n      "endTime":      "09:30",\n      "section":      "BSCS-1A",\n      "room":         "Room 101",\n      "teacherName":  "Juan Dela Cruz",\n      "academicYear": "2025-2026",\n      "semester":     1,\n      "subjectId":    null,\n      "programId":    null\n    }\n  ]\n}\nReturns 201 { "received": N, "message": "..." } on success.`,
                    setCopiedB,
                  )}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Enrollment System card */}
      <div className="mb-6">
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <ExternalLink size={14} className="text-green-500 flex-shrink-0" />
                <h3 className="text-sm font-semibold text-gray-900">Enrollment System</h3>
                {hasEnrollmentUrl ? (
                  <span className="text-[10px] bg-green-50 text-green-700 border border-green-200 px-1.5 py-0.5 rounded-full">
                    Connected
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full">
                    URL not set
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mb-2">
                Manages student enrollment counts and section assignments across programs.
              </p>
              {hasEnrollmentUrl ? (
                <p className="text-[11px] text-gray-400 font-mono truncate">{enrollmentUrl}</p>
              ) : (
                <p className="text-[11px] text-amber-600 italic">
                  Go to Settings → Connected Systems to configure the Enrollment System URL.
                </p>
              )}
              <div className="flex items-center gap-1 mt-1">
                <Clock size={10} className={lastEnrollmentPull ? "text-blue-400" : "text-gray-300"} />
                <span className={`text-[10px] ${lastEnrollmentPull ? "text-blue-500" : "text-gray-400 italic"}`}>
                  {lastEnrollmentPull
                    ? `Last enrollment data received: ${formatRelativeTime(lastEnrollmentPull)}`
                    : "No enrollment data received yet"}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-2 flex-shrink-0">
              {hasEnrollmentUrl && (
                <a
                  href={enrollmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-lg hover:bg-gray-200 transition-colors text-center"
                >
                  Open ↗
                </a>
              )}
              <button
                onClick={handleEnrollmentSend}
                disabled={!hasEnrollmentUrl || enrollmentSending}
                title={!hasEnrollmentUrl ? "Configure the Enrollment System URL in Settings first" : "Push programs, subjects and curriculum to the Enrollment System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasEnrollmentUrl && !enrollmentSending
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {enrollmentSending ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Send size={12} />
                )}
                {enrollmentSending ? "Sending…" : "Send Curriculum Data →"}
              </button>
              <button
                onClick={handleEnrollmentPull}
                disabled={!hasEnrollmentUrl || enrollmentPulling}
                title={!hasEnrollmentUrl ? "Configure the Enrollment System URL in Settings first" : "Pull enrollment data from the Enrollment System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasEnrollmentUrl && !enrollmentPulling
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {enrollmentPulling ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {enrollmentPulling ? "Pulling…" : "← Pull Enrollment Data"}
              </button>
            </div>
          </div>

          {/* Enrollment Setup Guide — collapsible */}
          <div className="mt-4 border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setShowEnrollmentSetupGuide((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors text-left"
              >
                {showEnrollmentSetupGuide ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                Setup Guide — what the Enrollment System team needs to implement
              </button>
              {showEnrollmentSetupGuide && (
                <button
                  onClick={() => copyToClipboard(
                    `=== SECTION A: Add this endpoint to the Enrollment System ===\n\nPOST /api/integrations/curriculum\n\nReceives curriculum data. Expected JSON body:\n{\n  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "years": 4 }],\n  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n}\nReturn any HTTP 200 or 201 JSON on success, e.g. { "received": true }.\n\n=== SECTION B: Push enrollment data TO the Curriculum System ===\n\nPOST ${window.location.origin}/api/integrations/enrollment-data\n\nRequired body:\n{\n  "enrollments": [\n    {\n      "section":      "BSCS-1A",\n      "studentCount": 35,\n      "academicYear": "2025-2026",\n      "semester":     1,\n      "subjectId":    1,\n      "programId":    1\n    }\n  ]\n}\nReturns 201 { "received": N, "message": "..." } on success.\n\n=== SECTION C: Pull curriculum data (no push needed) ===\n\nGET ${window.location.origin}/api/integrations/curriculum\n\nReturns current programs, subjects, and curriculum entries.\nUse the "id" from programs as programId and "id" from subjects as subjectId when pushing enrollment data.`,
                    setCopiedEnrA,
                  )}
                  className="flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-800 transition-colors"
                >
                  {copiedEnrA ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                  {copiedEnrA ? "Copied!" : "Copy all instructions"}
                </button>
              )}
            </div>
            {showEnrollmentSetupGuide && (
              <div className="mt-3 space-y-4">
                <SetupGuideSection
                  label="A. Add this endpoint to the Enrollment System (so we can push curriculum TO them)"
                  code={`POST /api/integrations/curriculum\n\n` +
`Receives curriculum data from this system. Expected JSON body:\n` +
`{\n` +
`  "programs": [\n` +
`    { "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }\n` +
`  ],\n` +
`  "subjects": [\n` +
`    { "id": 1, "code": "CS101", "name": "Programming 1" }\n` +
`  ],\n` +
`  "curriculumEntries": [\n` +
`    { "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }\n` +
`  ]\n` +
`}\n\n` +
`Return any HTTP 200 or 201 JSON on success, e.g. { "received": true }.\n\n` +
`TIP: Instead of waiting for a push, you can also call:\n` +
`  GET ${window.location.origin}/api/integrations/curriculum\n` +
`to pull the latest curriculum data at any time (see Section C below).\n\n` +
`IMPORTANT: The "id" in each program/subject is what to use as\n` +
`  programId / subjectId when pushing enrollment data back to us.`}
                  copied={copiedEnrA}
                  onCopy={() => copyToClipboard(
                    `POST /api/integrations/curriculum\n\nReceives curriculum data from the Curriculum System. Expected JSON body:\n{\n  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }],\n  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n}\nReturn any HTTP 200 or 201 JSON on success, e.g. { "received": true }.\n\nTIP: Alternatively, call GET /api/integrations/curriculum to pull data instead of waiting for a push.\nIMPORTANT: Use the "id" from programs as programId, and "id" from subjects as subjectId when pushing enrollment data.`,
                    setCopiedEnrA,
                  )}
                />
                <SetupGuideSection
                  label="C. Alternative — pull curriculum data (no push needed)"
                  code={`GET ${window.location.origin}/api/integrations/curriculum\n\n` +
`No body required. Returns a clean curriculum snapshot:\n` +
`{\n` +
`  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }],\n` +
`  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n` +
`  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n` +
`}\n\n` +
`IMPORTANT: When pushing enrollment data back, use the "id" values above as:\n` +
`  - programId  ← the "id" from the programs list\n` +
`  - subjectId  ← the "id" from the subjects list`}
                  copied={copiedEnrC}
                  onCopy={() => copyToClipboard(
                    `GET ${window.location.origin}/api/integrations/curriculum\n\nNo body required. Returns:\n{\n  "programs": [{ "id": 1, "code": "BSCS", "name": "BS Computer Science", "college": "...", "years": 4 }],\n  "subjects": [{ "id": 1, "code": "CS101", "name": "Programming 1" }],\n  "curriculumEntries": [{ "id": 1, "programId": 1, "subjectId": 1, "yearLevel": 1, "semester": 1 }]\n}\nIMPORTANT: Use the "id" from programs as programId, and "id" from subjects as subjectId when pushing enrollment data.`,
                    setCopiedEnrC,
                  )}
                />
                <SetupGuideSection
                  label="B. Push enrollment data TO the Curriculum System"
                  code={`POST ${window.location.origin}/api/integrations/enrollment-data\n\n` +
`Required body:\n` +
`{\n` +
`  "enrollments": [\n` +
`    {\n` +
`      "section":      "BSCS-1A",      ← optional\n` +
`      "studentCount": 35,             ← optional (integer)\n` +
`      "academicYear": "2025-2026",    ← optional\n` +
`      "semester":     1,              ← optional (integer)\n` +
`      "subjectId":    null,           ← optional (null if unknown)\n` +
`      "programId":    null            ← optional (null if unknown)\n` +
`    }\n` +
`  ]\n` +
`}\n\n` +
`Returns 201 { "received": N, "message": "..." } on success.`}
                  copied={copiedEnrB}
                  onCopy={() => copyToClipboard(
                    `POST ${window.location.origin}/api/integrations/enrollment-data\n\nRequired body:\n{\n  "enrollments": [\n    {\n      "section":      "BSCS-1A",\n      "studentCount": 35,\n      "academicYear": "2025-2026",\n      "semester":     1,\n      "subjectId":    null,\n      "programId":    null\n    }\n  ]\n}\nReturns 201 { "received": N, "message": "..." } on success.`,
                    setCopiedEnrB,
                  )}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Class Schedules panel */}
      <div className="mb-6 bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <CalendarDays size={16} className="text-blue-600" />
            <p className="text-sm font-semibold text-gray-800">
              Class Schedules
            </p>
            {sortedSchedules.length > 0 && (
              <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded-full font-medium">
                {sortedSchedules.length} received
              </span>
            )}
          </div>
          <span className="text-[11px] text-gray-400">
            Received from Class Schedule system
          </span>
        </div>

        {schedulesLoading ? (
          <div className="px-5 py-8 text-center">
            <p className="text-xs text-gray-400">Loading schedules…</p>
          </div>
        ) : sortedSchedules.length === 0 ? (
          <div className="px-5 py-10 flex flex-col items-center text-center">
            <Inbox size={32} className="text-gray-300 mb-3" />
            <p className="text-sm font-medium text-gray-500 mb-1">
              No schedule data received yet
            </p>
            <p className="text-xs text-gray-400 max-w-sm">
              Use the <strong>← Pull Schedules</strong> button above, or wait for the Class Schedule system to push data to{" "}
              <code className="bg-gray-100 px-1 rounded text-[11px]">
                POST /api/integrations/class-schedule
              </code>
              .
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-left">
                  <th className="px-4 py-2.5 font-medium text-gray-500">Day</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Time</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Subject</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Program</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Section</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Room</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Teacher</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Year / Sem</th>
                </tr>
              </thead>
              <tbody>
                {sortedSchedules.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-2.5 font-medium text-gray-800">
                      {s.dayOfWeek}
                    </td>
                    <td className="px-4 py-2.5 text-gray-600 font-mono">
                      {s.startTime} – {s.endTime}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      {s.subjectName ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      {s.programName ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      {s.section ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      {s.room ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      {s.teacherName ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-gray-600">
                      {s.academicYear ?? "—"}{s.semester != null ? ` · Sem ${s.semester}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* System status banner */}
      <div
        className="rounded-lg px-5 py-4 flex items-center justify-between"
        style={{ backgroundColor: "#1d4ed8" }}
      >
        <div className="flex items-center gap-3">
          <Info size={18} className="text-blue-200 flex-shrink-0" />
          <div>
            <p className="text-white font-semibold text-sm">System Active</p>
            <p className="text-blue-200 text-xs">
              {summary?.programCount ?? 0} programs ·{" "}
              {summary?.subjectCount ?? 0} subjects ·{" "}
              {summary?.curriculumEntryCount ?? 0} curriculum entries configured.
            </p>
          </div>
        </div>
        <Settings2 size={18} className="text-blue-300" />
      </div>
    </div>
  );
}
