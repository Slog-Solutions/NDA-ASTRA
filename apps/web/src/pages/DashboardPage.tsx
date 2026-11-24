import React from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { LogOut, ShieldCheck, UserCheck, Award, HardDrive } from "lucide-react";

export const DashboardPage: React.FC<{ roleTitle?: string }> = ({ roleTitle }) => {
  const { user, permissions, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#140E0C] text-[#F5EDE1] flex flex-col justify-between selection:bg-[#89001D]">
      {/* Top Header */}
      <header className="border-b border-[#3D302A] bg-[#1E1715]/90 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-12 w-auto object-contain" />
          <div>
            <h1 className="font-serif text-lg font-semibold text-[#F5EDE1]">National Defence Academy</h1>
            <p className="font-serif italic text-xs text-[#C9A86A]">Khadakwasla, Pune — ERMS</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-[#F5EDE1]">{user?.displayName || "Authorized User"}</p>
            <p className="text-xs text-[#C5A059]">{user?.roles?.join(", ") || "Active Session"}</p>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2E201C] hover:bg-[#89001D] text-[#EDE4D8] hover:text-white border border-[#4D3B33] transition-colors text-xs font-medium"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-6 sm:p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2A1F1B] border border-[#B38E46]/40 text-xs text-[#E5C07B] mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>LAN Internal Network &bull; Secure Operational Session</span>
            </div>
            <h2 className="font-serif text-3xl font-bold text-[#F5EDE1]">
              {roleTitle || "Examination & Result Management Workspace"}
            </h2>
            <p className="text-sm text-[#A89C8F] mt-1">
              Welcome back, {user?.displayName}. Session active under authorized institutional credentials.
            </p>
          </div>
        </div>

        {/* Roles & Permissions Card */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[#1C1614] border border-[#3A2E28] rounded-xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-3">
              <UserCheck className="w-5 h-5 text-[#C5A059]" />
              <h3 className="font-serif font-semibold text-base text-[#F5EDE1]">Assigned Operational Roles</h3>
            </div>
            <div className="space-y-1.5">
              {user?.roles?.map((r) => (
                <div key={r} className="px-2.5 py-1 rounded bg-[#2B201A] text-xs font-mono text-[#E5C07B] border border-[#523E33]">
                  {r}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#1C1614] border border-[#3A2E28] rounded-xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-3">
              <Award className="w-5 h-5 text-[#C5A059]" />
              <h3 className="font-serif font-semibold text-base text-[#F5EDE1]">Institutional Scope</h3>
            </div>
            <p className="text-xs text-[#B5A89B] leading-relaxed">
              Full offline privileges verified for internal operations. Database migrations and policy audit records synchronized.
            </p>
          </div>

          <div className="bg-[#1C1614] border border-[#3A2E28] rounded-xl p-5 shadow-lg">
            <div className="flex items-center gap-3 mb-3">
              <HardDrive className="w-5 h-5 text-[#C5A059]" />
              <h3 className="font-serif font-semibold text-base text-[#F5EDE1]">System Diagnostics</h3>
            </div>
            <p className="text-xs text-[#8E8279]">
              Active permissions held: {permissions.length} capability tokens.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#2B201A] py-3 text-center text-xs text-[#7B7066]">
        Developed by SLOG Solutions Pvt. Ltd. &bull; National Defence Academy Khadakwasla
      </footer>
    </div>
  );
};
