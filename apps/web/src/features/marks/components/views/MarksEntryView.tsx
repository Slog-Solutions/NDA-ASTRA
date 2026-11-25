import React from "react";
import { AcademicSelectionFilters } from "../AcademicSelectionFilters";
import { CadetMarksTable } from "../CadetMarksTable";
import { EntryDetailsPanel } from "../EntryDetailsPanel";
import {
  AcademicFiltersState,
  CadetMarkRow,
  AssessmentDetail,
} from "../../types/marks.types";

interface MarksEntryViewProps {
  filters: AcademicFiltersState;
  onFilterChange: (key: keyof AcademicFiltersState, value: string) => void;
  rows: CadetMarkRow[];
  totalCadets: number;
  currentPage: number;
  pageSize: number;
  searchQuery: string;
  assessment: AssessmentDetail;
  completedCount: number;
  progressPercent: number;
  isSaving: boolean;
  isSubmitting: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSearchChange: (q: string) => void;
  onUpdateMark: (cadetId: string, val: string) => void;
  onDownloadTemplate: () => void;
  onBulkUpload: () => void;
  onExportMarks: () => void;
  onSaveDraft: () => void;
  onSubmitMarks: () => void;
  onLockMarks: () => void;
}

export const MarksEntryView: React.FC<MarksEntryViewProps> = ({
  filters,
  onFilterChange,
  rows,
  totalCadets,
  currentPage,
  pageSize,
  searchQuery,
  assessment,
  completedCount,
  progressPercent,
  isSaving,
  isSubmitting,
  onPageChange,
  onPageSizeChange,
  onSearchChange,
  onUpdateMark,
  onDownloadTemplate,
  onBulkUpload,
  onExportMarks,
  onSaveDraft,
  onSubmitMarks,
  onLockMarks,
}) => {
  return (
    <div className="space-y-5">
      {/* 1. Academic Selection Filters matching reference */}
      <AcademicSelectionFilters
        filters={filters}
        onFilterChange={onFilterChange}
        onDownloadTemplate={onDownloadTemplate}
        onBulkUpload={onBulkUpload}
        onExportMarks={onExportMarks}
      />

      {/* 2. Main Two-Column Row matching reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Cadet Marks Entry Grid (~70% width) */}
        <div className="lg:col-span-8 min-w-0">
          <CadetMarksTable
            rows={rows}
            totalCadets={totalCadets}
            currentPage={currentPage}
            pageSize={pageSize}
            searchQuery={searchQuery}
            maxMarks={assessment.maxMarks}
            isLocked={assessment.isLocked}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            onSearchChange={onSearchChange}
            onUpdateMark={onUpdateMark}
          />
        </div>

        {/* Right Column: Entry Details & Progress (~30% width) */}
        <div className="lg:col-span-4 min-w-0">
          <EntryDetailsPanel
            assessment={assessment}
            totalCadets={totalCadets}
            completedCount={completedCount}
            progressPercent={progressPercent}
            isSaving={isSaving}
            isSubmitting={isSubmitting}
            onSaveDraft={onSaveDraft}
            onSubmitMarks={onSubmitMarks}
            onLockMarks={onLockMarks}
          />
        </div>
      </div>
    </div>
  );
};

