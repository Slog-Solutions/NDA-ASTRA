import React, { useState, useEffect } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { DocumentsHeaderBanner } from "../components/DocumentsHeaderBanner";
import { DocumentRegistryGrid } from "../components/DocumentRegistryGrid";
import { DocumentPrintPreviewModal } from "../components/DocumentPrintPreviewModal";
import { DocumentItem } from "../types/documents.types";
import { fetchDocumentCatalog } from "../services/documents.service";

export const DocumentsRegistersPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    fetchDocumentCatalog().then(setDocuments);
  }, []);

  const handleToggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleDownload = (doc: DocumentItem) => {
    showToast(`Downloading official archive copy for ${doc.title}...`);
    const blob = new Blob([`NDA OFFICIAL DOCUMENT\nREF: ${doc.documentCode}\nTITLE: ${doc.title}`], {
      type: "text/plain",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${doc.documentCode.replace(/\//g, "_")}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[280px]"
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
          <DocumentsHeaderBanner />

          <DocumentRegistryGrid
            documents={documents}
            onPreview={(doc) => {
              setSelectedDoc(doc);
              setIsPreviewOpen(true);
            }}
            onDownload={handleDownload}
          />

          <footer
            className="mt-8 py-4 flex items-center justify-center select-none"
            aria-label="Application Credits"
          >
            <div className="flex items-center justify-center w-full max-w-xl">
              <div
                className="flex-1 h-px bg-gradient-to-r from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]"
                aria-hidden="true"
              />
              <span className="font-serif italic text-[#7C6E65] dark:text-[#D4AF37] text-xs px-4 tracking-wider whitespace-nowrap">
                Developed by SLOG Solutions Pvt. Ltd.
              </span>
              <div
                className="flex-1 h-px bg-gradient-to-l from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]"
                aria-hidden="true"
              />
            </div>
          </footer>
        </main>
      </div>

      <DocumentPrintPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        document={selectedDoc}
      />
    </div>
  );
};

export default DocumentsRegistersPage;
