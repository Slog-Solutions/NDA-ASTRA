import { useState, useEffect, useCallback } from "react";
import {
  fetchDashboardOverview,
  fetchAcademicYears,
  type DashboardFilterParams,
} from "../services/dashboard.service";
import { errorMessage } from "../../../lib/api";
import type { DashboardOverviewResponse } from "../types/dashboard.types";

export function useDashboardOverview() {
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [academicYears, setAcademicYears] = useState<{ id: string; label: string; isCurrent: boolean }[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>("");

  const loadAcademicYears = useCallback(async () => {
    try {
      const years = await fetchAcademicYears();
      setAcademicYears(years);
      const cur = years.find((y) => y.isCurrent) || years[0];
      if (cur) setSelectedYear(cur.id);
    } catch (err) {
      setAcademicYears([]); // no placeholder years: an unreachable master means an empty selector
      setError(errorMessage(err, "Could not load academic years"));
    }
  }, []);

  const loadData = useCallback(async (params?: DashboardFilterParams) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchDashboardOverview(params);
      setData(res);
    } catch (err: unknown) {
      setData(null);
      setError(errorMessage(err, "Could not load the dashboard"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAcademicYears();
  }, [loadAcademicYears]);

  useEffect(() => {
    loadData(selectedYear ? { academicYearId: selectedYear } : undefined);
  }, [loadData, selectedYear]);

  return {
    data,
    isLoading,
    error,
    academicYears,
    selectedYear,
    setSelectedYear,
    refetch: () => loadData({ academicYearId: selectedYear }),
  };
}
