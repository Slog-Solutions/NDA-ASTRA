# NDA ASTRA — Route & Functionality Verification Matrix

**Branch:** `main`  
**Verified Against:** Empty working PostgreSQL database (`@nda/api` on `http://localhost:4000`, `@nda/web` Vite dev server on `http://localhost:5173`)  
**Browser Engine:** Headless Chrome CDP (`1920×1080` across all 21 routes + `1366×768` responsive checks; `0` console errors, `0` horizontal overflow)

## Status Legend
- **Implemented and browser-verified**
- **Implemented but awaiting populated-data testing**
- **Backend dependency**
- **NDA policy dependency**
- **Not implemented**

---

## Module & Route Matrix

| Module | Submodule | Canonical Route | Legacy Alias | Horizontal Nav | Backend Endpoint(s) | Status | Screenshot |
|---|---|---|---|---|---|---|---|
| **Dashboard** | Overview | `/dashboard` | `/` | — | `GET /api/v1/dashboard/overview`, `/api/v1/masters/academic-years` | Implemented and browser-verified | `qa_dashboard.png` |
| **Cadet Registry** | All Cadets | `/cadets` | — | — | `GET /api/v1/cadets`, `/api/v1/cadets/stats` | Implemented and browser-verified | `qa_cadets.png` |
| **Cadet Registry** | Cadet Classes & Squadrons | `/cadets?tab=classes` | `/cadets/class-allotment` | — | `GET /api/v1/cadets`, `POST /api/v1/cadets/:id/allocate` | Implemented and browser-verified | `qa_cadets_classes.png` |
| **Academic Setup** | Streams, Courses, Semesters, Subjects, Squadrons, Classes, Curriculum, Allotment Rules | `/academics/:tab` | `/academics` | `AcademicNavTabs` (8 tabs) | `GET/POST/PATCH /api/v1/masters/*`, `/curricula`, `/allotment/*` | Implemented and browser-verified | `qa_academics_subjects.png` |
| **Faculty & Instructors** | Directory, Subject Assignments, Class Assignments, HoF/OIC, Accounts | `/faculty`, `/faculty/:tab` | — | `NdaTabs` (5 tabs) | `GET/POST/PATCH /api/v1/faculty/*` | Implemented and browser-verified | `qa_faculty.png` |
| **Examinations** | Exam Types, Schedule, Assessment & Weightage, Subject Max Marks, Status & Control | `/examinations/:tab` | `/examinations` | `NdaTabs` (5 tabs) | `GET/POST/PATCH /api/v1/examinations/*` | Implemented and browser-verified | `qa_examinations.png` |
| **Marks Management** | Entry, Entry Status, Corrections, Locking, Audit History | `/marks/:tab` | `/marks` | `NdaTabs` (5 tabs) | `GET/POST /api/v1/marks/*`, `/assessments/:id/import/*` | Implemented and browser-verified | `qa_marks.png` |
| **Results & Grading** | Overview, Compile, Policies, Reconciliation, Publication, History | `/results`, `/results/:tab` | — | `ModuleNavigation` (6 tabs) | `GET/POST /api/v1/results/*`, `/grading-policies/versions` | Implemented and browser-verified | `qa_results.png`, `qa_results_1366.png` |
| **Moderation & Approval** | Moderation Queue | `/moderation/queue` | `/moderation` | `ModuleNavigation` (3 tabs) | `GET /api/v1/moderation/eligible`, `POST /requests` | Implemented and browser-verified | `qa_moderation_queue.png`, `qa_moderation_1366.png` |
| **Moderation & Approval** | Pending Requests | `/moderation/pending` | `/moderation?tab=pending` | `ModuleNavigation` (3 tabs) | `GET /api/v1/moderation/requests`, `POST /requests/:id/decide` | Implemented and browser-verified | `qa_moderation_pending.png` |
| **Moderation & Approval** | Moderation Audit History | `/moderation/history` | `/moderation?tab=history` | `ModuleNavigation` (3 tabs) | `GET /api/v1/moderation/requests` | Implemented and browser-verified | `qa_moderation_history.png` |
| **Moderation & Approval** | Certificate Key & Moderation Adjustments | — | — | — | `POST /api/v1/moderation/certificate-key/verify` (501) | NDA policy dependency | — |
| **Reports & Analytics** | Report Centre | `/reports/centre` | `/reports` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports`, `/api/v1/reports/:code` | Implemented and browser-verified | `qa_reports_centre.png` |
| **Reports & Analytics** | Cadet-wise Performance | `/reports/cadet-performance` | `/reports?type=CADET_PERFORMANCE` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/cadet-wise`, `/academic-history` | Implemented and browser-verified | `qa_reports_cadet.png` |
| **Reports & Analytics** | Squadron Merit Standing | `/reports/squadron-merit` | `/reports?type=SQUADRON_MERIT` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/squadron-wise`, `/merit` | Implemented and browser-verified | `qa_reports_squadron.png` |
| **Reports & Analytics** | Course Master Summary | `/reports/course-summary` | `/reports?type=COURSE_SUMMARY` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/course-wise`, `/end-of-term` | Implemented and browser-verified | `qa_reports_course.png` |
| **Reports & Analytics** | Torch List (Directive Review) | `/reports/torch-list` | `/reports?type=TORCH_LIST` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/torch-list` (501) | NDA policy dependency | `qa_reports_torch.png` |
| **Documents & Registers** | Official Document Registers | `/documents/registers` | `/documents` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents`, `/api/v1/documents/history` | Implemented and browser-verified | `qa_documents_registers.png`, `qa_documents_1366.png` |
| **Documents & Registers** | Tabulation Register (TR) | `/documents/tabulation` | `/documents?filter=TABULATION_REGISTER` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents/tabulation` | Implemented and browser-verified | `qa_documents_tabulation.png` |
| **Documents & Registers** | Marks Register | `/documents/marks-register` | `/documents?filter=MARKS_REGISTER` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents/marks-register` | Implemented and browser-verified | `qa_documents_marks.png` |
| **Documents & Registers** | Cadet Academic Transcript | `/documents/transcript` | `/documents?filter=TRANSCRIPT` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents/transcript/:cadetId` | Implemented and browser-verified | `qa_documents_transcript.png` |
| **Documents & Registers** | Migration Certificate & ADBD Papers | — | — | — | `GET /api/v1/documents` (`blocked`) | NDA policy dependency | — |
| **Administration** | Users, Roles, Sessions, Audit, Backups, Gateways/HSM, Settings | `/admin/:tab` | `/admin` | `AdminNavTabs` → `ModuleNavigation` (7 tabs) | `GET/POST /api/v1/admin/*` | Implemented and browser-verified | `qa_admin_users.png` |
| **Cadet Portal** | Published Results, SGPA, CGPA | `/cadet-portal` | — | — | `GET /api/v1/portal/results` | Implemented but awaiting populated-data testing | — |
