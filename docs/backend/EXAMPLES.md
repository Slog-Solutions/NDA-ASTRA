# Real API examples

> Captured from a running server seeded with **fictional demo data** (`pnpm db:seed`). Lists are trimmed to 2 items. Regenerate: `node infra/scripts/capture-examples.mjs`.

## Login (success sets an HttpOnly cookie; body carries no token)
**POST /api/v1/auth/login** · as `anonymous`
```json
// request
{
  "username": "demo.resultadmin",
  "password": "Z5EBPmtE-BDip2nw"
}
```
**→ 200**
```json
{
  "ok": true,
  "previousLogin": null
}
```

## Login (failure — identical for unknown user and wrong password)
**POST /api/v1/auth/login** · as `anonymous`
```json
// request
{
  "username": "nobody",
  "password": "wrong-password-1"
}
```
**→ 401**
```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid username or password",
    "requestId": "6637789f-4e3c-4ce7-9681-1d6e3480fbec"
  }
}
```

## Current user, permissions and CSRF token
**GET /api/v1/auth/me** · as `demo.resultadmin`

**→ 200**
```json
{
  "user": {
    "id": "98ae3bea-ed17-449e-97c9-d4b044057284",
    "username": "demo.resultadmin",
    "displayName": "Demo Result Admin",
    "roles": [
      "RESULT_ADMIN"
    ],
    "facultyId": null
  },
  "permissions": [
    "cadet.status_change",
    "examination.read"
  ],
  "mustChangePassword": false,
  "csrfToken": "hal3JGXIG7YlpklV8vnyxnZccS0lPHIy"
}
```

## Unauthenticated request
**GET /api/v1/cadets** · as `anonymous`

**→ 401**
```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Authentication required",
    "requestId": "a0ea8787-7156-4428-9dd6-a1484e691e14"
  }
}
```

