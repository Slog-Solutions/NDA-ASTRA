import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Layers,
  Shield,
  Users,
  UserCheck,
  ArrowRight,
  Eye,
  SlidersHorizontal,
} from "lucide-react";
import type { CadetListItem } from "../types/cadet.types";

interface MasterOption {
  id: string;
  code: string;
  name: string;
}

interface CadetClassesSquadronsViewProps {
  cadets: CadetListItem[];
  isLoading: boolean;
  error: string | null;
  masterData: {
    courses: MasterOption[];
    squadrons: MasterOption[];
    classes: MasterOption[];
  };
  mastersLoaded: boolean;
  onViewCadet: (cadet: CadetListItem) => void;
  onManageClass?: (cadet: CadetListItem) => void;
  onRetry: () => void;
}

type GroupMode = "classes" | "squadrons" | "unassigned";

export const CadetClassesSquadronsView: React.FC<CadetClassesSquadronsViewProps> = ({
  cadets,
  isLoading,
  error,
  masterData,
  mastersLoaded,
  onViewCadet,
  onManageClass,
  onRetry,
}) => {
  const [mode, setMode] = useState<GroupMode>("classes");
  const [selectedGroupCode, setSelectedGroupCode] = useState<string>("ALL");

  const unassignedCadets = useMemo(
    () => cadets.filter((c) => !c.currentClass?.code),
    [cadets]
  );

  const classBuckets = useMemo(() => {
    const map = new Map<string, { code: string; name: string; cadets: CadetListItem[] }>();
    for (const cls of masterData.classes) {
      map.set(cls.code, { code: cls.code, name: cls.name, cadets: [] });
    }
    for (const c of cadets) {
      const code = c.currentClass?.code;
      if (!code) continue;
      if (!map.has(code)) {
        map.set(code, { code, name: c.currentClass?.name ?? code, cadets: [] });
      }
      map.get(code)!.cadets.push(c);
    }
    return Array.from(map.values());
  }, [cadets, masterData.classes]);

  const squadronBuckets = useMemo(() => {
    const map = new Map<string, { code: string; name: string; cadets: CadetListItem[] }>();
    for (const sqn of masterData.squadrons) {
      map.set(sqn.code, { code: sqn.code, name: sqn.name, cadets: [] });
    }
    for (const c of cadets) {
      const code = c.squadron?.code;
      if (!code) continue;
      if (!map.has(code)) {
        map.set(code, { code, name: c.squadron?.name ?? code, cadets: [] });
      }
      map.get(code)!.cadets.push(c);
    }
    return Array.from(map.values());
  }, [cadets, masterData.squadrons]);

  const activeBuckets = mode === "classes" ? classBuckets : squadronBuckets;
  const visibleCadets = useMemo(() => {
    if (mode === "unassigned") return unassignedCadets;
    if (selectedGroupCode === "ALL") {
      return activeBuckets.flatMap((b) => b.cadets);
    }
    return activeBuckets.find((b) => b.code === selectedGroupCode)?.cadets ?? [];
  }, [mode, selectedGroupCode, activeBuckets, unassignedCadets]);

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-4 border-b border-[#E8DDCE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">
              Cadet Classes &amp; Squadrons
            </h2>
            <p className="text-[12.5px] text-[#6B5B51]">
              Inspect class allocations, squadron strength, and unassigned cadets across the academy.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/academics/classes"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5C6B5] text-xs font-medium text-[#50131E] hover:bg-[#FAF6EE]"
          >
            <span>Configure Classes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/academics/class-allotment-rules"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7A1526] text-white text-xs font-semibold hover:bg-[#5E0F1D]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Allotment Rules</span>
          </Link>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="px-4 sm:px-5 py-3 bg-[#FAF7F2] border-b border-[#E8DDCE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setMode("classes"); setSelectedGroupCode("ALL"); }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === "classes"
                ? "bg-[#7A1526] text-white"
                : "bg-white border border-[#D5C6B5] text-[#50131E] hover:bg-[#F3ECE1]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Class Groups ({classBuckets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => { setMode("squadrons"); setSelectedGroupCode("ALL"); }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === "squadrons"
                ? "bg-[#7A1526] text-white"
                : "bg-white border border-[#D5C6B5] text-[#50131E] hover:bg-[#F3ECE1]"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Squadrons ({squadronBuckets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => { setMode("unassigned"); setSelectedGroupCode("ALL"); }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === "unassigned"
                ? "bg-[#7A1526] text-white"
                : "bg-white border border-[#D5C6B5] text-[#50131E] hover:bg-[#F3ECE1]"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Unassigned Class ({unassignedCadets.length})</span>
          </button>
        </div>

        {mode !== "unassigned" && activeBuckets.length > 0 && (
          <select
            aria-label={`Filter by ${mode === "classes" ? "class" : "squadron"}`}
            value={selectedGroupCode}
            onChange={(e) => setSelectedGroupCode(e.target.value)}
            className="h-8 rounded-lg border border-[#D5C6B5] bg-white px-2.5 text-xs text-[#231A17]"
          >
            <option value="ALL">
              All {mode === "classes" ? "Class Groups" : "Squadrons"}
            </option>
            {activeBuckets.map((b) => (
              <option key={b.code} value={b.code}>
                {b.code} — {b.name} ({b.cadets.length})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Group Summary Cards */}
      {mode !== "unassigned" && activeBuckets.length > 0 && (
        <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 border-b border-[#E8DDCE] bg-[#FCF9F5]">
          {activeBuckets.map((b) => {
            const active = selectedGroupCode === b.code;
            return (
              <button
                key={b.code}
                type="button"
                onClick={() => setSelectedGroupCode(active ? "ALL" : b.code)}
                className={`text-left rounded-xl p-3 border transition-all ${
                  active
                    ? "border-[#7A1526] bg-[#FBF3DF] shadow-sm"
                    : "border-[#E8DDCE] bg-white hover:border-[#C5A059]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#7A1526]">
                    {b.code}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FAF6EE] text-[#50131E] border border-[#E8DDCE]">
                    {b.cadets.length}
                  </span>
                </div>
                <p className="text-xs text-[#6B5B51] mt-1 truncate" title={b.name}>
                  {b.name}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Body */}
      {error ? (
        <div className="py-12 px-4 text-center space-y-2">
          <p className="text-sm font-semibold text-[#B3261E]">
            Unable to load class &amp; squadron allocations
          </p>
          <p className="text-xs text-[#6B5B51]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-1.5 rounded-lg bg-[#7A1526] text-white text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : isLoading ? (
        <div className="p-5 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded bg-[#F1E9DD] animate-pulse" />
          ))}
        </div>
      ) : mastersLoaded && mode !== "unassigned" && activeBuckets.length === 0 ? (
        <div className="py-12 px-4 text-center space-y-2">
          <p className="font-serif font-bold text-base text-[#7A1526]">
            No {mode === "classes" ? "Classes" : "Squadrons"} Configured Yet
          </p>
          <p className="text-xs text-[#6B5B51] max-w-md mx-auto">
            Configure {mode === "classes" ? "academic classes" : "squadrons"} in Academic Setup before allocating cadets.
          </p>
          <Link
            to={mode === "classes" ? "/academics/classes" : "/academics/squadrons"}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7A1526] text-white text-xs font-semibold mt-2"
          >
            <span>Go to Academic Setup</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : visibleCadets.length === 0 ? (
        <div className="py-12 px-4 text-center space-y-1.5">
          <p className="font-serif font-bold text-base text-[#7A1526]">
            {mode === "unassigned"
              ? "No Unassigned Cadets"
              : "No Cadets in Selected Group"}
          </p>
          <p className="text-xs text-[#6B5B51]">
            {cadets.length === 0
              ? "Register or import cadets to view class and squadron allocations."
              : "All loaded cadets have class assignments or none match the selected group."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] text-[#231A17] border-collapse">
            <thead>
              <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                <th className="py-3 px-3">Academy No</th>
                <th className="py-3 px-3">Cadet Name</th>
                <th className="py-3 px-3">Course</th>
                <th className="py-3 px-3">Squadron</th>
                <th className="py-3 px-3">Current Class</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleCadets.map((cadet, idx) => (
                <tr
                  key={cadet.id}
                  className={`h-[50px] border-b border-[#F0E6D8] hover:bg-[#F8F0E2] ${
                    idx % 2 ? "bg-[#FCF9F5]" : "bg-white"
                  }`}
                >
                  <td className="px-3 font-mono font-semibold text-[#7A1526] whitespace-nowrap">
                    {cadet.academyNumber}
                  </td>
                  <td className="px-3 font-semibold">{cadet.fullName}</td>
                  <td className="px-3 text-[#6B5B51]">{cadet.course?.code ?? "—"}</td>
                  <td className="px-3">{cadet.squadron?.name ?? "—"}</td>
                  <td className="px-3">
                    {cadet.currentClass ? (
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">
                        {cadet.currentClass.code}
                      </span>
                    ) : (
                      <span className="text-[#8C7A6B] italic text-xs">Unassigned</span>
                    )}
                  </td>
                  <td className="px-3 text-xs">{cadet.status}</td>
                  <td className="px-3 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onViewCadet(cadet)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[#50131E] hover:bg-[#EFE6D8]"
                      title="View Profile"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    {onManageClass && (
                      <button
                        type="button"
                        onClick={() => onManageClass(cadet)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[#7A1526] hover:bg-[#FBF3DF] ml-1"
                        title="Allocate or Reassign Class"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Allot</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
