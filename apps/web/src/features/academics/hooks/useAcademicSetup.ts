import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type {
  AcademicTabKey,
  AcademicStats,
  SubjectItem,
  StreamItem,
  SemesterItem,
  SubjectFilterParams,
} from "../types/academic.types";
import {
  fetchAcademicStats,
  fetchSubjects,
  fetchStreams,
  fetchSemesters,
  fetchDepartments,
  fetchCurriculumOptions,
  invalidateCurriculumCache,
  type CurriculumOption,
} from "../services/academic.service";
import { errorMessage } from "../../../lib/api";

export const TAB_KEYS: AcademicTabKey[] = [
  "years", "streams", "courses", "semesters", "departments", "subjects", "squadrons", "classes", "curriculum", "class-allotment-rules",
];

const DEFAULT_FILTERS: SubjectFilterParams = {
  q: "", streamId: "ALL", semesterId: "ALL", departmentId: "ALL", status: "ALL", mapping: "ALL",
};

/**
 * Academic Setup state. The active tab is the ROUTE (/academics/:tab), so links, refresh and the sidebar agree.
 * Stats, subject list and lookup lists load independently: one failing never blanks the others, and
 * responses that arrive after a newer request are discarded.
 */
export function useAcademicSetup(initialTab: AcademicTabKey = "subjects") {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const activeTab: AcademicTabKey = (TAB_KEYS as string[]).includes(tab ?? "") ? (tab as AcademicTabKey) : initialTab;
  const setActiveTab = (t: AcademicTabKey) => navigate(`/academics/${t}`);

  const [stats, setStats] = useState<AcademicStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [totalSubjects, setTotalSubjects] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<SubjectFilterParams>(DEFAULT_FILTERS);

  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [semesters, setSemesters] = useState<SemesterItem[]>([]);
  const [departments, setDepartments] = useState<{ id: string; code: string; name: string }[]>([]);
  const [curricula, setCurricula] = useState<CurriculumOption[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const seq = useRef(0);

  const loadSubjects = useCallback(async () => {
    const my = ++seq.current;
    setIsLoading(true);
    try {
      const r = await fetchSubjects({ ...filters, page, pageSize });
      if (my !== seq.current) return;
      setSubjects(r.items);
      setTotalSubjects(r.total);
      setTotalPages(r.totalPages);
      if (r.page !== page) setPage(r.page);
      setLoadError(null);
    } catch (e) {
      if (my !== seq.current) return;
      setSubjects([]);
      setTotalSubjects(0);
      setTotalPages(1);
      setLoadError(errorMessage(e, "Could not load subjects"));
    } finally {
      if (my === seq.current) setIsLoading(false);
    }
  }, [filters, page, pageSize]);

  const loadStats = useCallback(async () => {
    try {
      setStats(await fetchAcademicStats());
      setStatsError(null);
    } catch (e) {
      setStats(null);
      setStatsError(errorMessage(e, "Could not load statistics"));
    }
  }, []);

  const loadLookups = useCallback(async () => {
    try {
      const [st, sem, dep, cur] = await Promise.all([fetchStreams(), fetchSemesters(), fetchDepartments(), fetchCurriculumOptions()]);
      setStreams(st);
      setSemesters(sem);
      setDepartments(dep);
      setCurricula(cur);
      setLookupError(null);
    } catch (e) {
      setLookupError(errorMessage(e, "Could not load lookup lists"));
    }
  }, []);

  useEffect(() => { void loadSubjects(); }, [loadSubjects]);
  useEffect(() => { void loadStats(); void loadLookups(); }, [loadStats, loadLookups]);

  const updateFilter = (key: keyof SubjectFilterParams, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };
  const resetFilters = () => { setFilters(DEFAULT_FILTERS); setPage(1); };
  const setPageSize = (n: number) => { setPageSizeState(n); setPage(1); };

  /** After any write: reload everything while keeping the current filters and page. */
  const refetch = useCallback(async () => {
    invalidateCurriculumCache();
    await Promise.all([loadSubjects(), loadStats(), loadLookups()]);
  }, [loadSubjects, loadStats, loadLookups]);

  return {
    activeTab, setActiveTab,
    stats, statsError,
    subjects, totalSubjects, page, setPage, pageSize, setPageSize, totalPages,
    filters, updateFilter, resetFilters,
    streams, semesters, departments, curricula, lookupError,
    isLoading, loadError, refetch,
  };
}
