import React, { useState } from "react";
import { CampusBackground } from "./components/CampusBackground";
import { CornerAccents } from "./components/CornerAccents";
import { NDABranding } from "./components/NDABranding";
import { LoginForm } from "./components/LoginForm";
import { DeveloperFooter } from "./components/DeveloperFooter";
import { AccessAssistanceModal } from "./components/AccessAssistanceModal";

export const LoginPage: React.FC = () => {
  const [isAssistanceOpen, setIsAssistanceOpen] = useState(false);

  return (
    <div className="login-page relative h-screen min-h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-hidden grid grid-rows-[auto_1fr_auto] selection:bg-[#89001D] selection:text-white">
      {/* 1. Fullscreen Atmospheric Clean Background */}
      <CampusBackground />

      {/* 2. Decorative Gold & Maroon Corner Geometry */}
      <CornerAccents />

      {/* 3. Row 1: Top-Left Official Academy Branding Header */}
      <header className="login-branding relative z-10 w-full pt-4 sm:pt-5 lg:pt-6 px-4 sm:px-8 lg:px-12 animate-fade-in">
        <NDABranding />
      </header>

      {/* 4. Row 2: Perfectly Centered Sleek Login Card (Compact ~480px max width) */}
      <main className="login-main relative z-10 min-h-0 flex items-center justify-center px-4 py-2 sm:py-3 w-full">
        <section
          aria-label="Officer Authentication Form"
          className="login-card w-full max-w-[480px] rounded-[20px] border border-[#B38E46]/50 bg-gradient-to-b from-[#281F1C] via-[#1E1715] to-[#140F0E] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.85),0_0_30px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,215,0,0.18)] p-6 sm:px-8 sm:py-7 transition-all duration-300 animate-slide-up"
        >
          <LoginForm onOpenAssistance={() => setIsAssistanceOpen(true)} />
        </section>
      </main>

      {/* 5. Row 3: Institutional Developer Attribution Footer (Always Visible & Exactly Centered) */}
      <footer className="login-footer login-footer-wrapper relative z-10 w-full pb-2.5 sm:pb-3.5 pt-1 animate-fade-in flex items-center justify-center">
        <DeveloperFooter />
      </footer>

      {/* Access Assistance Support Modal */}
      <AccessAssistanceModal
        isOpen={isAssistanceOpen}
        onClose={() => setIsAssistanceOpen(false)}
      />
    </div>
  );
};

export default LoginPage;