## Cadet list (search, filter, sort, paginate)
**GET /api/v1/cadets?q=Demo&sortBy=academyNumber&sortDir=desc&pageSize=2** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [
    {
      "id": "44f7ddb7-1e56-428d-a6bc-b3bea1849d2f",
      "academyNumber": "DEMO-0012",
      "fullName": "Demo Cadet Twelve",
      "fullNameHindi": "डेमो कैडेट 12",
      "status": "ACTIVE",
      "isDemo": true,
      "squadron": {
        "code": "DEMO-SQN-3",
        "name": "Demo Squadron 3"
      },
      "course": {
        "code": "DEMO-COURSE-A",
        "name": "Demo Course A (fictional batch)"
      },
      "currentClass": {
        "code": "DEMO-CLS-B",
        "name": "Demo Class B"
      }
    },
    {
      "id": "c2f7b0c3-a0ed-448d-9315-9c4b381ccb0e",
      "academyNumber": "DEMO-0011",
      "fullName": "Demo Cadet Eleven",
      "fullNameHindi": "डेमो कैडेट 11",
      "status": "ACTIVE",
      "isDemo": true,
      "squadron": {
        "code": "DEMO-SQN-2",
        "name": "Demo Squadron 2"
      },
      "course": {
        "code": "DEMO-COURSE-A",
        "name": "Demo Course A (fictional batch)"
      },
      "currentClass": {
        "code": "DEMO-CLS-B",
        "name": "Demo Class B"
      }
    }
  ],
  "page": 1,
  "pageSize": 2,
  "total": 12,
  "pages": 6
}
```

## Cadet list as an instructor — only cadets of assigned classes
**GET /api/v1/cadets?pageSize=2** · as `demo.instructor1`

**→ 200**
```json
{
  "items": [
    {
      "id": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
      "academyNumber": "DEMO-0001",
      "fullName": "Demo Cadet One",
      "fullNameHindi": "डेमो कैडेट 1",
      "status": "ACTIVE",
      "isDemo": true,
      "squadron": {
        "code": "DEMO-SQN-1",
        "name": "Demo Squadron 1"
      },
      "course": {
        "code": "DEMO-COURSE-A",
        "name": "Demo Course A (fictional batch)"
      },
      "currentClass": {
        "code": "DEMO-CLS-A",
        "name": "Demo Class A"
      }
    },
    {
      "id": "9ba63a8b-9c1c-4040-ba1a-e04c057fd9ef",
      "academyNumber": "DEMO-0002",
      "fullName": "Demo Cadet Two",
      "fullNameHindi": "डेमो कैडेट 2",
      "status": "ACTIVE",
      "isDemo": true,
      "squadron": {
        "code": "DEMO-SQN-2",
        "name": "Demo Squadron 2"
      },
      "course": {
        "code": "DEMO-COURSE-A",
        "name": "Demo Course A (fictional batch)"
      },
      "currentClass": {
        "code": "DEMO-CLS-A",
        "name": "Demo Class A"
      }
    }
  ],
  "page": 1,
  "pageSize": 2,
  "total": 8,
  "pages": 4
}
```

## Cadet list as an unassigned-class instructor
**GET /api/v1/cadets?pageSize=2** · as `demo.instructor2`

**→ 200**
```json
{
  "items": [
    {
      "id": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
      "academyNumber": "DEMO-0001",
      "fullName": "Demo Cadet One",
      "fullNameHindi": "डेमो कैडेट 1",
      "status": "ACTIVE",
      "isDemo": true,
      "squadron": {
        "code": "DEMO-SQN-1",
        "name": "Demo Squadron 1"
      },
      "course": {
        "code": "DEMO-COURSE-A",
        "name": "Demo Course A (fictional batch)"
      },
      "currentClass": {
        "code": "DEMO-CLS-A",
        "name": "Demo Class A"
      }
    },
    {
      "id": "9ba63a8b-9c1c-4040-ba1a-e04c057fd9ef",
      "academyNumber": "DEMO-0002",
      "fullName": "Demo Cadet Two",
      "fullNameHindi": "डेमो कैडेट 2",
      "status": "ACTIVE",
      "isDemo": true,
      "squadron": {
        "code": "DEMO-SQN-2",
        "name": "Demo Squadron 2"
      },
      "course": {
        "code": "DEMO-COURSE-A",
        "name": "Demo Course A (fictional batch)"
      },
      "currentClass": {
        "code": "DEMO-CLS-A",
        "name": "Demo Class A"
      }
    }
  ],
  "page": 1,
  "pageSize": 2,
  "total": 8,
  "pages": 4
}
```

## Cadet statistics
**GET /api/v1/cadets/stats** · as `demo.resultadmin`

**→ 200**
```json
{
  "total": 12,
  "byStatus": {
    "ACTIVE": 12
  },
  "bySquadron": [
    {
      "squadronId": "1b124c98-fcfa-43b3-88f5-62b0b76cb6c3",
      "code": "DEMO-SQN-3",
      "count": 4
    },
    {
      "squadronId": "09ad7d71-21d1-4dbd-9c13-462b065b6f67",
      "code": "DEMO-SQN-2",
      "count": 4
    }
  ],
  "byCourse": [
    {
      "courseId": "a186f75f-7f78-4f0e-830b-400a954bd59a",
      "code": "DEMO-COURSE-A",
      "count": 12
    }
  ],
  "hindiStudied": 0,
  "withPhoto": 0,
  "withoutPhoto": 12
}
```

## Create cadet — validation error
**POST /api/v1/cadets** · as `demo.resultadmin`
```json
// request
{
  "academyNumber": "",
  "fullName": "x"
}
```
**→ 400**
```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      {
        "path": "academyNumber",
        "message": "String must contain at least 1 character(s)"
      }
    ],
    "requestId": "a844626b-e0ed-417f-8588-933ff7bce1e1"
  }
}
```

## Dashboard overview (administrator)
**GET /api/v1/dashboard/overview** · as `demo.resultadmin`

**→ 200**
```json
{
  "faculty": {
    "active": 2
  },
  "examinations": {
    "total": 6,
    "byStatus": {
      "OPEN": 6
    }
  },
  "subjects": {
    "active": 3,
    "total": 3
  },
  "cadets": {
    "total": 12,
    "active": 12,
    "scoped": false
  },
  "academics": {
    "activeStreams": 4,
    "activeCourses": 1,
    "activeClasses": 2,
    "activeSquadrons": 3
  }
}
```

## Dashboard overview (instructor, scoped)
**GET /api/v1/dashboard/overview** · as `demo.instructor1`

**→ 200**
```json
{
  "academics": {
    "activeStreams": 4,
    "activeCourses": 1,
    "activeClasses": 2,
    "activeSquadrons": 3
  },
  "faculty": {
    "active": 2
  },
  "subjects": {
    "active": 3,
    "total": 3
  },
  "examinations": {
    "total": 6,
    "byStatus": {
      "OPEN": 6
    }
  },
  "cadets": {
    "total": 8,
    "active": 8,
    "scoped": true
  }
}
```

## Dashboard performance (no runs yet → empty, honest)
**GET /api/v1/dashboard/performance** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [],
  "note": "No result runs are visible to you yet."
}
```

