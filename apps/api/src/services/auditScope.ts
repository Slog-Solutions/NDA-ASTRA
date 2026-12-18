/**
 * Scoped access: a user holding only `audit.read_results` / `settings.results` sees the examination-, marks-,
 * grading-, moderation- and result-related slice, never security events, account/role activity or backups.
 */
export const RESULT_AUDIT_ENTITY_TYPES = [
  "Assessment", "ExaminationSchedule", "ExaminationType", "MarksEntry", "MarksSubmission", "MarksLock", "MarksCorrection", "AbsenteeRecord",
  "AssessmentAmendment", "PolicyVersion", "GradingPolicyAssignment", "ResultCompilationRun", "ResultPublication", "ResultCorrectionRequest",
  "ResultWithholdingReason", "ResultAccessCode", "ModerationRequest", "ModerationAdjustment", "AdvisoryBoardRecord", "AnnexureFile",
  "GeneratedDocument", "Report",
] as const;

export const RESULT_SETTING_PREFIXES = ["marks.", "absentee.", "compilation.", "results.", "moderation."] as const;
export const isResultSetting = (key: string) => RESULT_SETTING_PREFIXES.some((p) => key.startsWith(p));
