import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  BookCopy,
  Calendar,
  Library,
  Users,
  BarChart3,
  Bell,
  ArrowLeftRight,
} from "lucide-react";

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

interface ExchangeRequest {
  id: number;
  direction: "incoming" | "outgoing";
  status: "pending" | "approved" | "rejected";
}

export default function Dashboard() {
  const [pendingCount, setPendingCount] = useState(0);

  const fetchPendingCount = useCallback(async () => {
    try {
      const res = await fetch(`${window.location.origin}/api/integrations/exchange-requests`);
      if (!res.ok) return;
      const data = await res.json() as ExchangeRequest[];
      const count = data.filter((r) => r.direction === "incoming" && r.status === "pending").length;
      setPendingCount(count);
    } catch {
    }
  }, []);

  useEffect(() => {
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 30000);
    return () => clearInterval(interval);
  }, [fetchPendingCount]);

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

      {/* Pending integrations alert — shown only when there are incoming requests awaiting approval */}
      {pendingCount > 0 && (
        <Link href="/integrations">
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center gap-3 hover:bg-amber-100 transition-colors cursor-pointer">
            <Bell size={15} className="text-amber-500 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-800">
                {pendingCount} incoming integration request{pendingCount === 1 ? "" : "s"} awaiting approval
              </p>
              <p className="text-xs text-amber-600">Go to Integrations to review and approve or reject.</p>
            </div>
            <ArrowLeftRight size={14} className="text-amber-500 flex-shrink-0" />
          </div>
        </Link>
      )}
    </div>
  );
}