## Dashboard compilation status
**GET /api/v1/dashboard/compilation-status** · as `demo.resultadmin`

**→ 200**
```json
{
  "byState": {},
  "recentRuns": [],
  "classReadiness": [
    {
      "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "code": "DEMO-CLS-A",
      "assessments": 6,
      "fullySubmitted": 0,
      "readyToCompile": false
    },
    {
      "classGroupId": "7b49e5fb-7191-431c-be0e-55031f96d9f8",
      "code": "DEMO-CLS-B",
      "assessments": 0,
      "fullySubmitted": 0,
      "readyToCompile": false
    }
  ]
}
```

## Dashboard upcoming examinations
**GET /api/v1/dashboard/upcoming-examinations** · as `demo.resultadmin`

**→ 200**
```json
{
  "schedules": [],
  "marksEntryDeadlines": []
}
```

## Dashboard recent activities
**GET /api/v1/dashboard/recent-activities?limit=3** · as `demo.resultadmin`

**→ 200**
```json
{
  "scope": "all",
  "items": []
}
```

## Assessments visible to an instructor
**GET /api/v1/marks/assessments** · as `demo.instructor1`

**→ 200**
```json
{
  "items": [
    {
      "id": "09465149-f065-4f1b-89f1-addf6db3eb14",
      "subjectId": "24b11808-e4ec-4246-9c9b-a0cf6b83cea6",
      "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "examTypeId": "dea08385-a0ac-46a2-b4b6-08874dca6d0f",
      "title": "CAT-1",
      "maxMarks": 50,
      "weightage": 30,
      "status": "OPEN",
      "entryOpensAt": null,
      "entryClosesAt": null,
      "autoLockAt": null,
      "version": 1,
      "category": null,
      "policyVersionId": null,
      "isDemo": true,
      "createdAt": "2026-11-24T12:44:25.379Z",
      "updatedAt": "2026-11-24T12:44:25.379Z"
    },
    {
      "id": "304726e4-31d9-4eac-981a-5e2292cf53fb",
      "subjectId": "24b11808-e4ec-4246-9c9b-a0cf6b83cea6",
      "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "examTypeId": "f4bf5361-c018-42e2-8120-9870ef93af48",
      "title": "Semester Exam",
      "maxMarks": 100,
      "weightage": 70,
      "status": "OPEN",
      "entryOpensAt": null,
      "entryClosesAt": null,
      "autoLockAt": null,
      "version": 1,
      "category": null,
      "policyVersionId": null,
      "isDemo": true,
      "createdAt": "2026-11-24T12:44:25.399Z",
      "updatedAt": "2026-11-24T12:44:25.399Z"
    }
  ]
}
```

## Marks roster
**GET /api/v1/marks/assessments/09465149-f065-4f1b-89f1-addf6db3eb14/roster** · as `demo.instructor1`

**→ 200**
```json
{
  "assessment": {
    "id": "09465149-f065-4f1b-89f1-addf6db3eb14",
    "title": "CAT-1",
    "maxMarks": 50,
    "weightage": 30,
    "status": "OPEN",
    "version": 1,
    "subject": {
      "id": "24b11808-e4ec-4246-9c9b-a0cf6b83cea6",
      "code": "DEMO-MTH101",
      "name": "Demo Mathematics I",
      "departmentId": "9beab853-b9d6-4eab-8609-c6f6881c3ce4",
      "active": true,
      "isDemo": true,
      "createdAt": "2026-11-24T12:44:25.345Z",
      "updatedAt": "2026-11-24T12:44:25.345Z"
    },
    "classGroup": {
      "id": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "code": "DEMO-CLS-A",
      "name": "Demo Class A",
      "courseId": "a186f75f-7f78-4f0e-830b-400a954bd59a",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "active": true,
      "isDemo": true
    },
    "examType": "Demo Continuous Assessment",
    "entryClosesAt": null,
    "autoLockAt": null,
    "entryClosesAtIst": null,
    "autoLockAtIst": null
  },
  "lock": {
    "locked": false,
    "reason": null,
    "source": "NONE",
    "lockId": null
  },
  "canEnter": true,
  "rows": [
    {
      "cadet": {
        "id": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
        "academyNumber": "DEMO-0001",
        "fullName": "Demo Cadet One",
        "fullNameHindi": "डेमो कैडेट 1",
        "squadron": {
          "code": "DEMO-SQN-1"
        }
      },
      "entry": null
    },
    {
      "cadet": {
        "id": "9ba63a8b-9c1c-4040-ba1a-e04c057fd9ef",
        "academyNumber": "DEMO-0002",
        "fullName": "Demo Cadet Two",
        "fullNameHindi": "डेमो कैडेट 2",
        "squadron": {
          "code": "DEMO-SQN-2"
        }
      },
      "entry": null
    }
  ]
}
```

