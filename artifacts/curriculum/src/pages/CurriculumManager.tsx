import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, ChevronDown } from "lucide-react";
import {
  useListPrograms,
  useListSubjects,
  useListCurriculumEntries,
  useCreateCurriculumEntry,
  useUpdateCurriculumEntry,
  useDeleteCurriculumEntry,
  getListCurriculumEntriesQueryKey,
} from "@workspace/api-client-react";
import type { CurriculumEntryWithDetails } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface EntryForm {
  subjectId: number | null;
  year: number;
  semester: number;
  prerequisiteSubjectId: number | null;
}

const defaultForm: EntryForm = {
  subjectId: null,
  year: 1,
  semester: 1,
  prerequisiteSubjectId: null,
};

export default function CurriculumManager() {
  const queryClient = useQueryClient();
  const { data: programs = [] } = useListPrograms();
  const { data: subjects = [] } = useListSubjects();
  const [selectedProgramId, setSelectedProgramId] = useState<number | "">("");
  const [filterYear, setFilterYear] = useState<number | "">("");
  const [filterSemester, setFilterSemester] = useState<number | "">("");
  const [showModal, setShowModal] = useState(false);
  const [editEntry, setEditEntry] = useState<CurriculumEntryWithDetails | null>(null);
  const [form, setForm] = useState<EntryForm>(defaultForm);

  const queryParams = useMemo(() => {
    const p: Record<string, number> = {};
    if (selectedProgramId !== "") p.programId = selectedProgramId;
    if (filterYear !== "") p.year = filterYear;
    if (filterSemester !== "") p.semester = filterSemester;
    return p;
  }, [selectedProgramId, filterYear, filterSemester]);

  const { data: entries = [], isLoading } = useListCurriculumEntries(
    queryParams,
    {
      query: {
        enabled: selectedProgramId !== "",
        queryKey: getListCurriculumEntriesQueryKey(queryParams),
      },
    },
  );

  const createEntry = useCreateCurriculumEntry();
  const updateEntry = useUpdateCurriculumEntry();
  const deleteEntry = useDeleteCurriculumEntry();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListCurriculumEntriesQueryKey() });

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

  const openCreate = () => {
    setEditEntry(null);
    setForm({ ...defaultForm, year: filterYear || 1, semester: filterSemester || 1 });
    setShowModal(true);
  };

  const openEdit = (e: CurriculumEntryWithDetails) => {
    setEditEntry(e);
    setForm({
      subjectId: e.subjectId,
      year: e.year,
      semester: e.semester,
      prerequisiteSubjectId: e.prerequisiteSubjectId ?? null,
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.subjectId || !selectedProgramId) return;
    if (editEntry) {
      await updateEntry.mutateAsync({
        id: editEntry.id,
        data: {
          year: form.year,
          semester: form.semester,
          prerequisiteSubjectId: form.prerequisiteSubjectId,
        },
      });
    } else {
      await createEntry.mutateAsync({
        data: {
          programId: selectedProgramId as number,
          subjectId: form.subjectId,
          year: form.year,
          semester: form.semester,
          prerequisiteSubjectId: form.prerequisiteSubjectId,
        },
      });
    }
    invalidate();
    setShowModal(false);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Remove this subject from the curriculum?")) return;
    await deleteEntry.mutateAsync({ id });
    invalidate();
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Curriculum Manager</h1>
        <p className="text-gray-500 text-sm mt-1">
          Assign subjects to programs by year and semester
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex gap-4 items-end flex-wrap">
        <div className="flex-1 min-w-48">
          <label className="block text-xs font-medium text-gray-600 mb-1.5">
            Program
          </label>
          <div className="relative">
            <select
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
              value={selectedProgramId}
              onChange={(e) =>
                setSelectedProgramId(e.target.value ? parseInt(e.target.value) : "")
              }
            >
              <option value="">Select Program...</option>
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
        <div className="w-36">
          <label className="block text-xs font-medium text-gray-600 mb-1.5">
            Year
          </label>
          <div className="relative">
            <select
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
              value={filterYear}
              onChange={(e) =>
                setFilterYear(e.target.value ? parseInt(e.target.value) : "")
              }
            >
              <option value="">All Years</option>
              {[1, 2, 3, 4].map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
          </div>
        </div>
        <div className="w-40">
          <label className="block text-xs font-medium text-gray-600 mb-1.5">
            Semester
          </label>
          <div className="relative">
            <select
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
              value={filterSemester}
              onChange={(e) =>
                setFilterSemester(e.target.value ? parseInt(e.target.value) : "")
              }
            >
              <option value="">All Semesters</option>
              <option value="1">1st Semester</option>
              <option value="2">2nd Semester</option>
              <option value="3">Summer</option>
            </select>
            <ChevronDown
              size={14}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
          </div>
        </div>
        {selectedProgramId && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0"
          >
            <Plus size={16} />
            Add Subject
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : entries.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          {selectedProgramId
            ? "No subjects assigned to this curriculum yet."
            : "Select a program to view its curriculum."}
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([groupKey, groupEntries]) => (
            <div key={groupKey}>
              <div className="flex items-center gap-3 mb-3">
                <h2 className="text-sm font-bold text-gray-800">{groupKey}</h2>
                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                  {groupEntries.length} subjects
                </span>
                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                  {groupEntries.reduce((sum, e) => sum + e.subject.units, 0)} units
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {groupEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-white border-l-4 border-blue-500 border border-gray-200 rounded-lg p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-gray-900">
                          {entry.subject.code}
                        </p>
                        <p className="text-gray-600 text-xs mt-0.5 truncate">
                          {entry.subject.name}
                        </p>
                        <p className="text-gray-400 text-xs mt-1">
                          {entry.subject.units} units
                        </p>
                        {entry.prerequisiteSubject && (
                          <p className="text-xs text-gray-500 mt-1">
                            Prereqs:{" "}
                            <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded text-[11px]">
                              {entry.prerequisiteSubject.code}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="flex gap-1 ml-2 flex-shrink-0">
                        <button
                          onClick={() => openEdit(entry)}
                          className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(entry.id)}
                          className="p-1 hover:bg-red-50 rounded text-gray-400 hover:text-red-500"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              {editEntry ? "Edit Curriculum Entry" : "Add Subject to Curriculum"}
            </h2>
            <div className="space-y-3">
              {!editEntry && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Subject
                  </label>
                  <select
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.subjectId ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        subjectId: e.target.value ? parseInt(e.target.value) : null,
                      })
                    }
                  >
                    <option value="">Select subject...</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Year
                  </label>
                  <select
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.year}
                    onChange={(e) =>
                      setForm({ ...form, year: parseInt(e.target.value) })
                    }
                  >
                    {[1, 2, 3, 4].map((y) => (
                      <option key={y} value={y}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Semester
                  </label>
                  <select
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.semester}
                    onChange={(e) =>
                      setForm({ ...form, semester: parseInt(e.target.value) })
                    }
                  >
                    <option value={1}>1st Semester</option>
                    <option value={2}>2nd Semester</option>
                    <option value={3}>Summer</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Prerequisite (optional)
                </label>
                <select
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.prerequisiteSubjectId ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      prerequisiteSubjectId: e.target.value
                        ? parseInt(e.target.value)
                        : null,
                    })
                  }
                >
                  <option value="">None</option>
                  {subjects
                    .filter((s) => s.id !== form.subjectId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
              >
                {editEntry ? "Save Changes" : "Add to Curriculum"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
