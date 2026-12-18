import React from "react";
import { CsvImportModal } from "../../../components/CsvImportModal";

interface Props { isOpen: boolean; onClose: () => void; onSuccess: () => void }

/** Faculty CSV import (template, preview with row-level errors, explicit commit) — backed by /api/v1/faculty/import/*. */
export const BulkFacultyImportModal: React.FC<Props> = (p) => <CsvImportModal {...p} title="Bulk Instructor Import" base="/api/v1/faculty" noun="instructor(s)" />;
