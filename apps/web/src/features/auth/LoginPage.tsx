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
    <div className="relative min-h-screen w-full flex flex-col justify-between selection:bg-[#89001D] selection:text-white">
      {/* Fullscreen Atmospheric Background */}
      <CampusBackground />

      {/* Decorative Gold & Maroon Corner Geometry */}
      <CornerAccents />

      {/* Header with Top-Left Official Academy Branding */}
      <header className="relative z-10 w-full pt-6 sm:pt-8 md:pt-9 px-6 sm:px-10 md:px-12 animate-fade-in">
        <NDABranding />
      </header>

      {/* Main Viewport Area: Perfectly Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-[620px] rounded-[24px] border border-[#B38E46]/45 bg-gradient-to-b from-[#2B211E]/94 via-[#221A17]/96 to-[#16110F]/98 shadow-nda-card backdrop-blur-[6px] p-7 sm:p-10 md:p-11 transition-all duration-300 animate-slide-up">
          <LoginForm onOpenAssistance={() => setIsAssistanceOpen(true)} />
        </div>
      </main>

      {/* Institutional Developer Attribution Footer */}
      <div className="relative z-10 w-full pb-4 sm:pb-5 animate-fade-in">
        <DeveloperFooter />
      </div>

      {/* Access Assistance Support Modal */}
      <AccessAssistanceModal
        isOpen={isAssistanceOpen}
        onClose={() => setIsAssistanceOpen(false)}
      />
    </div>
  );
};