## Marks save — row error (nothing is written)
**PUT /api/v1/marks/assessments/09465149-f065-4f1b-89f1-addf6db3eb14/entries** · as `demo.instructor1`
```json
// request
{
  "entries": [
    {
      "cadetId": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
      "marks": 9999
    }
  ]
}
```
**→ 409**
```json
{
  "error": {
    "code": "ROW_ERRORS",
    "message": "Some rows could not be saved; nothing was written",
    "details": [
      {
        "cadetId": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
        "code": "EXCEEDS_MAX",
        "message": "Marks cannot exceed maximum (50)"
      }
    ],
    "requestId": "25cdbcf7-b4e7-4758-b75a-53383b4a47e5"
  }
}
```

## Marks roster for an unassigned instructor
**GET /api/v1/marks/assessments/09465149-f065-4f1b-89f1-addf6db3eb14/roster** · as `demo.instructor2`

**→ 403**
```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not assigned to this subject and class",
    "requestId": "099be38a-1467-4c5e-b2c9-afe76ff21b00"
  }
}
```

## Policy versions (the fictional DEMO policy is flagged and can never be confirmed)
**GET /api/v1/policies/versions** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [
    {
      "id": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
      "policyId": "00dde6dc-cb37-407a-a00b-2fea845fc85c",
      "version": 1,
      "status": "DEMO",
      "mode": "ABSOLUTE",
      "roundingDecimals": 2,
      "roundingMode": "HALF_UP",
      "config": null,
      "confirmedBy": null,
      "confirmedAt": null,
      "effectiveFrom": null,
      "effectiveTo": null,
      "createdAt": "2026-11-24T12:44:25.514Z",
      "createdById": null,
      "policy": {
        "id": "00dde6dc-cb37-407a-a00b-2fea845fc85c",
        "code": "DEMO-GRADING",
        "kind": "GRADING",
        "name": "FICTIONAL DEMO POLICY — NOT AN NDA POLICY"
      },
      "bands": [
        {
          "grade": "A",
          "minPercent": 80,
          "maxPercent": null,
          "gradePoint": 4,
          "isPass": true
        },
        {
          "grade": "B",
          "minPercent": 65,
          "maxPercent": null,
          "gradePoint": 3,
          "isPass": true
        }
      ],
      "_count": {
        "runs": 0,
        "assignments": 0
      },
      "usableForFinalResults": false
    }
  ]
}
```

## Classes
**GET /api/v1/masters/classes** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [
    {
      "id": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "code": "DEMO-CLS-A",
      "name": "Demo Class A",
      "courseId": "a186f75f-7f78-4f0e-830b-400a954bd59a",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "active": true,
      "isDemo": true,
      "course": {
        "code": "DEMO-COURSE-A"
      },
      "semester": {
        "label": "DEMO Semester 1"
      },
      "_count": {
        "allocations": 8
      }
    },
    {
      "id": "7b49e5fb-7191-431c-be0e-55031f96d9f8",
      "code": "DEMO-CLS-B",
      "name": "Demo Class B",
      "courseId": "a186f75f-7f78-4f0e-830b-400a954bd59a",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "active": true,
      "isDemo": true,
      "course": {
        "code": "DEMO-COURSE-A"
      },
      "semester": {
        "label": "DEMO Semester 1"
      },
      "_count": {
        "allocations": 4
      }
    }
  ],
  "page": 1,
  "pageSize": 25,
  "total": 2,
  "pages": 1
}
```

## Assessments with their full academic context
**GET /api/v1/examinations/assessments?pageSize=2** · as `demo.examadmin`

