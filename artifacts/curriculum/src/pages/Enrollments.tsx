import { useState, useMemo } from "react";
import { ClipboardList, Trash2, Inbox, Loader2 } from "lucide-react";
import {
  useListEnrollmentData,
  useDeleteEnrollmentData,
  useListPrograms,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

function DashCell({ value }: { value?: string | number | null }) {
  if (value == null || value === "") return <span className="text-gray-300">—</span>;
  return <>{value}</>;
}

export default function Enrollments() {
  const queryClient = useQueryClient();
  const [filterYear, setFilterYear] = useState<string>("");
  const [filterProgram, setFilterProgram] = useState<string>("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const { data: enrollments = [], isLoading } = useListEnrollmentData();
  const { data: programs = [] } = useListPrograms();
  const { mutateAsync: deleteEntry } = useDeleteEnrollmentData();

  const academicYears = useMemo(() => {
    const years = new Set<string>();
    enrollments.forEach((e) => { if (e.academicYear) years.add(e.academicYear); });
    return Array.from(years).sort();
  }, [enrollments]);

  const filtered = useMemo(() => {
    return enrollments.filter((e) => {
      if (filterYear && e.academicYear !== filterYear) return false;
      if (filterProgram) {
        const pid = parseInt(filterProgram, 10);
        if (e.programId !== pid) return false;
      }
      return true;
    });
  }, [enrollments, filterYear, filterProgram]);

  async function handleDelete(id: number) {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setDeletingId(id);
    setConfirmId(null);
    try {
      await deleteEntry({ id });
      await queryClient.invalidateQueries({ queryKey: ["/api/integrations/enrollment-data"] });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Enrollment Data</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Received from the Enrollment System
            {enrollments.length > 0 && (
              <span className="ml-2 bg-blue-50 text-blue-700 text-[11px] font-medium px-2 py-0.5 rounded-full border border-blue-100">
                {enrollments.length} total
              </span>
            )}
          </p>
        </div>
        <ClipboardList size={20} className="text-gray-300" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1 min-w-[140px]">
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

          <div className="flex flex-col gap-1 min-w-[200px]">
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

          {(filterYear || filterProgram) && (
            <button
              onClick={() => { setFilterYear(""); setFilterProgram(""); }}
              className="text-xs text-gray-500 hover:text-gray-800 underline underline-offset-2 pb-1.5"
            >
              Clear filters
            </button>
          )}
        </div>
        {(filterYear || filterProgram) && (
          <p className="text-[11px] text-gray-400 mt-2">
            Showing {filtered.length} of {enrollments.length} entries
          </p>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={20} className="animate-spin text-gray-400" />
            <span className="ml-2 text-sm text-gray-400">Loading enrollment data…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Inbox size={36} className="text-gray-300 mb-3" />
            <p className="text-sm font-medium text-gray-500 mb-1">
              {enrollments.length === 0 ? "No enrollment data received yet" : "No entries match the current filters"}
            </p>
            {enrollments.length === 0 && (
              <p className="text-xs text-gray-400 max-w-sm">
                Use the <strong>← Pull Enrollment Data</strong> button on the Dashboard, or wait for the
                Enrollment System to push data to{" "}
                <code className="bg-gray-100 px-1 rounded text-[11px]">
                  POST /api/integrations/enrollment-data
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
                  <th className="px-4 py-3 font-medium text-gray-500">Program</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Subject</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Section</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Students</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Acad. Year / Sem</th>
                  <th className="px-4 py-3 font-medium text-gray-500 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr
                    key={e.id}
                    className={`border-b border-gray-50 transition-colors ${
                      confirmId === e.id ? "bg-red-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <td className="px-4 py-2.5 text-gray-700 max-w-[140px] truncate">
                      <DashCell value={e.programName} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 max-w-[160px] truncate">
                      <DashCell value={e.subjectName} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      <DashCell value={e.section} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-800 font-medium">
                      <DashCell value={e.studentCount} />
                    </td>
                    <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">
                      {e.academicYear ?? "—"}{e.semester != null ? ` · Sem ${e.semester}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {confirmId === e.id ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-[11px] text-red-600 font-medium">Delete?</span>
                          <button
                            onClick={() => handleDelete(e.id)}
                            disabled={deletingId === e.id}
                            className="text-[11px] font-semibold text-white bg-red-500 hover:bg-red-600 px-2 py-0.5 rounded transition-colors"
                          >
                            {deletingId === e.id ? "…" : "Yes"}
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
                          onClick={() => handleDelete(e.id)}
                          disabled={deletingId === e.id}
                          title="Delete this enrollment entry"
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
