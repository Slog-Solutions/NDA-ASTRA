import { useState, useEffect, useCallback } from "react";
import {
  fetchCadets,
  fetchCadetStats,
  fetchMasterDropdowns,
  fetchCadetById,
} from "../services/cadet.service";
import type {
  CadetListItem,
  CadetDetail,
  CadetStats,
  CadetFilterParams,
} from "../types/cadet.types";

export function useCadets() {
  const [cadets, setCadets] = useState<CadetListItem[]>([]);
  const [total, setTotal] = useState(2476);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(248);
  const [selectedCadet, setSelectedCadet] = useState<CadetDetail | null>(null);
  const [selectedCadetId, setSelectedCadetId] = useState<string | null>("cadet-1");
  const [stats, setStats] = useState<CadetStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [masterData, setMasterData] = useState<{
    streams: { id: string; code: string; name: string }[];
    courses: { id: string; code: string; name: string }[];
    squadrons: { id: string; code: string; name: string }[];
    classes: { id: string; code: string; name: string }[];
    semesters: { id: string; number: number; label: string }[];
  }>({
    streams: [],
    courses: [],
    squadrons: [],
    classes: [],
    semesters: [],
  });

  const [filters, setFilters] = useState<CadetFilterParams>({
    q: "",
    courseId: "ALL",
    streamId: "ALL",
    squadronId: "ALL",
    classGroupId: "ALL",
    semesterId: "ALL",
    status: "Active",
    sortBy: "academyNumber",
    sortDir: "asc",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [cadetsRes, statsRes, mastersRes] = await Promise.all([
        fetchCadets({ ...filters, page, pageSize }),
        fetchCadetStats(),
        fetchMasterDropdowns(),
      ]);

      setCadets(cadetsRes.items);
      setTotal(cadetsRes.total);
      setTotalPages(cadetsRes.totalPages);
      setStats(statsRes);
      setMasterData(mastersRes);
    } finally {
      setIsLoading(false);
    }
  }, [filters, page, pageSize]);

  // Load single cadet details when selected
  useEffect(() => {
    if (!selectedCadetId) {
      setSelectedCadet(null);
      return;
    }
    setIsLoadingDetail(true);
    fetchCadetById(selectedCadetId)
      .then((det) => setSelectedCadet(det))
      .catch(() => setSelectedCadet(null))
      .finally(() => setIsLoadingDetail(false));
  }, [selectedCadetId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateFilter = (key: keyof CadetFilterParams, val: any) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters({
      q: "",
      courseId: "ALL",
      streamId: "ALL",
      squadronId: "ALL",
      classGroupId: "ALL",
      semesterId: "ALL",
      status: "Active",
      sortBy: "academyNumber",
      sortDir: "asc",
    });
    setPage(1);
  };

  return {
    cadets,
    total,
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    selectedCadet,
    selectedCadetId,
    setSelectedCadetId,
    stats,
    masterData,
    filters,
    updateFilter,
    resetFilters,
    isLoading,
    isLoadingDetail,
    refetch: loadData,
  };
}