**→ 200**
```json
{
  "items": [
    {
      "id": "0ce28b5c-66dc-43b2-8e28-3daf43e75588",
      "subjectId": "ceb5e43e-4c9e-45e8-8775-68764fef55b2",
      "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "examTypeId": "dea08385-a0ac-46a2-b4b6-08874dca6d0f",
      "title": "CAT-1",
      "maxMarks": 50,
      "weightage": 30,
      "status": "OPEN",
      "entryOpensAt": null,
      "entryClosesAt": null,
      "autoLockAt": null,
      "version": 1,
      "category": null,
      "policyVersionId": null,
      "isDemo": true,
      "createdAt": "2026-11-24T12:44:25.401Z",
      "updatedAt": "2026-11-24T12:44:25.401Z"
    },
    {
      "id": "af2dd5ab-de3a-4962-abc5-09c93f0eb608",
      "subjectId": "ceb5e43e-4c9e-45e8-8775-68764fef55b2",
      "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "examTypeId": "f4bf5361-c018-42e2-8120-9870ef93af48",
      "title": "Semester Exam",
      "maxMarks": 100,
      "weightage": 70,
      "status": "OPEN",
      "entryOpensAt": null,
      "entryClosesAt": null,
      "autoLockAt": null,
      "version": 1,
      "category": null,
      "policyVersionId": null,
      "isDemo": true,
      "createdAt": "2026-11-24T12:44:25.403Z",
      "updatedAt": "2026-11-24T12:44:25.403Z"
    }
  ],
  "page": 1,
  "pageSize": 2,
  "total": 6,
  "pages": 3
}
```

## Assessment weightages per subject
**GET /api/v1/assessment-weightages?classGroupId=7367cab8-aef0-4cb7-b729-9c1979c3a46c** · as `demo.examadmin`

**→ 200**
```json
{
  "items": [
    {
      "subject": {
        "code": "DEMO-ENG101",
        "name": "Demo English Communication"
      },
      "classGroup": "DEMO-CLS-A",
      "semester": "DEMO Semester 1",
      "assessments": [
        {
          "id": "0ce28b5c-66dc-43b2-8e28-3daf43e75588",
          "title": "CAT-1",
          "examType": "Demo Continuous Assessment",
          "maxMarks": 50,
          "weightage": 30,
          "version": 1
        },
        {
          "id": "af2dd5ab-de3a-4962-abc5-09c93f0eb608",
          "title": "Semester Exam",
          "examType": "Demo Semester Exam",
          "maxMarks": 100,
          "weightage": 70,
          "version": 1
        }
      ],
      "totalWeightage": 100,
      "balance": "EQUALS_100"
    },
    {
      "subject": {
        "code": "DEMO-MTH101",
        "name": "Demo Mathematics I"
      },
      "classGroup": "DEMO-CLS-A",
      "semester": "DEMO Semester 1",
      "assessments": [
        {
          "id": "09465149-f065-4f1b-89f1-addf6db3eb14",
          "title": "CAT-1",
          "examType": "Demo Continuous Assessment",
          "maxMarks": 50,
          "weightage": 30,
          "version": 1
        },
        {
          "id": "304726e4-31d9-4eac-981a-5e2292cf53fb",
          "title": "Semester Exam",
          "examType": "Demo Semester Exam",
          "maxMarks": 100,
          "weightage": 70,
          "version": 1
        }
      ],
      "totalWeightage": 100,
      "balance": "EQUALS_100"
    }
  ],
  "note": "Whether weightages must total exactly 100 is an NDA decision (pending); only totals above 100 are refused."
}
```

## Instructor work queue (built only from the caller's own assignments)
**GET /api/v1/faculty/marks-work** · as `demo.instructor1`

**→ 200**
```json
{
  "assignments": 2,
  "items": [
    {
      "assessmentId": "09465149-f065-4f1b-89f1-addf6db3eb14",
      "title": "CAT-1",
      "examType": "Demo Continuous Assessment",
      "subject": {
        "code": "DEMO-MTH101",
        "name": "Demo Mathematics I"
      },
      "classGroup": {
        "code": "DEMO-CLS-A",
        "name": "Demo Class A"
      },
      "maxMarks": 50,
      "status": "OPEN",
      "rosterSize": 8,
      "entered": 0,
      "drafts": 0,
      "submitted": 0,
      "missing": 8,
      "lock": {
        "locked": false,
        "reason": null,
        "source": "NONE",
        "lockId": null
      },
      "nextAction": "ENTER_MARKS",
      "entryOpensAt": null,
      "entryClosesAt": null,
      "autoLockAt": null,
      "entryOpensAtIst": null
    },
    {
      "assessmentId": "304726e4-31d9-4eac-981a-5e2292cf53fb",
      "title": "Semester Exam",
      "examType": "Demo Semester Exam",
      "subject": {
        "code": "DEMO-MTH101",
        "name": "Demo Mathematics I"
      },
      "classGroup": {
        "code": "DEMO-CLS-A",
        "name": "Demo Class A"
      },
      "maxMarks": 100,
      "status": "OPEN",
      "rosterSize": 8,
      "entered": 0,
      "drafts": 0,
      "submitted": 0,
      "missing": 8,
      "lock": {
        "locked": false,
        "reason": null,
        "source": "NONE",
        "lockId": null
      },
      "nextAction": "ENTER_MARKS",
      "entryOpensAt": null,
      "entryClosesAt": null,
      "autoLockAt": null,
      "entryOpensAtIst": null
    }
  ]
}
```

