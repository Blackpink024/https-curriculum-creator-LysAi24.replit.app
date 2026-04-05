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
  Bell,
  ThumbsUp,
  ThumbsDown,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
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

interface ExchangeRequest {
  id: number;
  systemName: string;
  direction: "incoming" | "outgoing";
  requestType: string;
  partnerUrl: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  resolvedAt: string | null;
  message: string | null;
}

function requestTypeLabel(requestType: string): string {
  switch (requestType) {
    case "send_curriculum": return "Send Curriculum Data";
    case "pull_schedules": return "Pull Schedule Data";
    case "send_enrollment": return "Send Curriculum to Enrollment";
    case "pull_enrollment": return "Pull Enrollment Data";
    default: return requestType;
  }
}

function systemLabel(systemName: string): string {
  switch (systemName) {
    case "class_schedule": return "Class Schedule System";
    case "enrollment": return "Enrollment System";
    case "curriculum_management": return "Curriculum Management";
    default: return systemName;
  }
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
  const [exchangeRequests, setExchangeRequests] = useState<ExchangeRequest[]>([]);
  const [requestingAction, setRequestingAction] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);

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

  const fetchExchangeRequests = useCallback(async () => {
    try {
      const res = await fetch(`${window.location.origin}/api/integrations/exchange-requests`);
      if (!res.ok) return;
      const data = await res.json() as ExchangeRequest[];
      setExchangeRequests(data);
    } catch {
    }
  }, []);

  useEffect(() => {
    fetchExchangeRequests();
    const interval = setInterval(fetchExchangeRequests, 30000);
    return () => clearInterval(interval);
  }, [fetchExchangeRequests]);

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

  const handleRequest = async (systemName: string, requestType: string, url: string) => {
    const key = `${systemName}:${requestType}`;
    if (requestingAction === key) return;
    setRequestingAction(key);
    try {
      const res = await fetch(`${apiBase}/integrations/exchange-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerUrl: url, systemName, requestType }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast("error", data.error ?? "Failed to send request.");
      } else {
        addToast("success", `Request sent to partner system — waiting for their approval.`);
        await fetchExchangeRequests();
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setRequestingAction(null);
    }
  };

  const handleApprove = async (id: number, requestType: string) => {
    setApprovingId(id);
    try {
      const res = await fetch(`${apiBase}/integrations/exchange-requests/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) {
        addToast("error", data.error ?? "Failed to approve request.");
      } else {
        const label = requestTypeLabel(requestType);
        addToast("success", `Request approved — ${label} completed.`);
        await fetchExchangeRequests();
        await queryClient.invalidateQueries({ queryKey: ["class-schedules"] });
        await queryClient.invalidateQueries({ queryKey: ["/api/integrations/enrollment-data"] });
        await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setApprovingId(null);
    }
  };

  const handleReject = async (id: number) => {
    setRejectingId(id);
    try {
      const res = await fetch(`${apiBase}/integrations/exchange-requests/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast("error", data.error ?? "Failed to reject request.");
      } else {
        addToast("info", "Request rejected.");
        await fetchExchangeRequests();
      }
    } catch {
      addToast("error", "Network error — could not reach the API.");
    } finally {
      setRejectingId(null);
    }
  };

  const sortedSchedules = schedules ? [...schedules].sort(sortByDay) : [];
  const hasPartnerUrl = Boolean(partnerUrl);
  const hasEnrollmentUrl = Boolean(enrollmentUrl);
  const pendingIncoming = exchangeRequests.filter((r) => r.direction === "incoming" && r.status === "pending");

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

      {/* Data Exchange Requests panel */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Bell size={15} className={pendingIncoming.length > 0 ? "text-amber-500" : "text-gray-400"} />
          <p className="text-sm font-semibold text-gray-800">Data Exchange Requests</p>
          {pendingIncoming.length > 0 && (
            <span className="text-[10px] bg-amber-500 text-white px-1.5 py-0.5 rounded-full font-semibold">
              {pendingIncoming.length} pending
            </span>
          )}
          <button
            onClick={fetchExchangeRequests}
            className="ml-auto flex items-center gap-1 text-[10px] text-gray-400 hover:text-gray-600 transition-colors"
            title="Refresh requests"
          >
            <RefreshCw size={10} />
            Refresh
          </button>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          {exchangeRequests.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <Inbox size={28} className="text-gray-200 mx-auto mb-2" />
              <p className="text-xs text-gray-400">No data exchange requests yet.</p>
              <p className="text-[11px] text-gray-300 mt-1">Use the "Request to Send →" or "← Request to Pull" buttons below to initiate a request.</p>
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-left">
                  <th className="px-4 py-2 font-medium text-gray-500">Direction</th>
                  <th className="px-4 py-2 font-medium text-gray-500">System</th>
                  <th className="px-4 py-2 font-medium text-gray-500">Request Type</th>
                  <th className="px-4 py-2 font-medium text-gray-500">When</th>
                  <th className="px-4 py-2 font-medium text-gray-500">Status</th>
                  <th className="px-4 py-2 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {exchangeRequests.map((r) => (
                  <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-2.5">
                      {r.direction === "incoming" ? (
                        <span className="flex items-center gap-1 text-green-600 font-medium">
                          <ArrowLeft size={11} /> Incoming
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-blue-600 font-medium">
                          <ArrowRight size={11} /> Outgoing
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">{systemLabel(r.systemName)}</td>
                    <td className="px-4 py-2.5 text-gray-700">{requestTypeLabel(r.requestType)}</td>
                    <td className="px-4 py-2.5 text-gray-400">{formatRelativeTime(new Date(r.requestedAt))}</td>
                    <td className="px-4 py-2.5">
                      {r.status === "pending" && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">Pending</span>
                      )}
                      {r.status === "approved" && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-green-50 text-green-700 border border-green-200">Approved</span>
                      )}
                      {r.status === "rejected" && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-red-50 text-red-700 border border-red-200">Rejected</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {r.direction === "incoming" && r.status === "pending" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleApprove(r.id, r.requestType)}
                            disabled={approvingId === r.id || rejectingId === r.id}
                            className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-green-600 text-white rounded hover:bg-green-700 transition-colors disabled:opacity-50"
                          >
                            {approvingId === r.id ? <Loader2 size={9} className="animate-spin" /> : <ThumbsUp size={9} />}
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(r.id)}
                            disabled={approvingId === r.id || rejectingId === r.id}
                            className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100 transition-colors disabled:opacity-50"
                          >
                            {rejectingId === r.id ? <Loader2 size={9} className="animate-spin" /> : <ThumbsDown size={9} />}
                            Reject
                          </button>
                        </div>
                      )}
                      {r.direction === "outgoing" && r.status === "pending" && (
                        <span className="text-[10px] text-gray-400 italic">Awaiting partner approval…</span>
                      )}
                      {r.status !== "pending" && (
                        <span className="text-[10px] text-gray-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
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
              {!hasPartnerUrl && (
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
              <button
                onClick={() => handleRequest("class_schedule", "send_curriculum", partnerUrl)}
                disabled={!hasPartnerUrl || requestingAction === "class_schedule:send_curriculum"}
                title={!hasPartnerUrl ? "Configure the partner URL in Settings first" : "Request to send curriculum data to the Class Schedule System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasPartnerUrl && requestingAction !== "class_schedule:send_curriculum"
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {requestingAction === "class_schedule:send_curriculum" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Send size={12} />
                )}
                {requestingAction === "class_schedule:send_curriculum" ? "Requesting…" : "Request to Send →"}
              </button>
              <button
                onClick={() => handleRequest("class_schedule", "pull_schedules", partnerUrl)}
                disabled={!hasPartnerUrl || requestingAction === "class_schedule:pull_schedules"}
                title={!hasPartnerUrl ? "Configure the partner URL in Settings first" : "Request to pull schedule data from the Class Schedule System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasPartnerUrl && requestingAction !== "class_schedule:pull_schedules"
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {requestingAction === "class_schedule:pull_schedules" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {requestingAction === "class_schedule:pull_schedules" ? "Requesting…" : "← Request to Pull"}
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
                {/* Section D — Handshake */}
                <SetupGuideSection
                  label={'D. Request/Approval Handshake \u2014 implement these two endpoints to support the \u201cRequest to Send / Pull\u201d workflow'}
                  code={`=== ENDPOINT 1: Receive an incoming data exchange request ===\n\n` +
`POST /api/integrations/incoming-exchange-request\n\n` +
`We call this when an admin here clicks "Request to Send" or "Request to Pull".\n\n` +
`Expected body:\n` +
`{\n` +
`  "originRequestId": 42,             <- our local request ID (store this!)\n` +
`  "requestType":     "send_curriculum" | "pull_schedules",\n` +
`  "systemName":      "curriculum_management",\n` +
`  "callbackUrl":     "${window.location.origin}",\n` +
`  "requestedAt":     "2026-04-05T10:00:00.000Z"\n` +
`}\n\n` +
`Return 201 { "received": true, "id": <your_local_id> }.\n` +
`Then show this to your admin to review and approve/reject.\n\n` +
`=== ENDPOINT 2: Receive an approval/rejection status update ===\n\n` +
`POST /api/integrations/incoming-exchange-request/:originRequestId/status\n\n` +
`We will POST here using the originRequestId we originally sent.\n` +
`Your system should look up the request by originRequestId and update its status.\n\n` +
`Expected body:\n` +
`{\n` +
`  "status":  "approved" | "rejected",\n` +
`  "message": "Optional reason"        <- may be null\n` +
`}\n\n` +
`Return 200 { "updated": true } on success.`}
                  copied={false}
                  onCopy={() => copyToClipboard(
                    `=== ENDPOINT 1 ===\nPOST /api/integrations/incoming-exchange-request\nBody: { "originRequestId": 42, "requestType": "send_curriculum" | "pull_schedules", "systemName": "curriculum_management", "callbackUrl": "${window.location.origin}", "requestedAt": "..." }\nReturn 201 { "received": true, "id": <your_local_id> }.\n\n=== ENDPOINT 2 ===\nPOST /api/integrations/incoming-exchange-request/:originRequestId/status\nBody: { "status": "approved" | "rejected", "message": null }\nReturn 200 { "updated": true }.`,
                    () => {},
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
              {!hasEnrollmentUrl && (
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
              <button
                onClick={() => handleRequest("enrollment", "send_enrollment", enrollmentUrl)}
                disabled={!hasEnrollmentUrl || requestingAction === "enrollment:send_enrollment"}
                title={!hasEnrollmentUrl ? "Configure the Enrollment System URL in Settings first" : "Request to send curriculum data to the Enrollment System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasEnrollmentUrl && requestingAction !== "enrollment:send_enrollment"
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {requestingAction === "enrollment:send_enrollment" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Send size={12} />
                )}
                {requestingAction === "enrollment:send_enrollment" ? "Requesting…" : "Request to Send →"}
              </button>
              <button
                onClick={() => handleRequest("enrollment", "pull_enrollment", enrollmentUrl)}
                disabled={!hasEnrollmentUrl || requestingAction === "enrollment:pull_enrollment"}
                title={!hasEnrollmentUrl ? "Configure the Enrollment System URL in Settings first" : "Request to pull enrollment data from the Enrollment System"}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  hasEnrollmentUrl && requestingAction !== "enrollment:pull_enrollment"
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                {requestingAction === "enrollment:pull_enrollment" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {requestingAction === "enrollment:pull_enrollment" ? "Requesting…" : "← Request to Pull"}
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
                <SetupGuideSection
                  label={'D. Request/Approval Handshake \u2014 implement these two endpoints to support the \u201cRequest to Send / Pull\u201d workflow'}
                  code={`=== ENDPOINT 1: Receive an incoming data exchange request ===\n\n` +
`POST /api/integrations/incoming-exchange-request\n\n` +
`We call this when an admin here clicks "Request to Send" or "Request to Pull".\n\n` +
`Expected body:\n` +
`{\n` +
`  "originRequestId": 42,             <- our local request ID (store this!)\n` +
`  "requestType":     "send_enrollment" | "pull_enrollment",\n` +
`  "systemName":      "curriculum_management",\n` +
`  "callbackUrl":     "${window.location.origin}",\n` +
`  "requestedAt":     "2026-04-05T10:00:00.000Z"\n` +
`}\n\n` +
`Return 201 { "received": true, "id": <your_local_id> }.\n` +
`Then show this to your admin to review and approve/reject.\n\n` +
`=== ENDPOINT 2: Receive an approval/rejection status update ===\n\n` +
`POST /api/integrations/incoming-exchange-request/:originRequestId/status\n\n` +
`We POST here using the originRequestId we originally sent.\n` +
`Look up the request by originRequestId and update its status.\n\n` +
`Expected body:\n` +
`{\n` +
`  "status":  "approved" | "rejected",\n` +
`  "message": "Optional reason"        <- may be null\n` +
`}\n\n` +
`Return 200 { "updated": true } on success.\n\n` +
`IMPORTANT: Use originRequestId (not your own local ID) as the URL path param\n` +
`so we can correlate requests correctly across systems.`}
                  copied={false}
                  onCopy={() => copyToClipboard(
                    `=== ENDPOINT 1 ===\nPOST /api/integrations/incoming-exchange-request\nBody: { "originRequestId": 42, "requestType": "send_enrollment" | "pull_enrollment", "systemName": "curriculum_management", "callbackUrl": "${window.location.origin}", "requestedAt": "..." }\nReturn 201 { "received": true, "id": <your_local_id> }.\n\n=== ENDPOINT 2 ===\nPOST /api/integrations/incoming-exchange-request/:originRequestId/status\nBody: { "status": "approved" | "rejected", "message": null }\nReturn 200 { "updated": true }.`,
                    () => {},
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
