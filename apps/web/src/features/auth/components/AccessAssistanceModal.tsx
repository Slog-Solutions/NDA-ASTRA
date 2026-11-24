import React, { useEffect, useRef } from "react";
import { X, ShieldAlert, Phone, Mail, Building } from "lucide-react";

interface AccessAssistanceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccessAssistanceModal: React.FC<AccessAssistanceModalProps> = ({ isOpen, onClose }) => {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="w-full max-w-lg rounded-2xl border border-[#B38E46]/60 bg-gradient-to-b from-[#2B211E] to-[#181312] p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.9)] text-[#F5EDE1] relative animate-slide-up"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-[#C9A86A] hover:text-[#FFF] hover:bg-[#3D2F2A] transition-colors"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#89001D]/30 border border-[#89001D]/60 flex items-center justify-center text-[#E5C07B]">
            <ShieldAlert className="w-5 h-5 text-[#D4AF37]" />
          </div>
          <div>
            <h2 id="modal-title" className="font-serif text-xl sm:text-2xl font-semibold text-[#F5EDE1]">
              Access Assistance
            </h2>
            <p className="text-xs text-[#C9A86A] tracking-wide">
              NDA Examination & Result Management System
            </p>
          </div>
        </div>

        {/* Institutional Notice */}
        <div className="bg-[#1D1614] border border-[#4A3D36] rounded-xl p-4 mb-5 text-sm text-[#DDD2C4] leading-relaxed">
          <p className="mb-2.5">
            Access to this system is restricted to authorized military officers, faculty members, and examination staff of the National Defence Academy.
          </p>
          <p>
            <strong>Official Policy:</strong> Access to this system is provided by authorized administrators. Please contact your designated system administrator for account assistance.
          </p>
        </div>

        {/* Designated Support Points */}
        <div className="space-y-3 mb-6 text-sm text-[#C8BEB2]">
          <div className="flex items-start gap-3">
            <Building className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
            <span>
              <strong>Primary Node:</strong> Examination Branch / Computer Support Cell, Sudan Block, NDA Khadakwasla
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Phone className="w-4 h-4 text-[#C5A059] shrink-0" />
            <span>
              <strong>Internal Intercom:</strong> Extn 4120 / 4122 (Result Cell)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="w-4 h-4 text-[#C5A059] shrink-0" />
            <span>
              <strong>Internal Network Mail:</strong> result-admin@nda.local
            </span>
          </div>
        </div>

        {/* Action button */}
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg bg-gradient-to-b from-[#89001D] to-[#600014] text-[#FBF6EE] font-serif text-sm font-medium hover:brightness-110 border border-[#B32642]/40 transition-all shadow-md"
          >
            Acknowledge & Return
          </button>
        </div>
      </div>
    </div>
  );
};
