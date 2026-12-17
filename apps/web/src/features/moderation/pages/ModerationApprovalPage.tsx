import React, { useState } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { ModerationHeaderBanner } from "../components/ModerationHeaderBanner";
import { ModerationKpiGrid } from "../components/ModerationKpiGrid";
import { ModerationDetailDrawer } from "../components/ModerationDetailDrawer";
import { useModeration } from "../hooks/useModeration";
import { Eye, ArrowRight, CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";

export const ModerationApprovalPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const {
    requests,
    stats,
    selectedRequest,
    setSelectedRequest,
    isDrawerOpen,
    setIsDrawerOpen,
    isDeciding,
    handleDecision,
    toastMessage,
  } = useModeration();

  const handleToggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "APPROVED":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">Approved</span>;
      case "PENDING":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">Pending Review</span>;
      case "RETURNED":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800">Returned</span>;
      case "REJECTED":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800">Rejected</span>;
      default:
        return <span>{status}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Global Sidebar */}
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Workspace Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"
        }`}
      >
        <TopNav
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setIsMobileOpen(!isMobileOpen);
            } else {
              setSidebarCollapsed(!sidebarCollapsed);
            }
          }}
          isDarkMode={isDarkMode}
          onToggleTheme={handleToggleTheme}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1780px] w-full mx-auto">
          <ModerationHeaderBanner />

          <ModerationKpiGrid stats={stats} />

          {/* Requests Table */}
          <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden mb-6">
            <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-serif font-bold text-[#2A1810]">
                  Academic Scrutiny & Moderation Docket
                </h2>
                <p className="text-xs text-[#7A6451]">
                  Authorized marks correction requests and statutory assessment amendments
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                    <th className="py-2.5 px-4">Ref No.</th>
                    <th className="py-2.5 px-4">Cadet Reference</th>
                    <th className="py-2.5 px-4">Subject & Scope</th>
                    <th className="py-2.5 px-4 text-center">Marks (Old → New)</th>
                    <th className="py-2.5 px-4">Justification Summary</th>
                    <th className="py-2.5 px-4">Requested By</th>
                    <th className="py-2.5 px-4 text-center">Status</th>
                    <th className="py-2.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                  {requests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 px-4 text-center">
                        <p className="font-serif font-bold text-base text-[#7A1526]">
                          No Moderation Requests Found
                        </p>
                        <p className="text-xs text-[#6B5B51] mt-1 max-w-md mx-auto">
                          Authorized marks correction and academic scrutiny requests will appear here once submitted.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    requests.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F6EFE5] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">
                        {r.referenceNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">{r.cadetName}</div>
                        <div className="text-[11px] text-[#7A6451]">{r.cadetAcademyNo}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">{r.subjectCode} • {r.subjectName}</div>
                        <div className="text-[11px] text-[#7A6451]">{r.course} (Sem {r.semester})</div>
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        <span className="text-[#5C4533]">{r.originalMarks ?? "AB"}</span>
                        {" → "}
                        <span className="font-bold text-[#7A1526]">{r.proposedMarks ?? "AB"}</span>
                        <span className="text-emerald-700 text-[10px] ml-1 font-bold">
                          ({r.marksDelta >= 0 ? `+${r.marksDelta}` : r.marksDelta})
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-[#5C4533]">
                        {r.justification}
                      </td>
                      <td className="py-3 px-4 text-[#7A6451] text-[11px]">
                        {r.requestedBy}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getStatusBadge(r.status)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => {
                            setSelectedRequest(r);
                            setIsDrawerOpen(true);
                          }}
                          className="px-2.5 py-1 rounded text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center gap-1 mx-auto shadow"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Review</span>
                        </button>
                      </td>
                    </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </main>

        <footer className="shrink-0 px-4 sm:px-7 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#6B5B51]">
          <span><strong className="text-[#50131E]">NDA ASTRA</strong> &nbsp;|&nbsp; National Defence Academy, Khadakwasla, Pune</span>
          <span className="font-serif italic">Developed by SLOG Solutions Pvt. Ltd.</span>
        </footer>
      </div>

      {/* Moderation Review Detail Drawer */}
      <ModerationDetailDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        request={selectedRequest}
        onDecision={handleDecision}
        isDeciding={isDeciding}
      />
    </div>
  );
};

export default ModerationApprovalPage;
