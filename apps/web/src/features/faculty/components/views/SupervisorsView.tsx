import React, { useState, useEffect } from "react";
import { Star, ShieldCheck, UserCheck, BookOpen, Layers } from "lucide-react";
import { SupervisorRecord } from "../../types/faculty.types";
import { fetchSupervisors } from "../../services/faculty.service";

export const SupervisorsView: React.FC = () => {
  const [supervisors, setSupervisors] = useState<SupervisorRecord[]>([]);

  useEffect(() => {
    fetchSupervisors().then(setSupervisors);
  }, []);

  return (
    <div className="bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-5 shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
      {/* Header */}
      <div className="pb-5 border-b border-[#E8DDCE] dark:border-[#3D2C28] mb-6">
        <h2 className="text-base sm:text-lg font-serif font-bold text-[#231A17] dark:text-[#F8F2E8]">
          Head of Faculty (HoF) & Course OIC Management
        </h2>
        <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
          Academic supervisory assignments, department oversight and marks submission progress monitoring.
        </p>
      </div>

      {/* Grid of Supervisors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {supervisors.map((sup) => (
          <div
            key={sup.id}
            className="bg-white dark:bg-[#251A18] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-5 shadow-2xs hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#50131E] to-[#761C2C] text-[#F3D389] flex items-center justify-center font-bold text-base shadow-sm">
                  {sup.name
                    .split(" ")
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#231A17] dark:text-[#F8F2E8]">
                    {sup.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[#7C6E65] mt-0.5">
                    <span className="font-mono">{sup.employeeId}</span>
                    <span>•</span>
                    <span>{sup.designation}</span>
                  </div>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide ${
                  sup.role === "HoF"
                    ? "bg-[#50131E] text-[#F3D389] border border-[#761C2C]"
                    : "bg-[#B45309] text-white border border-[#92400E]"
                }`}
              >
                {sup.role}
              </span>
            </div>

            {/* Scope */}
            <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1614] border border-[#E8DDCE] dark:border-[#3D2C28] mb-4 text-xs">
              <span className="text-[11px] text-[#7C6E65] block font-medium">Supervisory Scope:</span>
              <strong className="text-[#761C2C] dark:text-[#E5C378] block mt-0.5">
                {sup.assignedScope}
              </strong>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-3 text-xs mb-4">
              <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#1E1614] border border-[#E8DDCE] dark:border-[#3D2C28]">
                <span className="text-[11px] text-[#7C6E65] block">Instructors Supervised</span>
                <span className="text-lg font-bold text-[#231A17] dark:text-[#F8F2E8]">
                  {sup.instructorsCount}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#1E1614] border border-[#E8DDCE] dark:border-[#3D2C28]">
                <span className="text-[11px] text-[#7C6E65] block">Active Classes</span>
                <span className="text-lg font-bold text-[#231A17] dark:text-[#F8F2E8]">
                  {sup.classesCount}
                </span>
              </div>
            </div>

            {/* Marks Progress */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#7C6E65]">Marks Submission Progress:</span>
                <strong className="text-[#137333] font-bold">{sup.marksProgress}%</strong>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E8DDCE] dark:bg-[#3D2C28] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#761C2C] to-[#137333] rounded-full"
                  style={{ width: `${sup.marksProgress}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
