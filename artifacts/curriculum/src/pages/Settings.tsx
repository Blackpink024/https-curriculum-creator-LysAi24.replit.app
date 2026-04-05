import { useState, useEffect } from "react";
import { Settings as SettingsIcon, Info, Copy, Check, Plug, Save, Link2 } from "lucide-react";

const PARTNER_URL_KEY = "cms_partner_class_schedule_url";
const ENROLLMENT_URL_KEY = "cms_enrollment_system_url";

const API_ENDPOINTS = [
  { method: "GET", path: "/api/programs", desc: "List all academic programs" },
  { method: "GET", path: "/api/programs/:id", desc: "Get a program by ID" },
  { method: "GET", path: "/api/subjects", desc: "List all subjects (optional ?search=)" },
  { method: "GET", path: "/api/subjects/:id", desc: "Get a subject by ID" },
  {
    method: "GET",
    path: "/api/curriculum",
    desc: "List curriculum entries (optional ?programId=&year=&semester=)",
  },
  { method: "GET", path: "/api/curriculum/:id", desc: "Get a curriculum entry by ID" },
  { method: "GET", path: "/api/dashboard/summary", desc: "Dashboard statistics summary" },
  {
    method: "GET",
    path: "/api/integrations/class-schedule",
    desc: "List received class schedule entries (optional ?programId=&subjectId=)",
  },
  {
    method: "POST",
    path: "/api/integrations/class-schedule",
    desc: "Receive schedule data from Class Schedule system",
  },
  {
    method: "POST",
    path: "/api/integrations/push-curriculum",
    desc: "Push our programs/subjects/curriculum to the Class Schedule system",
  },
  {
    method: "POST",
    path: "/api/integrations/pull-schedules",
    desc: "Pull schedule data from the Class Schedule system",
  },
  {
    method: "DELETE",
    path: "/api/integrations/class-schedule/:id",
    desc: "Remove a class schedule entry by ID",
  },
  {
    method: "GET",
    path: "/api/integrations/enrollment-data",
    desc: "List received enrollment entries (optional ?programId=&subjectId=&academicYear=)",
  },
  {
    method: "POST",
    path: "/api/integrations/enrollment-data",
    desc: "Receive enrollment data from Enrollment System",
  },
  {
    method: "POST",
    path: "/api/integrations/push-curriculum-to-enrollment",
    desc: "Push our programs/subjects/curriculum to the Enrollment system",
  },
  {
    method: "POST",
    path: "/api/integrations/pull-enrollment-data",
    desc: "Pull enrollment data from the Enrollment system",
  },
  {
    method: "DELETE",
    path: "/api/integrations/enrollment-data/:id",
    desc: "Remove an enrollment entry by ID",
  },
];

const METHOD_COLORS: Record<string, string> = {
  GET: "bg-blue-50 text-blue-700",
  POST: "bg-green-50 text-green-700",
  DELETE: "bg-red-50 text-red-700",
};

function getApiBaseUrl(): string {
  return `${window.location.origin}/api`;
}

