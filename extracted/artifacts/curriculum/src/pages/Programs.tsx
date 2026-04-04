import { useState } from "react";
import { GraduationCap, Plus, MoreVertical, Pencil, Trash2 } from "lucide-react";
import {
  useListPrograms,
  useListCurriculumEntries,
  useCreateProgram,
  useUpdateProgram,
  useDeleteProgram,
  getListProgramsQueryKey,
} from "@workspace/api-client-react";
import type { Program } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface ProgramForm {
  code: string;
  name: string;
  college: string;
  years: number;
}

const defaultForm: ProgramForm = {
  code: "",
  name: "",
  college: "",
  years: 4,
};

export default function Programs() {
  const queryClient = useQueryClient();
  const { data: programs = [], isLoading } = useListPrograms();
  const { data: curriculumEntries = [] } = useListCurriculumEntries();

  const subjectCountByProgram = curriculumEntries.reduce<Record<number, number>>(
    (acc, entry) => {
      acc[entry.programId] = (acc[entry.programId] ?? 0) + 1;
      return acc;
    },
    {}
  );

  const createProgram = useCreateProgram();
  const updateProgram = useUpdateProgram();
  const deleteProgram = useDeleteProgram();

  const [showModal, setShowModal] = useState(false);
  const [editProgram, setEditProgram] = useState<Program | null>(null);
  const [form, setForm] = useState<ProgramForm>(defaultForm);
  const [openMenu, setOpenMenu] = useState<number | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListProgramsQueryKey() });

  const openCreate = () => {
    setEditProgram(null);
    setForm(defaultForm);
    setShowModal(true);
  };

  const openEdit = (p: Program) => {
    setEditProgram(p);
    setForm({ code: p.code, name: p.name, college: p.college, years: p.years });
    setShowModal(true);
    setOpenMenu(null);
  };

  const handleSubmit = async () => {
    if (!form.code || !form.name || !form.college) return;
    if (editProgram) {
      await updateProgram.mutateAsync({
        id: editProgram.id,
        data: form,
      });
    } else {
      await createProgram.mutateAsync({ data: form });
    }
    invalidate();
    setShowModal(false);
  };

  const handleDelete = async (id: number) => {
    await deleteProgram.mutateAsync({ id });
    invalidate();
    setOpenMenu(null);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Programs</h1>
          <p className="text-gray-500 text-sm mt-1">
            Manage academic programs and courses
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus size={16} />
          Add Program
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {programs.map((prog) => (
            <div
              key={prog.id}
              className="bg-white border border-gray-200 rounded-lg p-5 relative"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                  <GraduationCap size={20} className="text-blue-500" />
                </div>
                <div className="relative">
                  <button
                    onClick={() =>
                      setOpenMenu(openMenu === prog.id ? null : prog.id)
                    }
                    className="p-1 hover:bg-gray-100 rounded-md"
                  >
                    <MoreVertical size={16} className="text-gray-400" />
                  </button>
                  {openMenu === prog.id && (
                    <div className="absolute right-0 top-7 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-[120px]">
                      <button
                        onClick={() => openEdit(prog)}
                        className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 w-full text-left"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(prog.id)}
                        className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 text-red-600 w-full text-left"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <h3 className="font-bold text-gray-900 text-lg">{prog.code}</h3>
              <p className="text-gray-600 text-sm">{prog.name}</p>
              <p className="text-gray-400 text-xs mb-4">{prog.college}</p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                  {prog.years} years
                </span>
                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
                  {subjectCountByProgram[prog.id] ?? 0} subjects
                </span>
                {prog.active && (
                  <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full border border-green-200">
                    active
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {programs.length === 0 && !isLoading && (
        <div className="text-center py-12 text-gray-400">
          No programs found. Add your first program.
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              {editProgram ? "Edit Program" : "Add Program"}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Program Code
                </label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g. BSIT"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Program Name
                </label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. BS Information Technology"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  College
                </label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.college}
                  onChange={(e) =>
                    setForm({ ...form, college: e.target.value })
                  }
                  placeholder="e.g. College of Computer Studies"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Duration (Years)
                </label>
                <input
                  type="number"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.years}
                  onChange={(e) =>
                    setForm({ ...form, years: parseInt(e.target.value) || 4 })
                  }
                />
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
                {editProgram ? "Save Changes" : "Add Program"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
