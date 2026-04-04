import { useState, useMemo } from "react";
import { Printer, ChevronDown } from "lucide-react";
import {
  useListPrograms,
  useListCurriculumEntries,
} from "@workspace/api-client-react";
import type { CurriculumEntryWithDetails } from "@workspace/api-client-react";

export default function Reports() {
  const { data: programs = [] } = useListPrograms();
  const [selectedProgramId, setSelectedProgramId] = useState<number | "">("");

  const { data: entries = [], isLoading } = useListCurriculumEntries(
    selectedProgramId ? { programId: selectedProgramId as number } : undefined,
  );

  const selectedProgram = programs.find((p) => p.id === selectedProgramId);

  const grouped = useMemo(() => {
    const map: Record<string, CurriculumEntryWithDetails[]> = {};
    entries.forEach((e) => {
      const key = `Year ${e.year} — ${e.semester === 1 ? "1st" : e.semester === 2 ? "2nd" : "Summer"} Semester`;
      if (!map[key]) map[key] = [];
      map[key].push(e);
    });
    return map;
  }, [entries]);

  const totalUnits = entries.reduce((sum, e) => sum + e.subject.units, 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Curriculum Reports
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Generate and print curriculum reports per program
          </p>
        </div>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
        >
          <Printer size={16} />
          Print Report
        </button>
      </div>

      {/* Program Selector */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex items-center gap-4">
        <label className="text-sm font-medium text-gray-700 flex-shrink-0">
          Select Program
        </label>
        <div className="relative flex-1 max-w-xs">
          <select
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
            value={selectedProgramId}
            onChange={(e) =>
              setSelectedProgramId(
                e.target.value ? parseInt(e.target.value) : "",
              )
            }
          >
            <option value="">Select program...</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} - {p.name}
              </option>
            ))}
          </select>
          <ChevronDown
            size={14}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
          />
        </div>
      </div>

      {!selectedProgramId ? (
        <div className="text-center py-16 text-gray-400">
          Select a program to generate its curriculum report.
        </div>
      ) : isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          {/* Report Header */}
          <div className="flex items-start gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
              <span className="text-blue-600 text-xs font-bold">
                {selectedProgram?.code?.[0] ?? "P"}
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-blue-800">
                {selectedProgram?.code} - {selectedProgram?.name}
              </h2>
              <p className="text-sm text-gray-500">
                {selectedProgram?.college} · {entries.length} subjects ·{" "}
                {totalUnits} total units · {selectedProgram?.years} years
              </p>
            </div>
          </div>

          {/* Grouped by Year/Semester */}
          <div className="space-y-6">
            {Object.entries(grouped).map(([groupKey, groupEntries]) => {
              const groupUnits = groupEntries.reduce(
                (sum, e) => sum + e.subject.units,
                0,
              );
              return (
                <div key={groupKey}>
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="text-sm font-bold text-gray-800">
                      {groupKey}
                    </h3>
                    <span className="text-xs text-gray-500">
                      ({groupUnits} units)
                    </span>
                  </div>
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left pb-2 text-xs font-semibold text-gray-500">
                          Code
                        </th>
                        <th className="text-left pb-2 text-xs font-semibold text-gray-500">
                          Subject Name
                        </th>
                        <th className="text-left pb-2 text-xs font-semibold text-gray-500">
                          Units
                        </th>
                        <th className="text-left pb-2 text-xs font-semibold text-gray-500">
                          Prerequisites
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupEntries.map((entry) => (
                        <tr
                          key={entry.id}
                          className="border-b border-gray-50 hover:bg-gray-50"
                        >
                          <td className="py-2.5 pr-4 font-semibold text-sm text-gray-900">
                            {entry.subject.code}
                          </td>
                          <td className="py-2.5 pr-4 text-sm text-gray-700">
                            {entry.subject.name}
                          </td>
                          <td className="py-2.5 pr-4 text-sm text-gray-700">
                            {entry.subject.units}
                          </td>
                          <td className="py-2.5 text-sm text-gray-500">
                            {entry.prerequisiteSubject
                              ? entry.prerequisiteSubject.code
                              : "None"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
