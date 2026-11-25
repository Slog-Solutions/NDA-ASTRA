import React, { useState } from "react";
import { Plus, GraduationCap, CheckCircle, ShieldAlert } from "lucide-react";
import type { StreamItem } from "../../types/academic.types";

interface StreamsViewProps {
  streams: StreamItem[];
  refetch?: () => void;
}

export const StreamsView: React.FC<StreamsViewProps> = ({ streams }) => {
  const [selectedStream, setSelectedStream] = useState<StreamItem | null>(streams[0] || null);

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Academic Streams Management
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Degree programmes affiliated with Jawaharlal Nehru University (JNU) for NDA cadets
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.alert("Stream creation requires Academic Council authorization.")}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Academic Stream</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Streams List */}
        <div className="lg:col-span-7 space-y-3">
          {streams.map((s) => {
            const isSelected = selectedStream?.id === s.id;
            return (
              <div
                key={s.id}
                onClick={() => setSelectedStream(s)}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#FAF7F2] dark:bg-[#281D1A] border-[#761C2C] shadow-sm"
                    : "bg-white dark:bg-[#1E1614] border-[#E8DDCE] dark:border-[#3D2C28] hover:border-[#C5A059]"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#761C2C]/10 dark:bg-[#761C2C]/25 text-[#761C2C] dark:text-[#D4AF37] flex items-center justify-center font-bold font-mono">
                      {s.code}
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-[#231A17] dark:text-[#F8F2E8]">
                        {s.name}
                      </h4>
                      <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
                        {s.degreeType} • {s.durationYears} Years Duration
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E6F4EA] text-[#137333]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#137333]" /> Active
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-[#E8DDCE]/50 flex items-center justify-between text-xs text-[#7C6E65] dark:text-[#A8988B]">
                  <span>Active Batches: <strong>{s.courseCount} Courses</strong></span>
                  <span>Curriculum Subjects: <strong>{s.subjectCount} Subjects</strong></span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Stream Details Drawer / Card */}
        <div className="lg:col-span-5">
          {selectedStream ? (
            <div className="p-5 rounded-xl bg-[#FAF7F2] dark:bg-[#281D1A] border border-[#E8DDCE] dark:border-[#3D2C28] space-y-4 text-xs">
              <div className="flex items-center gap-2 border-b border-[#E8DDCE] pb-3 text-sm font-serif font-bold text-[#761C2C] dark:text-[#D4AF37]">
                <GraduationCap className="w-4 h-4" />
                <span>Stream Details &amp; Regulations</span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#8C7A6B]">Stream Code:</span>
                  <span className="font-mono font-bold">{selectedStream.code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8C7A6B]">Degree Full Title:</span>
                  <span className="font-semibold">{selectedStream.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8C7A6B]">Degree Awarding Body:</span>
                  <span>Jawaharlal Nehru University (JNU)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8C7A6B]">Approved Semesters:</span>
                  <span>{selectedStream.durationYears * 2} Semesters</span>
                </div>
              </div>

              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-800 dark:text-amber-200 text-[11px] flex gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  Academic stream records are permanent institutional masters referenced by cadet diplomas and published transcripts.
                </span>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-[#8C7A6B]">Select a stream to view details.</div>
          )}
        </div>
      </div>
    </div>
  );
};
