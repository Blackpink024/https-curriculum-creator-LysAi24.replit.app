import { useState } from "react";
import { Search, Plus, MoreVertical, Pencil, Trash2 } from "lucide-react";
import {
  useListSubjects,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import type { Subject } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface SubjectForm {
  code: string;
  name: string;
  description: string;
  units: number;
  type: string;
  lectureHours: number;
  labHours: number;
}

const defaultForm: SubjectForm = {
  code: "",
  name: "",
  description: "",
  units: 3,
  type: "major",
  lectureHours: 3,
  labHours: 0,
};

export default function Subjects() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editSubject, setEditSubject] = useState<Subject | null>(null);
  const [form, setForm] = useState<SubjectForm>(defaultForm);
  const [openMenu, setOpenMenu] = useState<number | null>(null);

  const { data: subjects = [], isLoading } = useListSubjects(
    search ? { search } : undefined,
  );

  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const deleteSubject = useDeleteSubject();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });

  const openCreate = () => {
    setEditSubject(null);
    setForm(defaultForm);
    setShowModal(true);
  };

  const openEdit = (s: Subject) => {
    setEditSubject(s);
    setForm({
      code: s.code,
      name: s.name,
      description: s.description,
      units: s.units,
      type: s.type,
      lectureHours: s.lectureHours,
      labHours: s.labHours,
    });
    setShowModal(true);
    setOpenMenu(null);
  };

  const handleSubmit = async () => {
    if (!form.code || !form.name) return;
    if (editSubject) {
      await updateSubject.mutateAsync({ id: editSubject.id, data: form });
    } else {
      await createSubject.mutateAsync({ data: form });
    }
    invalidate();
    setShowModal(false);
  };

  const handleDelete = async (id: number) => {
    await deleteSubject.mutateAsync({ id });
    invalidate();
    setOpenMenu(null);
  };

  const filtered = subjects.filter(
    (s) =>
      search === "" ||
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Subjects</h1>
          <p className="text-gray-500 text-sm mt-1">
            Manage all subjects in the system
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus size={16} />
          Add Subject
        </button>
      </div>

      {/* Search bar */}
      <div className="relative mb-5">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="search"
          className="w-full border border-gray-200 rounded-lg pl-9 pr-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Search by name or code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Code
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Name
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Units
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Type
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Hours (Lec/Lab)
              </th>
              <th className="w-12"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-gray-400">
                  Loading...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-gray-400">
                  No subjects found.
                </td>
              </tr>
            ) : (
              filtered.map((subject) => (
                <tr
                  key={subject.id}
                  className="border-b border-gray-50 hover:bg-gray-50"
                >
                  <td className="py-3 px-4 font-semibold text-sm text-gray-900">
                    {subject.code}
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-700">
                    {subject.name}
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-700">
                    {subject.units}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        subject.type === "elective"
                          ? "bg-orange-100 text-orange-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {subject.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-700">
                    {subject.lectureHours} / {subject.labHours}
                  </td>
                  <td className="py-3 px-4">
                    <div className="relative">
                      <button
                        onClick={() =>
                          setOpenMenu(
                            openMenu === subject.id ? null : subject.id,
                          )
                        }
                        className="p-1 hover:bg-gray-100 rounded-md"
                      >
                        <MoreVertical size={16} className="text-gray-400" />
                      </button>
                      {openMenu === subject.id && (
                        <div className="absolute right-0 top-7 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-[120px]">
                          <button
                            onClick={() => openEdit(subject)}
                            className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 w-full text-left"
                          >
                            <Pencil size={13} /> Edit
                          </button>
                          <button
                            onClick={() => handleDelete(subject.id)}
                            className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 text-red-600 w-full text-left"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              {editSubject ? "Edit Subject" : "Add Subject"}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Subject Code
                </label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g. IT101"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Subject Name
                </label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Introduction to Computing"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Description
                </label>
                <textarea
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  rows={2}
                  placeholder="Subject description..."
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Units
                  </label>
                  <input
                    type="number"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.units}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        units: parseInt(e.target.value) || 3,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Lec Hours
                  </label>
                  <input
                    type="number"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.lectureHours}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lectureHours: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Lab Hours
                  </label>
                  <input
                    type="number"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.labHours}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        labHours: parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Type
                </label>
                <select
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="major">Major</option>
                  <option value="elective">Elective</option>
                  <option value="general">General Education</option>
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
                {editSubject ? "Save Changes" : "Add Subject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
