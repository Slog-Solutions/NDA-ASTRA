import React from "react";
import { CsvImportModal } from "../../../components/CsvImportModal";

interface Props { isOpen: boolean; onClose: () => void; onSuccess: () => void }

/** Examination-schedule CSV import — backed by /api/v1/examination-schedules/import/*. */
export const BulkScheduleImportModal: React.FC<Props> = (p) => <CsvImportModal {...p} title="Bulk Examination Schedule Import" base="/api/v1/examination-schedules" noun="schedule(s)" />;
