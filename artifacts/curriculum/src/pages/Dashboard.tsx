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
  ArrowLeftRight,
} from "lucide-react";
import { useGetDashboardSummary } from "@workspace/api-client-react";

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

export default function Dashboard() {
  const { data: summary } = useGetDashboardSummary();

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

      {/* Partner Integrations shortcut */}
      <Link href="/integrations">
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex items-center gap-3 hover:shadow-md transition-shadow cursor-pointer group">
          <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-100 transition-colors">
            <ArrowLeftRight size={16} className="text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-800">Partner System Integrations</p>
            <p className="text-xs text-gray-500">
              Manage data exchange requests with Class Schedule and Enrollment systems.
            </p>
          </div>
          <span className="text-[11px] text-blue-600 font-medium flex-shrink-0 group-hover:underline">
            Open →
          </span>
        </div>
      </Link>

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