export default function Settings() {
  const [copiedBase, setCopiedBase] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [partnerUrl, setPartnerUrl] = useState("");
  const [partnerUrlInput, setPartnerUrlInput] = useState("");
  const [savedPartner, setSavedPartner] = useState(false);
  const [partnerUrlError, setPartnerUrlError] = useState("");
  const [enrollmentUrl, setEnrollmentUrl] = useState("");
  const [enrollmentUrlInput, setEnrollmentUrlInput] = useState("");
  const [savedEnrollment, setSavedEnrollment] = useState(false);
  const [enrollmentUrlError, setEnrollmentUrlError] = useState("");

  useEffect(() => {
    let saved = localStorage.getItem(PARTNER_URL_KEY) ?? "";
    if (saved && !/^https?:\/\//i.test(saved)) {
      saved = `https://${saved}`;
      localStorage.setItem(PARTNER_URL_KEY, saved);
    }
    setPartnerUrl(saved);
    setPartnerUrlInput(saved);

    let savedEnr = localStorage.getItem(ENROLLMENT_URL_KEY) ?? "";
    if (savedEnr && !/^https?:\/\//i.test(savedEnr)) {
      savedEnr = `https://${savedEnr}`;
      localStorage.setItem(ENROLLMENT_URL_KEY, savedEnr);
    }
    setEnrollmentUrl(savedEnr);
    setEnrollmentUrlInput(savedEnr);
  }, []);

  const apiBase = getApiBaseUrl();
  const webhookUrl = `${apiBase}/integrations/class-schedule`;

  const copyText = (text: string, setter: (v: boolean) => void) => {
    const doSet = () => {
      setter(true);
      setTimeout(() => setter(false), 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(doSet).catch(() => fallbackCopy(text, doSet));
    } else {
      fallbackCopy(text, doSet);
    }
  };

  const fallbackCopy = (text: string, onSuccess: () => void) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
      onSuccess();
    } finally {
      document.body.removeChild(ta);
    }
  };

  const savePartnerUrl = () => {
    setPartnerUrlError("");
    let raw = partnerUrlInput.trim().replace(/\/$/, "");
    if (!raw) {
      localStorage.removeItem(PARTNER_URL_KEY);
      setPartnerUrl("");
      setPartnerUrlInput("");
      setSavedPartner(true);
      setTimeout(() => setSavedPartner(false), 2500);
      return;
    }
    if (!/^https?:\/\//i.test(raw)) {
      raw = `https://${raw}`;
      setPartnerUrlInput(raw);
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") {
        setPartnerUrlError("URL must start with https://");
        return;
      }
    } catch {
      setPartnerUrlError("Please enter a valid URL (e.g. https://your-app.replit.app)");
      return;
    }
    localStorage.setItem(PARTNER_URL_KEY, raw);
    setPartnerUrl(raw);
    setSavedPartner(true);
    setTimeout(() => setSavedPartner(false), 2500);
  };

  const saveEnrollmentUrl = () => {
    setEnrollmentUrlError("");
    let raw = enrollmentUrlInput.trim().replace(/\/$/, "");
    if (!raw) {
      localStorage.removeItem(ENROLLMENT_URL_KEY);
      setEnrollmentUrl("");
      setEnrollmentUrlInput("");
      setSavedEnrollment(true);
      setTimeout(() => setSavedEnrollment(false), 2500);
      return;
    }
    if (!/^https?:\/\//i.test(raw)) {
      raw = `https://${raw}`;
      setEnrollmentUrlInput(raw);
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") {
        setEnrollmentUrlError("URL must start with https://");
        return;
      }
    } catch {
      setEnrollmentUrlError("Please enter a valid URL (e.g. https://your-app.replit.app)");
      return;
    }
    localStorage.setItem(ENROLLMENT_URL_KEY, raw);
    setEnrollmentUrl(raw);
    setSavedEnrollment(true);
    setTimeout(() => setSavedEnrollment(false), 2500);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 text-sm mt-1">
          System configuration and preferences
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <SettingsIcon size={20} className="text-blue-600" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              System Settings
            </h2>
            <p className="text-sm text-gray-500">
              Curriculum Management System v2.4.1 Build 209
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <p className="text-sm font-medium text-gray-800">Academic Year</p>
              <p className="text-xs text-gray-500">Current academic year setting</p>
            </div>
            <span className="text-sm text-gray-700 font-semibold">2025-2026</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <p className="text-sm font-medium text-gray-800">System Mode</p>
              <p className="text-xs text-gray-500">Active / Maintenance mode</p>
            </div>
            <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-medium">
              Active
            </span>
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-medium text-gray-800">Institution</p>
              <p className="text-xs text-gray-500">SMS Account Fundamentals</p>
            </div>
            <span className="text-sm text-gray-700">SMS Account</span>
          </div>
        </div>
      </div>

      {/* Connected System URL config */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <Link2 size={20} className="text-blue-600" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Connected Systems
            </h2>
            <p className="text-sm text-gray-500">
              Configure the URL of partner SMS modules for two-way data sync
            </p>
          </div>
        </div>

        <div className="border border-gray-100 rounded-lg p-4 mb-3">
          <p className="text-sm font-medium text-gray-800 mb-1">Class Schedule System URL</p>
          <p className="text-xs text-gray-500 mb-3">
            Enter the base URL of the Class Schedule System. Used by the "Send Curriculum Data" and "Pull Schedules" buttons on the Dashboard.
            Must use <code className="font-mono">https://</code> — local or private network addresses are not supported.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={partnerUrlInput}
              onChange={(e) => { setPartnerUrlInput(e.target.value); setPartnerUrlError(""); }}
              onKeyDown={(e) => e.key === "Enter" && savePartnerUrl()}
              placeholder="https://class-scheduler.replit.app"
              className={`flex-1 text-sm border rounded-lg px-3 py-2 font-mono text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:border-transparent ${
                partnerUrlError
                  ? "border-red-400 focus:ring-red-400"
                  : "border-gray-200 focus:ring-blue-500"
              }`}
            />
            <button
              onClick={savePartnerUrl}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors flex-shrink-0"
            >
              {savedPartner ? (
                <>
                  <Check size={13} />
                  Saved
                </>
              ) : (
                <>
                  <Save size={13} />
                  Save
                </>
              )}
            </button>
          </div>
          {partnerUrlError && (
            <p className="text-xs text-red-500 mt-1.5">{partnerUrlError}</p>
          )}
          {partnerUrl ? (
            <p className="text-[11px] text-green-600 mt-2 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
              Active: <span className="font-mono ml-1">{partnerUrl}</span>
            </p>
          ) : (
            <p className="text-[11px] text-amber-600 mt-2">
              No URL configured — Send and Pull buttons on the Dashboard will be disabled until you save a URL here.
            </p>
          )}
        </div>

        <div className="border border-gray-100 rounded-lg p-4">
          <p className="text-sm font-medium text-gray-800 mb-1">Enrollment System URL</p>
          <p className="text-xs text-gray-500 mb-3">
            Enter the base URL of the Enrollment System. Used by the "Send Curriculum Data" and "Pull Enrollment Data" buttons on the Dashboard.
            Must use <code className="font-mono">https://</code> — local or private network addresses are not supported.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={enrollmentUrlInput}
              onChange={(e) => { setEnrollmentUrlInput(e.target.value); setEnrollmentUrlError(""); }}
              onKeyDown={(e) => e.key === "Enter" && saveEnrollmentUrl()}
              placeholder="https://enrollment-system.replit.app"
              className={`flex-1 text-sm border rounded-lg px-3 py-2 font-mono text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:border-transparent ${
                enrollmentUrlError
                  ? "border-red-400 focus:ring-red-400"
                  : "border-gray-200 focus:ring-blue-500"
              }`}
            />
            <button
              onClick={saveEnrollmentUrl}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors flex-shrink-0"
            >
              {savedEnrollment ? (
                <>
                  <Check size={13} />
                  Saved
                </>
              ) : (
                <>
                  <Save size={13} />
                  Save
                </>
              )}
            </button>
          </div>
          {enrollmentUrlError && (
            <p className="text-xs text-red-500 mt-1.5">{enrollmentUrlError}</p>
          )}
          {enrollmentUrl ? (
            <p className="text-[11px] text-green-600 mt-2 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
              Active: <span className="font-mono ml-1">{enrollmentUrl}</span>
            </p>
          ) : (
            <p className="text-[11px] text-amber-600 mt-2">
              No URL configured — Enrollment System Send and Pull buttons on the Dashboard will be disabled until you save a URL here.
            </p>
          )}
        </div>
      </div>

      {/* Integration section */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <Plug size={20} className="text-blue-600" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              API Integration
            </h2>
            <p className="text-sm text-gray-500">
              Public endpoints for cross-system integration with Class Schedule and other SMS modules
            </p>
          </div>
        </div>

        {/* Base URL */}
        <div className="mb-4">
          <p className="text-xs font-medium text-gray-600 mb-1.5">Public API Base URL</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 font-mono text-gray-800 truncate">
              {apiBase}
            </code>
            <button
              onClick={() => copyText(apiBase, setCopiedBase)}
              className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-lg text-xs text-gray-600 hover:bg-gray-50 transition-colors flex-shrink-0"
            >
              {copiedBase ? (
                <>
                  <Check size={13} className="text-green-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={13} />
                  Copy
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-gray-400 mt-1.5">
            CORS is open — the Class Schedule system can call these endpoints directly with no extra headers.
          </p>
        </div>

        {/* Incoming webhook */}
        <div className="mb-5 bg-green-50 border border-green-200 rounded-lg p-3">
          <p className="text-xs font-semibold text-green-800 mb-1">
            Incoming Webhook — Class Schedule system sends data here
          </p>
          <p className="text-[11px] text-green-700 mb-2">
            POST an array of schedule entries to this URL to send class timetable data to the CMS.
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold bg-green-100 text-green-800 px-1.5 py-0.5 rounded font-mono flex-shrink-0">
              POST
            </span>
            <code className="flex-1 text-xs bg-white border border-green-200 rounded px-2 py-1 font-mono text-gray-800 truncate">
              {webhookUrl}
            </code>
            <button
              onClick={() => copyText(webhookUrl, setCopiedWebhook)}
              className="flex items-center gap-1.5 px-2 py-1 border border-green-200 bg-white rounded text-xs text-gray-600 hover:bg-green-50 transition-colors flex-shrink-0"
            >
              {copiedWebhook ? (
                <>
                  <Check size={12} className="text-green-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={12} />
                  Copy
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-green-600 mt-2">
            Body format:{" "}
            <code className="bg-white px-1 rounded">
              {'{ "schedules": [{ "dayOfWeek": "Monday", "startTime": "07:00", "endTime": "08:30", "section": "BSIT-1A", ... }] }'}
            </code>
          </p>
        </div>

        {/* Endpoint table */}
        <div>
          <p className="text-xs font-medium text-gray-600 mb-2">All Available Endpoints</p>
          <div className="space-y-1">
            {API_ENDPOINTS.map((ep) => (
              <div
                key={ep.path + ep.method}
                className="flex items-start gap-3 py-2 border-b border-gray-50 last:border-0"
              >
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded font-mono flex-shrink-0 mt-0.5 ${METHOD_COLORS[ep.method] ?? "bg-gray-100 text-gray-700"}`}
                >
                  {ep.method}
                </span>
                <code className="text-xs text-gray-700 font-mono">{ep.path}</code>
                <span className="text-xs text-gray-400 ml-auto pl-2 text-right flex-shrink-0">{ep.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
        <Info size={16} className="text-blue-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-blue-700">
          This is the Curriculum module of the School Management System.
          Settings for other modules (Payment, Grade, Assessment, Enrollment,
          Clinic, HR, Class Schedule) are managed in their respective systems.
        </p>
      </div>
    </div>
  );
}
