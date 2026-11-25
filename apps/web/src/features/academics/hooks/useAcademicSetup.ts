import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  AcademicTabKey,
  AcademicStats,
  SubjectItem,
  StreamItem,
  CourseItem,
  SemesterItem,
  SquadronItem,
  ClassGroupItem,
  SubjectFilterParams,
} from "../types/academic.types";
import {
  fetchAcademicStats,
  fetchSubjects,
  fetchStreams,
  fetchCourses,
  fetchSemesters,
  fetchSquadrons,
  fetchClasses,
  fetchCurriculum,
  DEFAULT_ACADEMIC_STATS,
} from "../services/academic.service";
import { errorMessage } from "../../../lib/api";

export function useAcademicSetup(initialTab: AcademicTabKey = "subjects") {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = (searchParams.get("tab") as AcademicTabKey) || initialTab;

  const [activeTab, setActiveTab] = useState<AcademicTabKey>(urlTab);
  const [stats, setStats] = useState<AcademicStats>(DEFAULT_ACADEMIC_STATS);

  // Subject Table State
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [totalSubjects, setTotalSubjects] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  // Filter State
  const [filters, setFilters] = useState<SubjectFilterParams>({
    q: "",
    streamId: "ALL",
    courseId: "ALL",
    semesterId: "ALL",
    departmentId: "ALL",
    status: "ALL",
  });

  // Master Data Catalogs
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [semesters, setSemesters] = useState<SemesterItem[]>([]);
  const [squadrons, setSquadrons] = useState<SquadronItem[]>([]);
  const [classes, setClasses] = useState<ClassGroupItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Keep URL search param in sync with active tab
  const handleSelectTab = (tab: AcademicTabKey) => {
    setActiveTab(tab);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", tab);
      return next;
    });
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [statsRes, subRes, strRes, crsRes, semRes, sqnRes, clsRes] =
        await Promise.all([
          fetchAcademicStats(),
          fetchSubjects({ ...filters, page, pageSize }),
          fetchStreams(),
          fetchCourses(),
          fetchSemesters(),
          fetchSquadrons(),
          fetchClasses(),
          fetchCurriculum().catch(() => []), // refreshes the curriculum list the Curriculum view reads
        ]);

      setStats(statsRes);
      setSubjects(subRes.items);
      setTotalSubjects(subRes.total);
      setTotalPages(subRes.totalPages);
      setStreams(strRes);
      setCourses(crsRes);
      setSemesters(semRes);
      setSquadrons(sqnRes);
      setClasses(clsRes);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, "Could not load academic setup"));
    } finally {
      setIsLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateFilter = (key: keyof SubjectFilterParams, value: any) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters({
      q: "",
      streamId: "ALL",
      courseId: "ALL",
      semesterId: "ALL",
      departmentId: "ALL",
      status: "ALL",
    });
    setPage(1);
  };

  return {
    activeTab,
    loadError,
    setActiveTab: handleSelectTab,
    stats,
    subjects,
    totalSubjects,
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    filters,
    updateFilter,
    resetFilters,
    streams,
    courses,
    semesters,
    squadrons,
    classes,
    isLoading,
    refetch: loadData,
  };
}