## Pre-compilation validation report (classified issues; nothing is written)
**POST /api/v1/results/validate** · as `demo.resultadmin`
```json
// request
{
  "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
  "policyVersionId": "e0219e12-7fe2-455f-9d23-d8c2a7d23337"
}
```
**→ 200**
```json
{
  "reports": [
    {
      "scope": {
        "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
        "classCode": "DEMO-CLS-A",
        "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
        "semesterLabel": "DEMO Semester 1"
      },
      "generatedAt": "2026-11-24T12:44:46.274Z",
      "generatedAtIst": "24 Nov 2026, 18:14 IST",
      "policy": {
        "defaultPolicyVersionId": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
        "used": [
          {
            "id": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
            "version": 1,
            "status": "DEMO",
            "name": "FICTIONAL DEMO POLICY — NOT AN NDA POLICY"
          }
        ]
      },
      "summary": {
        "blocking": 9,
        "warning": 7,
        "info": 0,
        "blocksCompile": false,
        "blocksApproval": true,
        "cadets": 8,
        "assessments": 6,
        "subjects": 3
      },
      "canCompile": true,
      "canApprove": false,
      "issues": [
        {
          "code": "MISSING_MARKS",
          "severity": "BLOCKING",
          "blocksCompile": false,
          "message": "8 cadet(s) have no marks for DEMO-ENG101 · CAT-1",
          "subjectCode": "DEMO-ENG101",
          "assessmentId": "0ce28b5c-66dc-43b2-8e28-3daf43e75588",
          "assessmentTitle": "CAT-1",
          "count": 8,
          "cadets": [
            {
              "cadetId": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
              "academyNumber": "DEMO-0001",
              "fullName": "Demo Cadet One"
            },
            {
              "cadetId": "9ba63a8b-9c1c-4040-ba1a-e04c057fd9ef",
              "academyNumber": "DEMO-0002",
              "fullName": "Demo Cadet Two"
            }
          ]
        },
        {
          "code": "MISSING_MARKS",
          "severity": "BLOCKING",
          "blocksCompile": false,
          "message": "8 cadet(s) have no marks for DEMO-ENG101 · Semester Exam",
          "subjectCode": "DEMO-ENG101",
          "assessmentId": "af2dd5ab-de3a-4962-abc5-09c93f0eb608",
          "assessmentTitle": "Semester Exam",
          "count": 8,
          "cadets": [
            {
              "cadetId": "122ac4bd-eb64-437e-82b0-ff367fcfd1f4",
              "academyNumber": "DEMO-0001",
              "fullName": "Demo Cadet One"
            },
            {
              "cadetId": "9ba63a8b-9c1c-4040-ba1a-e04c057fd9ef",
              "academyNumber": "DEMO-0002",
              "fullName": "Demo Cadet Two"
            }
          ]
        }
      ],
      "classificationNote": "Severities are proposed defaults; NDA-confirmed rules override them via the compilation.severity_overrides setting."
    }
  ],
  "skipped": [],
  "canCompileAll": true,
  "canApproveAll": false
}
```

