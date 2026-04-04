import { useState } from "react";
import { Settings as SettingsIcon, Info, Copy, Check, Plug } from "lucide-react";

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
    desc: "Send schedule data to CMS (Class Schedule system uses this)",
  },
  {
    method: "DELETE",
    path: "/api/integrations/class-schedule/:id",
    desc: "Remove a class schedule entry by ID",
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

  const apiBase = getApiBaseUrl();
  const webhookUrl = `${apiBase}/integrations/class-schedule`;

  const copyText = (
    text: string,
    setter: (v: boolean) => void,
  ) => {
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
              <p className="text-sm font-medium text-gray-800">
                Academic Year
              </p>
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
            Incoming Webhook — Send your schedule data here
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
              {"{ \"schedules\": [{ \"dayOfWeek\": \"Monday\", \"startTime\": \"07:00\", \"endTime\": \"08:30\", \"section\": \"BSIT-1A\", ... }] }"}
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
