import { useState, useMemo } from "react";
import { CalendarDays, Trash2, Inbox, Loader2 } from "lucide-react";
import {
  useListClassSchedules,
  useDeleteClassSchedule,
  useListPrograms,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function DashCell({ value }: { value?: string | null }) {
  if (!value) return <span className="text-gray-300">—</span>;
  return <>{value}</>;
}

export default function Schedules() {
  const queryClient = useQueryClient();
  const [filterDay, setFilterDay] = useState<string>("");
  const [filterYear, setFilterYear] = useState<string>("");
  const [filterProgram, setFilterProgram] = useState<string>("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const { data: schedules = [], isLoading } = useListClassSchedules();
  const { data: programs = [] } = useListPrograms();
  const { mutateAsync: deleteSchedule } = useDeleteClassSchedule();

  const academicYears = useMemo(() => {
    const years = new Set<string>();
    schedules.forEach((s) => { if (s.academicYear) years.add(s.academicYear); });
    return Array.from(years).sort();
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    return schedules
      .filter((s) => {
        if (filterDay && s.dayOfWeek !== filterDay) return false;
        if (filterYear && s.academicYear !== filterYear) return false;
        if (filterProgram) {
          const pid = parseInt(filterProgram, 10);
          if (s.programId !== pid) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = DAY_ORDER.indexOf(a.dayOfWeek);
        const db = DAY_ORDER.indexOf(b.dayOfWeek);
        if (da !== db) return da - db;
        return a.startTime.localeCompare(b.startTime);
      });
  }, [schedules, filterDay, filterYear, filterProgram]);

  async function handleDelete(id: number) {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setDeletingId(id);
    setConfirmId(null);
    try {
      await deleteSchedule({ id });
      await queryClient.invalidateQueries({ queryKey: ["/api/integrations/class-schedule"] });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Class Schedules</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Received from the Class Schedule system
            {schedules.length > 0 && (
              <span className="ml-2 bg-blue-50 text-blue-700 text-[11px] font-medium px-2 py-0.5 rounded-full border border-blue-100">
                {schedules.length} total
              </span>
            )}
          </p>
        </div>
        <CalendarDays size={20} className="text-gray-300" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <div className="flex flex-wrap gap-3 items-end">
          {/* Day filter */}
          <div className="flex flex-col gap-1 min-w-[130px]">
            <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
              Day of Week
            </label>
            <select
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All days</option>
              {DAY_ORDER.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Academic year filter */}
          <div className="flex flex-col gap-1 min-w-[130px]">
            <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
              Academic Year
            </label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All years</option>
              {academicYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Program filter */}
          <div className="flex flex-col gap-1 min-w-[180px]">
            <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
              Program
            </label>
            <select
              value={filterProgram}
              onChange={(e) => setFilterProgram(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All programs</option>
              {programs.map((p) => (
                <option key={p.id} value={String(p.id)}>{p.code} — {p.name}</option>
              ))}
            </select>
          </div>

          {/* Active filter count / clear */}
          {(filterDay || filterYear || filterProgram) && (
            <button
              onClick={() => { setFilterDay(""); setFilterYear(""); setFilterProgram(""); }}
              className="text-xs text-gray-500 hover:text-gray-800 underline underline-offset-2 pb-1.5"
            >
              Clear filters
            </button>
          )}
        </div>
        {(filterDay || filterYear || filterProgram) && (
          <p className="text-[11px] text-gray-400 mt-2">
            Showing {filteredSchedules.length} of {schedules.length} schedules
          </p>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={20} className="animate-spin text-gray-400" />
            <span className="ml-2 text-sm text-gray-400">Loading schedules…</span>
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Inbox size={36} className="text-gray-300 mb-3" />
            <p className="text-sm font-medium text-gray-500 mb-1">
              {schedules.length === 0 ? "No schedule data received yet" : "No schedules match the current filters"}
            </p>
            {schedules.length === 0 && (
              <p className="text-xs text-gray-400 max-w-sm">
                Use the{" "}
                <strong>← Pull Schedules</strong> button on the Dashboard, or wait for the Class
                Schedule system to push data to{" "}
                <code className="bg-gray-100 px-1 rounded text-[11px]">
                  POST /api/integrations/class-schedule
                </code>
                .
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-left">
                  <th className="px-4 py-3 font-medium text-gray-500">Day</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Time</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Subject</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Program</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Section</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Room</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Teacher</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Year / Sem</th>
                  <th className="px-4 py-3 font-medium text-gray-500 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSchedules.map((s) => (
                  <tr
                    key={s.id}
                    className={`border-b border-gray-50 transition-colors ${
                      confirmId === s.id ? "bg-red-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <td className="px-4 py-2.5 font-medium text-gray-800">{s.dayOfWeek}</td>
                    <td className="px-4 py-2.5 text-gray-600 font-mono whitespace-nowrap">
                      {s.startTime} – {s.endTime}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 max-w-[160px] truncate">
                      <DashCell value={s.subjectName} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 max-w-[120px] truncate">
                      <DashCell value={s.programName} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      <DashCell value={s.section} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      <DashCell value={s.room} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 max-w-[140px] truncate">
                      <DashCell value={s.teacherName} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">
                      {s.academicYear ?? "—"}{s.semester != null ? ` · Sem ${s.semester}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {confirmId === s.id ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-[11px] text-red-600 font-medium">Delete?</span>
                          <button
                            onClick={() => handleDelete(s.id)}
                            disabled={deletingId === s.id}
                            className="text-[11px] font-semibold text-white bg-red-500 hover:bg-red-600 px-2 py-0.5 rounded transition-colors"
                          >
                            {deletingId === s.id ? "…" : "Yes"}
                          </button>
                          <button
                            onClick={() => setConfirmId(null)}
                            className="text-[11px] font-medium text-gray-500 hover:text-gray-700"
                          >
                            No
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleDelete(s.id)}
                          disabled={deletingId === s.id}
                          title="Delete this schedule entry"
                          className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
