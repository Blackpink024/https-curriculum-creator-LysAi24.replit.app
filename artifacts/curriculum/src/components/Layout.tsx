import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  BookOpen,
  BookCopy,
  GraduationCap,
  Library,
  Users,
  BarChart3,
  Settings,
  CalendarDays,
  ClipboardList,
  ArrowLeftRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/" },
  { label: "Schedules", icon: CalendarDays, href: "/schedules" },
  { label: "Enrollments", icon: ClipboardList, href: "/enrollments" },
  { label: "Integrations", icon: ArrowLeftRight, href: "/integrations" },
  { label: "Curriculum", icon: BookOpen, href: "/curriculum" },
  { label: "Subjects", icon: BookCopy, href: "/subjects" },
  { label: "Programs", icon: GraduationCap, href: "/programs" },
  { label: "Learning Materials", icon: Library, href: "/learning-materials" },
  { label: "Teacher Assignment", icon: Users, href: "/teacher-assignment" },
  { label: "Reports", icon: BarChart3, href: "/reports" },
  { label: "Settings", icon: Settings, href: "/settings" },
];

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const dateStr = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f5f7fa]">
      {/* Sidebar */}
      <aside className="w-44 flex-shrink-0 flex flex-col h-full" style={{ backgroundColor: "#1d4ed8" }}>
        {/* Logo */}
        <div className="px-4 pt-5 pb-4 border-b border-blue-600">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 rounded-md bg-white/20 flex items-center justify-center">
              <BookOpen size={14} className="text-white" />
            </div>
            <span className="text-white font-bold text-sm leading-tight">
              Curriculum System
            </span>
          </div>
          <p className="text-blue-200 text-[10px] leading-tight ml-9">
            SMS ACCOUNT
            <br />
            FUNDAMENTALS
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? location === "/"
                : location.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-md cursor-pointer transition-colors text-sm",
                    isActive
                      ? "bg-blue-700 text-white"
                      : "text-blue-100 hover:bg-blue-600 hover:text-white",
                  )}
                >
                  <Icon size={16} />
                  <span className="font-medium text-[13px]">{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Version */}
        <div className="px-4 py-3 border-t border-blue-600">
          <p className="text-blue-300 text-[10px]">v2.4.1 Build 209</p>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-6 flex-shrink-0">
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <span>Overview</span>
            <span className="mx-1">›</span>
            <span className="text-gray-800 font-medium">
              {navItems.find((n) =>
                n.href === "/"
                  ? location === "/"
                  : location.startsWith(n.href),
              )?.label ?? "Dashboard"}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">
              {dateStr} • {timeStr}
            </span>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">
                E
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-gray-800">
                  EDISAN J - 3229
                </p>
                <p className="text-[10px] text-gray-500">Super Admin</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">{children}</main>

        {/* Footer */}
        <footer className="h-8 bg-white border-t border-gray-200 flex items-center justify-center flex-shrink-0">
          <p className="text-xs text-gray-400">
            Curriculum Management System © 2026 All Rights Reserved
          </p>
        </footer>
      </div>
    </div>
  );
}
