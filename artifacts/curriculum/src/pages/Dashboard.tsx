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
} from "lucide-react";
import {
  useGetDashboardSummary,
  useListClassSchedules,
} from "@workspace/api-client-react";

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

const connectedSystems = [
  {
    name: "Class Schedule System",
    desc: "Manages class timetables, room assignments, and schedule conflicts across programs.",
    url: "https://class-scheduler--mtex2771.replit.app",
    placeholder: false,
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

export default function Dashboard() {
  const { data: summary } = useGetDashboardSummary();
  const { data: schedules, isLoading: schedulesLoading } =
    useListClassSchedules({});

  const sortedSchedules = schedules ? [...schedules].sort(sortByDay) : [];

  return (
    <div className="max-w-5xl mx-auto">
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
        <div className="grid grid-cols-2 gap-4">
          {connectedSystems.map((sys) => (
            <div
              key={sys.name}
              className="bg-white border border-gray-200 rounded-lg p-5 flex items-start justify-between gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <ExternalLink size={14} className="text-blue-500 flex-shrink-0" />
                  <h3 className="text-sm font-semibold text-gray-900">{sys.name}</h3>
                  {sys.placeholder && (
                    <span className="text-[10px] bg-yellow-50 text-yellow-700 border border-yellow-200 px-1.5 py-0.5 rounded-full">
                      URL pending
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mb-3">{sys.desc}</p>
                {sys.url ? (
                  <p className="text-[11px] text-gray-400 font-mono truncate">{sys.url}</p>
                ) : (
                  <p className="text-[11px] text-gray-400 italic">
                    Awaiting deployment link from the Class Schedule team
                  </p>
                )}
              </div>
              {sys.url ? (
                <a
                  href={sys.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Open
                </a>
              ) : (
                <button
                  disabled
                  className="flex-shrink-0 px-3 py-1.5 bg-gray-100 text-gray-400 text-xs font-medium rounded-lg cursor-not-allowed"
                >
                  Open
                </button>
              )}
            </div>
          ))}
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
              Once the Class Schedule system sends timetable data to{" "}
              <code className="bg-gray-100 px-1 rounded text-[11px]">
                POST /api/integrations/class-schedule
              </code>
              , it will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-left">
                  <th className="px-4 py-2.5 font-medium text-gray-500">Day</th>
                  <th className="px-4 py-2.5 font-medium text-gray-500">Time</th>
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
