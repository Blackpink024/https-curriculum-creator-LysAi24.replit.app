import { useState } from "react";
import { Search } from "lucide-react";
import {
  useListSubjects,
  useListCurriculumEntries,
} from "@workspace/api-client-react";

export default function LearningMaterials() {
  const [search, setSearch] = useState("");

  const { data: subjects = [], isLoading } = useListSubjects();
  const { data: curriculumEntries = [] } = useListCurriculumEntries();

  const filtered = subjects.filter(
    (s) =>
      search === "" ||
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase()),
  );

  const getSubjectCurriculumInfo = (subjectId: number) => {
    const entry = curriculumEntries.find((e) => e.subjectId === subjectId);
    if (!entry) return null;
    return {
      year: entry.year,
      semester: entry.semester,
      prereq: entry.prerequisiteSubject,
    };
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Subject Search</h1>
        <p className="text-gray-500 text-sm mt-1">
          Search and explore all available subjects
        </p>
      </div>

      {/* Search bar */}
      <div className="relative mb-6">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="search"
          className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-3 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Search subjects by name or code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {filtered.map((subject) => {
            const currInfo = getSubjectCurriculumInfo(subject.id);
            return (
              <div
                key={subject.id}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-2">
                  <p className="font-bold text-gray-900 text-sm">
                    {subject.code}
                  </p>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      subject.type === "elective"
                        ? "bg-orange-100 text-orange-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {subject.type}
                  </span>
                </div>
                <p className="text-gray-700 text-sm font-medium mb-1">
                  {subject.name}
                </p>
                {subject.description && (
                  <p className="text-gray-500 text-xs mb-3 line-clamp-2">
                    {subject.description}
                  </p>
                )}
                <div className="flex items-center gap-2 flex-wrap text-xs text-gray-500 mb-2">
                  <span>{subject.units} units</span>
                  {subject.lectureHours > 0 && (
                    <span>{subject.lectureHours} lec hrs</span>
                  )}
                  {subject.labHours > 0 && (
                    <span>{subject.labHours} lab hrs</span>
                  )}
                </div>
                {currInfo && (
                  <div className="text-xs text-gray-400">
                    Year {currInfo.year},{" "}
                    {currInfo.semester === 1
                      ? "1st"
                      : currInfo.semester === 2
                        ? "2nd"
                        : "Summer"}{" "}
                    Semester
                    {currInfo.prereq && (
                      <div className="flex items-center gap-1 mt-1 text-gray-500">
                        <span className="text-gray-400">→</span>
                        <span className="bg-gray-100 px-1.5 py-0.5 rounded text-[11px]">
                          {currInfo.prereq.code}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {filtered.length === 0 && !isLoading && (
        <div className="text-center py-12 text-gray-400">
          No subjects found matching your search.
        </div>
      )}
    </div>
  );
}
