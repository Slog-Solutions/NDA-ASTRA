import React, { useState } from "react";
import { Plus, Layers, Search, ShieldCheck } from "lucide-react";
import { ExamTypeItem } from "../../types/examination.types";

interface ExamTypesViewProps {
  types: ExamTypeItem[];
  onAddType?: (type: Partial<ExamTypeItem>) => void;
}

export const ExamTypesView: React.FC<ExamTypesViewProps> = ({ types, onAddType }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newType, setNewType] = useState<Partial<ExamTypeItem>>({
    code: "",
    name: "",
    category: "THEORY",
    description: "",
    defaultDurationMinutes: 180,
    status: "ACTIVE",
  });

  const filteredTypes = types.filter(
    (t) =>
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Top Banner & Control */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Layers className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Examination Types Master
            </h2>
            <p className="text-xs text-[#7A6451]">
              Define standardized assessment and examination categories recognized across NDA faculties.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="Search types..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
            />
            <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-sans text-xs font-semibold shadow-sm border border-[#8E1B2D] shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Exam Type</span>
          </button>
        </div>
      </div>

      {/* Types List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTypes.map((t) => (
          <div
            key={t.id}
            className="bg-[#FCF9F5] border border-[#E8DEC8] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-[#FAF2E6] text-[#7A1526] border border-[#C5A059]/40">
                    {t.code}
                  </span>
                  <h3 className="text-sm font-serif font-bold text-[#2A1810] mt-1.5">
                    {t.name}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#DEF7EC] text-[#03543F]">
                  {t.status}
                </span>
              </div>
              <p className="text-xs text-[#6C533E] line-clamp-2 mt-1">
                {t.description}
              </p>
            </div>

            <div className="pt-3 mt-3 border-t border-[#EFE5D4] flex items-center justify-between text-[11px] text-[#7A6451]">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
                Category: <strong className="text-[#2A1810]">{t.category}</strong>
              </span>
              <span>
                Duration: <strong className="text-[#2A1810]">{t.defaultDurationMinutes}m</strong>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Add Type Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#FCF9F5] rounded-xl border border-[#D5C6AF] p-5 w-full max-w-md shadow-xl">
            <h3 className="font-serif font-bold text-base text-[#7A1526] mb-3">
              Add New Examination Type
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Type Code</label>
                <input
                  type="text"
                  placeholder="e.g. EX-VIVA"
                  value={newType.code}
                  onChange={(e) => setNewType({ ...newType, code: e.target.value })}
                  className="w-full p-2 bg-white border border-[#D5C6AF] rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Type Name</label>
                <input
                  type="text"
                  placeholder="e.g. Oral Defense & Viva Voce"
                  value={newType.name}
                  onChange={(e) => setNewType({ ...newType, name: e.target.value })}
                  className="w-full p-2 bg-white border border-[#D5C6AF] rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={newType.category}
                  onChange={(e) => setNewType({ ...newType, category: e.target.value as any })}
                  className="w-full p-2 bg-white border border-[#D5C6AF] rounded"
                >
                  <option value="THEORY">THEORY</option>
                  <option value="PRACTICAL">PRACTICAL</option>
                  <option value="SESSIONAL">SESSIONAL</option>
                  <option value="VIVA">VIVA</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Official evaluation description"
                  value={newType.description}
                  onChange={(e) => setNewType({ ...newType, description: e.target.value })}
                  className="w-full p-2 bg-white border border-[#D5C6AF] rounded"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setIsAddOpen(false)}
                className="px-3 py-1.5 bg-white border border-[#D5C6AF] rounded text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (onAddType) onAddType(newType);
                  setIsAddOpen(false);
                }}
                className="px-4 py-1.5 bg-[#7A1526] text-white rounded text-xs font-semibold"
              >
                Save Exam Type
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
