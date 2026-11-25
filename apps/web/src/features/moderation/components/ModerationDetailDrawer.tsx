import React, { useState } from "react";
import { X, ShieldAlert, ArrowRight, CheckCircle2, RotateCcw, XCircle, KeyRound, AlertTriangle } from "lucide-react";
import { ModerationRequest } from "../types/moderation.types";
import { useAuth } from "../../../context/AuthContext";

interface ModerationDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  request: ModerationRequest | null;
  onDecision: (decision: "APPROVED" | "RETURNED" | "REJECTED", remarks: string) => void;
  isDeciding: boolean;
}

export const ModerationDetailDrawer: React.FC<ModerationDetailDrawerProps> = ({
  isOpen,
  onClose,
  request,
  onDecision,
  isDeciding,
}) => {
  const { permissions, user } = useAuth();
  const [remarks, setRemarks] = useState("");

  if (!isOpen || !request) return null;

  // Strict permission check
  const canApprove =
    permissions.includes("results.moderate") ||
    permissions.includes("results.approve") ||
    user?.roles?.includes("RESULT_ADMIN") ||
    user?.roles?.includes("PRINCIPAL") ||
    user?.roles?.includes("DCCI") ||
    user?.roles?.includes("HOF_OIC");

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#FCF9F5] dark:bg-[#1E1614] w-full max-w-xl h-full shadow-2xl flex flex-col border-l border-[#D5C6AF] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-4 flex items-center justify-between border-b border-[#761C2C]/60 shrink-0">
          <div>
            <span className="text-[10px] font-mono font-semibold text-[#E5C378] uppercase tracking-wider">
              {request.referenceNo}
            </span>
            <h2 className="text-base font-serif font-bold text-[#F7EFE4]">
              Moderation & Amendment Review
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-[#E8DDD0] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar text-xs text-[#2A1810] dark:text-[#F8F2E8]">
          {/* Cadet & Subject Info */}
          <div className="bg-white dark:bg-[#281D1A] rounded-xl border border-[#E8DEC8] dark:border-[#3D2C28] p-4 space-y-2">
            <h3 className="font-serif font-bold text-sm text-[#7A1526] dark:text-[#E5C378]">
              Cadet & Academic Subject
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[#7A6451]">Cadet:</span>{" "}
                <span className="font-semibold">{request.cadetName} ({request.cadetAcademyNo})</span>
              </div>
              <div>
                <span className="text-[#7A6451]">Course / Cohort:</span>{" "}
                <span className="font-semibold">{request.course} (Sem {request.semester})</span>
              </div>
              <div>
                <span className="text-[#7A6451]">Subject:</span>{" "}
                <span className="font-semibold">{request.subjectCode} • {request.subjectName}</span>
              </div>
              <div>
                <span className="text-[#7A6451]">Submitted By:</span>{" "}
                <span className="font-semibold">{request.requestedBy}</span>
              </div>
            </div>
          </div>

          {/* Value Comparison */}
          <div className="bg-white dark:bg-[#281D1A] rounded-xl border border-[#E8DEC8] dark:border-[#3D2C28] p-4">
            <h3 className="font-serif font-bold text-sm text-[#7A1526] dark:text-[#E5C378] mb-3">
              Marks Amendment Comparison
            </h3>
            <div className="flex items-center justify-around bg-[#FAF6EE] dark:bg-[#1E1614] rounded-lg p-3 border border-[#E0D5C1]">
              <div className="text-center">
                <span className="block text-[11px] text-[#7A6451]">Original / Recorded</span>
                <span className="text-base font-bold font-mono text-[#5C4533]">
                  {request.originalMarks !== null ? request.originalMarks : "AB (Absent)"}
                </span>
              </div>
              <ArrowRight className="w-5 h-5 text-[#C5A059]" />
              <div className="text-center">
                <span className="block text-[11px] text-[#7A6451]">Proposed Moderated</span>
                <span className="text-base font-bold font-mono text-[#7A1526] dark:text-[#E5C378]">
                  {request.proposedMarks !== null ? request.proposedMarks : "AB"}
                </span>
              </div>
              <div className="text-center border-l border-[#D5C6AF] pl-4">
                <span className="block text-[11px] text-[#7A6451]">Delta</span>
                <span className="text-sm font-bold font-mono text-emerald-700">
                  {request.marksDelta >= 0 ? `+${request.marksDelta}` : request.marksDelta}
                </span>
              </div>
            </div>
          </div>

          {/* Justification & Scrutiny Notes */}
          <div className="bg-white dark:bg-[#281D1A] rounded-xl border border-[#E8DEC8] dark:border-[#3D2C28] p-4 space-y-2">
            <h3 className="font-serif font-bold text-sm text-[#7A1526] dark:text-[#E5C378]">
              Grounds & Scrutiny Justification
            </h3>
            <div className="text-xs bg-[#FAF6EE] dark:bg-[#1E1614] p-3 rounded-lg border border-[#E0D5C1] text-[#2A1810]">
              <span className="font-semibold text-[#7A1526]">Reason: </span>
              {request.justification}
            </div>
            {request.advisoryNotes && (
              <p className="text-[11px] text-[#7A6451] italic">
                Advisory Scrutiny Note: {request.advisoryNotes}
              </p>
            )}
          </div>

          {/* Certificate Key Verification - Non-Simulated Blocked Status */}
          <div className="bg-[#FAF5EC] rounded-xl border border-[#D4AF37]/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#7A1526] font-semibold text-xs">
              <KeyRound className="w-4 h-4 text-[#D4AF37]" />
              <span>Institutional Certificate Key Status</span>
            </div>
            <div className="bg-white border border-[#E8DEC8] rounded-lg p-2.5 text-[11px] text-[#5C4533] space-y-1">
              <div className="flex items-center gap-1.5 text-amber-800 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>HARDWARE HSM / PKI INTEGRATION PENDING</span>
              </div>
              <p className="text-[#7A6451] leading-relaxed">
                In strict accordance with NDA ASTRA architectural guidelines, digital signature tokens and cryptographic Certificate Key verification are not simulated in the frontend interface. The physical NDA HSM signing interface is awaiting deployment on the internal network.
              </p>
            </div>
          </div>

          {/* Decision Remarks */}
          {request.status === "PENDING" && canApprove && (
            <div>
              <label className="block text-xs font-semibold text-[#5C4533] mb-1">
                Moderation Board Remarks / Executive Endorsement (Mandatory for sanction)
              </label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter formal reasons and Academic Board meeting minute reference..."
                className="w-full bg-white border border-[#D5C6AF] rounded-lg p-2.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526] outline-none"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#E8DEC8] bg-[#FAF6EE] flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#D5C6AF] text-[#5C4533] hover:bg-white transition-colors"
          >
            Close
          </button>

          {request.status === "PENDING" && canApprove && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onDecision("REJECTED", remarks || "Disallowed by Board")}
                disabled={isDeciding}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-red-800 hover:bg-red-900 text-white flex items-center gap-1 transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>

              <button
                onClick={() => onDecision("RETURNED", remarks || "Referred back for re-check")}
                disabled={isDeciding}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Return</span>
              </button>

              <button
                onClick={() => onDecision("APPROVED", remarks || "Sanctioned by Academic Scrutiny Board")}
                disabled={isDeciding || !remarks.trim()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center gap-1 shadow transition-colors disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Sanction Amendment</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
