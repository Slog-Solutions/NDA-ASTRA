import { apiRequest } from "../../../lib/api";
import { DocumentItem } from "../types/documents.types";

export const DOCUMENT_CATALOG: DocumentItem[] = [
  {
    id: "doc-tr-154-sem2",
    kind: "TABULATION_REGISTER",
    documentCode: "NDA/REG/TR/154/SEM2",
    title: "Official Tabulation Register (Course 154, Sem II)",
    description: "Statutory cohort ledger showing subject marks, credits, grade points, SGPA, CGPA, and Academic Council results.",
    targetScope: "Course 154 • B.Sc. (Computer Science) • Semester II",
    version: "1.0",
    lastGenerated: "2026-02-18 16:50",
    generatedBy: "Col. A. Sharma (Result Admin)",
    fileSize: "2.4 MB",
    isProvisional: false,
  },
  {
    id: "doc-mr-cse201",
    kind: "MARKS_REGISTER",
    documentCode: "NDA/REG/MR/CSE201",
    title: "Official Subject Marks Register (CSE201 — Data Structures)",
    description: "Component-wise assessment breakup (Theory, Lab, CA-1, CA-2), instructor signatures, and moderation trail.",
    targetScope: "CSE201 • Semester Exam (Theory)",
    version: "2.1",
    lastGenerated: "2026-02-15 12:30",
    generatedBy: "Dr. Neha Kulkarni (Instructor)",
    fileSize: "840 KB",
    isProvisional: false,
  },
  {
    id: "doc-gr-sem2",
    kind: "GRADE_REGISTER",
    documentCode: "NDA/REG/GR/154/SEM2",
    title: "Academic Grade Register (Course 154)",
    description: "Relative grade distribution summary, grade point averages, and standing order citations.",
    targetScope: "Course 154 • All Streams",
    version: "1.0",
    lastGenerated: "2026-02-18 17:10",
    generatedBy: "Col. A. Sharma (Result Admin)",
    fileSize: "1.8 MB",
    isProvisional: false,
  },
  {
    id: "doc-transcript-prov",
    kind: "ACADEMIC_TRANSCRIPT",
    documentCode: "NDA/DOC/TRANS/PROV",
    title: "Provisional Academic Grade Transcript Template",
    description: "Semester-wise cumulative transcript format for cadet graduation and university degree processing.",
    targetScope: "Individual Cadet Scope",
    version: "PROV-2026",
    lastGenerated: "2026-01-20 10:15",
    generatedBy: "System (Template Master)",
    fileSize: "450 KB",
    isProvisional: true,
    provisionalNote: "PROVISIONAL TEMPLATE: Awaiting final Academic Council sealing format. Valid only for internal evaluation audits.",
  },
  {
    id: "doc-dossier-cdt",
    kind: "CADET_DOSSIER",
    documentCode: "NDA/DOC/DOSSIER/MASTER",
    title: "Comprehensive Cadet Academic Dossier",
    description: "Multi-term historical performance record including PT, drill, academic scores, and term rankings.",
    targetScope: "Term I through Term VI",
    version: "1.2",
    lastGenerated: "2026-02-14 09:00",
    generatedBy: "Cadet Records Section",
    fileSize: "3.1 MB",
    isProvisional: false,
  },
  {
    id: "doc-annexure-mod",
    kind: "EXAM_ANNEXURE",
    documentCode: "NDA/DOC/ANNEX/2026-A",
    title: "Statutory Moderation Committee Annexure & Minutes",
    description: "Formal meeting minutes, scrutinized answer script citations, and approved grade moderation offsets.",
    targetScope: "End-Semester Examination Board",
    version: "1.0",
    lastGenerated: "2026-02-16 14:00",
    generatedBy: "Col. Arvind Sharma (HoF)",
    fileSize: "1.2 MB",
    isProvisional: false,
  },
];

export async function fetchDocumentCatalog(): Promise<DocumentItem[]> {
  try {
    return await apiRequest<DocumentItem[]>("/api/v1/documents/catalog");
  } catch {
    return DOCUMENT_CATALOG;
  }
}
