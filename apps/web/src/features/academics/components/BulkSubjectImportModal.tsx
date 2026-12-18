import React from "react";
import { CsvImportModal } from "../../../components/CsvImportModal";

interface Props { isOpen: boolean; onClose: () => void; onSuccess: () => void }

/** Subject (and optional draft-curriculum mapping) CSV import — backed by /api/v1/masters/subjects/import/*. */
export const BulkSubjectImportModal: React.FC<Props> = (p) => <CsvImportModal {...p} title="Bulk Subject Import" base="/api/v1/masters/subjects" noun="row(s)" />;