## Compile (synchronous) - a preview under the DEMO policy
**POST /api/v1/results** · as `demo.resultadmin`
```json
// request
{
  "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
  "policyVersionId": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
  "idempotencyKey": "doc-example-1795524286354"
}
```
**→ 201**
```json
{
  "runs": [
    {
      "id": "81b1f762-ca38-4c2a-8b68-b1d9e8219c78",
      "scopeLabel": "DEMO-CLS-A / DEMO Semester 1",
      "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
      "policyVersionId": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
      "state": "COMPILED",
      "snapshotHash": "e85cdc3a3ffdfec4bc1cce1b9ffaf33e4e610f6d85718250a6915a26145712a9",
      "idempotencyKey": "doc-example-1795524286354:7367cab8-aef0-4cb7-b729-9c1979c3a46c",
      "isFinalizable": false,
      "notes": "At least one policy is not CONFIRMED: preview only, cannot be approved.",
      "startedById": "98ae3bea-ed17-449e-97c9-d4b044057284",
      "startedAt": "2026-11-24T12:44:46.421Z",
      "finishedAt": "2026-11-24T12:44:46.580Z",
      "scopeKey": "7367cab8-aef0-4cb7-b729-9c1979c3a46c:5da9e385-7408-4403-afd0-a8f445984666",
      "version": 1,
      "supersedesRunId": null,
      "stage": "DONE",
      "progressPct": 100
    }
  ],
  "skipped": [],
  "run": {
    "id": "81b1f762-ca38-4c2a-8b68-b1d9e8219c78",
    "scopeLabel": "DEMO-CLS-A / DEMO Semester 1",
    "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
    "semesterId": "5da9e385-7408-4403-afd0-a8f445984666",
    "policyVersionId": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
    "state": "COMPILED",
    "snapshotHash": "e85cdc3a3ffdfec4bc1cce1b9ffaf33e4e610f6d85718250a6915a26145712a9",
    "idempotencyKey": "doc-example-1795524286354:7367cab8-aef0-4cb7-b729-9c1979c3a46c",
    "isFinalizable": false,
    "notes": "At least one policy is not CONFIRMED: preview only, cannot be approved.",
    "startedById": "98ae3bea-ed17-449e-97c9-d4b044057284",
    "startedAt": "2026-11-24T12:44:46.421Z",
    "finishedAt": "2026-11-24T12:44:46.580Z",
    "scopeKey": "7367cab8-aef0-4cb7-b729-9c1979c3a46c:5da9e385-7408-4403-afd0-a8f445984666",
    "version": 1,
    "supersedesRunId": null,
    "stage": "DONE",
    "progressPct": 100
  },
  "replayed": false
}
```

## Run status / progress
**GET /api/v1/results/81b1f762-ca38-4c2a-8b68-b1d9e8219c78/status** · as `demo.resultadmin`

**→ 200**
```json
{
  "id": "81b1f762-ca38-4c2a-8b68-b1d9e8219c78",
  "state": "COMPILED",
  "stage": "DONE",
  "progressPct": 100,
  "error": null,
  "startedAt": "2026-11-24T12:44:46.421Z",
  "finishedAt": "2026-11-24T12:44:46.580Z",
  "blockingCount": 9,
  "warningCount": 7,
  "isFinalizable": false,
  "startedAtIst": "24 Nov 2026, 18:14 IST",
  "finishedAtIst": "24 Nov 2026, 18:14 IST",
  "done": true,
  "failed": false
}
```

## Why approval is refused for this run
**POST /api/v1/results/81b1f762-ca38-4c2a-8b68-b1d9e8219c78/advance** · as `demo.principal`
```json
// request
{
  "to": "APPROVED"
}
```
**→ 409**
```json
{
  "error": {
    "code": "ILLEGAL_TRANSITION",
    "message": "Illegal transition COMPILED → APPROVED",
    "details": {
      "from": "COMPILED",
      "to": "APPROVED"
    },
    "requestId": "bbb8ad13-861e-4369-bb55-00dbae6e7c81"
  }
}
```

## Illegal transition (a step cannot be skipped)
**POST /api/v1/results/81b1f762-ca38-4c2a-8b68-b1d9e8219c78/advance** · as `demo.principal`
```json
// request
{
  "to": "PUBLISHED"
}
```
**→ 403**
```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Moving a result to PUBLISHED requires results.publish",
    "requestId": "453a7b11-ed91-432d-b4ca-9c52cad1fc85"
  }
}
```

