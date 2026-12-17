# NDA ASTRA — Route & Functionality Verification Matrix

**Branch:** `main`  
**Verified Against:** Empty working PostgreSQL database (`@nda/api` on `http://localhost:4000`, `@nda/web` on `http://localhost:5173`)

## Status Legend
- **Implemented and browser-verified**
- **Implemented but awaiting populated-data testing**
- **Backend dependency**
- **NDA policy dependency**
- **Not implemented**

---

## Module & Route Matrix

| Module | Submodule | Canonical Route | Legacy Alias | Horizontal Nav | Backend Endpoint(s) | Status |
|---|---|---|---|---|---|---|
| **Dashboard** | Overview | `/dashboard` | `/` | — | `GET /api/v1/dashboard/overview`, `GET /api/v1/masters/academic-years` | Implemented but awaiting populated-data testing |
| **Cadet Registry** | All Cadets | `/cadets` | — | — | `GET /api/v1/cadets`, `GET /api/v1/cadets/stats` | Implemented but awaiting populated-data testing |
| **Cadet Registry** | Add New Cadet | `/cadets?action=new` | — | — | `POST /api/v1/cadets` | Implemented but awaiting populated-data testing |
| **Cadet Registry** | Bulk Upload | `/cadets?action=import` | — | — | `POST /api/v1/cadets/import/preview`, `/commit` | Implemented but awaiting populated-data testing |
| **Cadet Registry** | Cadet Classes & Squadrons | `/cadets?tab=classes` | `/cadets/class-allotment` | — | `GET /api/v1/cadets`, `POST /api/v1/cadets/:id/allocate` | Implemented but awaiting populated-data testing |
| **Academic Setup** | Streams, Courses, Semesters, Subjects, Squadrons, Classes, Curriculum, Allotment Rules | `/academics/:tab` | `/academics` | `AcademicNavTabs` (8 tabs) | `GET/POST/PATCH /api/v1/masters/*`, `/api/v1/curricula`, `/api/v1/allotment/*` | Implemented but awaiting populated-data testing |
| **Faculty & Instructors** | Directory, Subject Assignments, Class Assignments, HoF/OIC, Accounts | `/faculty`, `/faculty/:tab` | — | `FacultyNavTabs` (5 tabs) | `GET/POST/PATCH /api/v1/faculty/*` | Implemented but awaiting populated-data testing |
| **Examinations** | Exam Types, Schedule, Assessment & Weightage, Subject Max Marks, Status & Control | `/examinations/:tab` | `/examinations` | `ExamNavTabs` (5 tabs) | `GET/POST/PATCH /api/v1/examinations/*` | Implemented but awaiting populated-data testing |
| **Marks Management** | Entry, Entry Status, Corrections, Locking, Audit History | `/marks/:tab` | `/marks` | `MarksNavTabs` (5 tabs) | `GET/POST /api/v1/marks/*` | Implemented but awaiting populated-data testing |
| **Results & Grading** | Overview, Compile, Policies, Reconciliation, Publication, History | `/results`, `/results/:tab` | — | `ModuleNavigation` (6 tabs) | `GET/POST /api/v1/results/*`, `/api/v1/grading-policies/versions` | Implemented but awaiting populated-data testing |
| **Moderation & Approval** | Moderation Queue | `/moderation/queue` | `/moderation` | `ModuleNavigation` (3 tabs) | `GET /api/v1/moderation/eligible`, `POST /api/v1/moderation/requests` | Implemented but awaiting populated-data testing |
| **Moderation & Approval** | Pending Requests | `/moderation/pending` | `/moderation?tab=pending` | `ModuleNavigation` (3 tabs) | `GET /api/v1/moderation/requests`, `POST /api/v1/moderation/requests/:id/decide` | Implemented but awaiting populated-data testing |
| **Moderation & Approval** | Moderation Audit History | `/moderation/history` | `/moderation?tab=history` | `ModuleNavigation` (3 tabs) | `GET /api/v1/moderation/requests` | Implemented but awaiting populated-data testing |
| **Moderation & Approval** | Certificate Key & Moderation Adjustments | — | — | — | `POST /api/v1/moderation/certificate-key/verify` (501) | NDA policy dependency |
| **Reports & Analytics** | Report Centre | `/reports/centre` | `/reports` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports`, `GET /api/v1/reports/:code` | Implemented but awaiting populated-data testing |
| **Reports & Analytics** | Cadet-wise Performance | `/reports/cadet-performance` | `/reports?type=CADET_PERFORMANCE` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/cadet-wise`, `/academic-history` | Implemented but awaiting populated-data testing |
| **Reports & Analytics** | Squadron Merit Standing | `/reports/squadron-merit` | `/reports?type=SQUADRON_MERIT` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/squadron-wise`, `/merit` | Implemented but awaiting populated-data testing |
| **Reports & Analytics** | Course Master Summary | `/reports/course-summary` | `/reports?type=COURSE_SUMMARY` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/course-wise`, `/end-of-term` | Implemented but awaiting populated-data testing |
| **Reports & Analytics** | Torch List (Directive Review) | `/reports/torch-list` | `/reports?type=TORCH_LIST` | `ModuleNavigation` (5 tabs) | `GET /api/v1/reports/torch-list` (501) | NDA policy dependency |
| **Documents & Registers** | Official Document Registers | `/documents/registers` | `/documents` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents`, `GET /api/v1/documents/history` | Implemented but awaiting populated-data testing |
| **Documents & Registers** | Tabulation Register (TR) | `/documents/tabulation` | `/documents?filter=TABULATION_REGISTER` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents/tabulation` | Implemented but awaiting populated-data testing |
| **Documents & Registers** | Marks Register | `/documents/marks-register` | `/documents?filter=MARKS_REGISTER` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents/marks-register` | Implemented but awaiting populated-data testing |
| **Documents & Registers** | Cadet Academic Transcript | `/documents/transcript` | `/documents?filter=TRANSCRIPT` | `ModuleNavigation` (4 tabs) | `GET /api/v1/documents/transcript/:cadetId` | Implemented but awaiting populated-data testing |
| **Documents & Registers** | Migration Certificate & ADBD Papers | — | — | — | `GET /api/v1/documents` (`blocked`) | NDA policy dependency |
| **Administration** | Users, Roles, Sessions, Audit, Backups, Gateways/HSM, Settings | `/admin/:tab` | `/admin` | `AdminNavTabs` (7 tabs) | `GET/POST /api/v1/admin/*` | Implemented but awaiting populated-data testing |