## State history
**GET /api/v1/results/81b1f762-ca38-4c2a-8b68-b1d9e8219c78/transitions** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [
    {
      "id": "b02019c9-ae29-4f42-bdd4-8330c5a2ee82",
      "runId": "81b1f762-ca38-4c2a-8b68-b1d9e8219c78",
      "fromState": "PENDING",
      "toState": "VALIDATING",
      "actorId": "98ae3bea-ed17-449e-97c9-d4b044057284",
      "reason": null,
      "approvalRef": null,
      "resultVersion": 1,
      "at": "2026-11-24T12:44:46.450Z",
      "atIst": "24 Nov 2026, 18:14 IST"
    },
    {
      "id": "b857ea67-7e7a-4ea6-9f1c-2294aa1c3e6c",
      "runId": "81b1f762-ca38-4c2a-8b68-b1d9e8219c78",
      "fromState": "VALIDATING",
      "toState": "COMPILING",
      "actorId": "98ae3bea-ed17-449e-97c9-d4b044057284",
      "reason": null,
      "approvalRef": null,
      "resultVersion": 1,
      "at": "2026-11-24T12:44:46.529Z",
      "atIst": "24 Nov 2026, 18:14 IST"
    }
  ]
}
```

## Duplicate active run for the same scope
**POST /api/v1/results** · as `demo.resultadmin`
```json
// request
{
  "classGroupId": "7367cab8-aef0-4cb7-b729-9c1979c3a46c",
  "policyVersionId": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
  "idempotencyKey": "doc-example-dup-1795524286888"
}
```
**→ 409**
```json
{
  "error": {
    "code": "ACTIVE_RUN_EXISTS",
    "message": "A result run for this class and semester is already in progress. Pass replaceRunId to supersede it, or finish/withdraw it first.",
    "details": {
      "runIds": [
        {
          "id": "81b1f762-ca38-4c2a-8b68-b1d9e8219c78",
          "state": "COMPILED"
        }
      ]
    },
    "requestId": "e20207c9-c72b-4bfa-9913-2bf13d2c5ba9"
  }
}
```

## Relative grading: what is required (no method ships - NDA formula unknown)
**GET /api/v1/grading-policies/relative-methods** · as `demo.resultadmin`

**→ 200**
```json
{
  "registeredMethods": [],
  "required": {
    "method": "name of a registered method",
    "comparisonGroup": [
      "CLASS",
      "COURSE"
    ],
    "minPopulation": "integer ≥ 1"
  },
  "note": "Until an approved method is implemented and registered, relative-graded subjects cannot be compiled (validation reports RELATIVE_NOT_READY)."
}
```

## Reports catalog
**GET /api/v1/reports** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [
    {
      "code": "cadet-list",
      "title": "Cadet list",
      "group": "academic",
      "needsRun": false,
      "needs": [],
      "blocked": null,
      "formats": [
        "json",
        "csv"
      ]
    },
    {
      "code": "demographics-state",
      "title": "State-wise cadets",
      "group": "demographic",
      "needsRun": false,
      "needs": [],
      "blocked": null,
      "formats": [
        "json",
        "csv"
      ]
    }
  ]
}
```

## Blocked report (policy undecided)
**GET /api/v1/reports/best-5** · as `demo.resultadmin`

**→ 501**
```json
{
  "error": {
    "code": "POLICY_BLOCKED",
    "message": "Policy Configuration Required: Selection rule not supplied by NDA (pending decision #11)",
    "requestId": "33080124-1521-446e-bac3-f00a17e09e28"
  }
}
```

## Policy versions (demo policy is not usable for final results)
**GET /api/v1/policies/versions** · as `demo.resultadmin`

**→ 200**
```json
{
  "items": [
    {
      "id": "e0219e12-7fe2-455f-9d23-d8c2a7d23337",
      "policyId": "00dde6dc-cb37-407a-a00b-2fea845fc85c",
      "version": 1,
      "status": "DEMO",
      "mode": "ABSOLUTE",
      "roundingDecimals": 2,
      "roundingMode": "HALF_UP",
      "config": null,
      "confirmedBy": null,
      "confirmedAt": null,
      "effectiveFrom": null,
      "effectiveTo": null,
      "createdAt": "2026-11-24T12:44:25.514Z",
      "createdById": null,
      "policy": {
        "id": "00dde6dc-cb37-407a-a00b-2fea845fc85c",
        "code": "DEMO-GRADING",
        "kind": "GRADING",
        "name": "FICTIONAL DEMO POLICY — NOT AN NDA POLICY"
      },
      "bands": [
        {
          "grade": "A",
          "minPercent": 80,
          "maxPercent": null,
          "gradePoint": 4,
          "isPass": true
        },
        {
          "grade": "B",
          "minPercent": 65,
          "maxPercent": null,
          "gradePoint": 3,
          "isPass": true
        }
      ],
      "_count": {
        "runs": 1,
        "assignments": 0
      },
      "usableForFinalResults": false
    }
  ]
}
```

## Technical admin cannot touch marks
**GET /api/v1/marks/assessments** · as `demo.techadmin`

**→ 403**
```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action",
    "requestId": "e0fccd20-5d05-4c0f-aa73-6c0ceb4d7cad"
  }
}
```

## Certificate Key (undefined mechanism)
**POST /api/v1/moderation/certificate-key/verify** · as `demo.principal`
```json
// request
{}
```
**→ 501**
```json
{
  "error": {
    "code": "POLICY_BLOCKED",
    "message": "Policy Configuration Required: the Certificate Key mechanism has not been defined by NDA (pending decision #8). No ordinary string is accepted as a certificate.",
    "requestId": "08127598-683c-4726-9b49-8020ed51ead9"
  }
}
```
