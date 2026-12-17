import { useState, useEffect, useCallback, useRef } from "react";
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

type MasterData = Awaited<ReturnType<typeof fetchMasterDropdowns>>;

const DEFAULT_FILTERS: CadetFilterParams = {
  q: "",
  courseId: "ALL",
  streamId: "ALL",
  squadronId: "ALL",
  classGroupId: "ALL",
  semesterId: "ALL",
  status: "ALL",
  sortBy: "academyNumber",
  sortDir: "asc",
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Request failed");

/**
 * Cadet registry state. Everything shown is the server's answer: no placeholder counts, no preselected cadet.
 * List, stats and masters load independently so one failure cannot blank the others, and a request counter
 * discards responses that arrive after a newer request (no stale flicker).
 */
export function useCadets() {
  const [cadets, setCadets] = useState<CadetListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCadet, setSelectedCadet] = useState<CadetDetail | null>(null);
  const [selectedCadetId, setSelectedCadetId] = useState<string | null>(null);
  const [stats, setStats] = useState<CadetStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [mastersError, setMastersError] = useState<string | null>(null);
  const [mastersLoaded, setMastersLoaded] = useState(false);
  const [masterData, setMasterData] = useState<MasterData>({
    streams: [], courses: [], squadrons: [], classes: [], semesters: [], academicYears: [],
  });
  const [filters, setFilters] = useState<CadetFilterParams>(DEFAULT_FILTERS);

  const listSeq = useRef(0);
  const detailSeq = useRef(0);

  const loadList = useCallback(async () => {
    const seq = ++listSeq.current;
    setIsLoading(true);
    try {
      const res = await fetchCadets({ ...filters, page, pageSize });
      if (seq !== listSeq.current) return;
      setCadets(res.items);
      setTotal(res.total);
      setTotalPages(Math.max(1, res.totalPages));
      setListError(null);
    } catch (e) {
      if (seq !== listSeq.current) return;
      setCadets([]);
      setTotal(0);
      setTotalPages(1);
      setListError(errMsg(e));
    } finally {
      if (seq === listSeq.current) setIsLoading(false);
    }
  }, [filters, page, pageSize]);

  const loadStats = useCallback(async () => {
    try {
      setStats(await fetchCadetStats());
      setStatsError(null);
    } catch (e) {
      setStats(null);
      setStatsError(errMsg(e));
    }
  }, []);

  const loadMasters = useCallback(async () => {
    try {
      setMasterData(await fetchMasterDropdowns());
      setMastersError(null);
    } catch (e) {
      setMastersError(errMsg(e));
    } finally {
      setMastersLoaded(true);
    }
  }, []);

  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => { void loadStats(); void loadMasters(); }, [loadStats, loadMasters]);

  const loadDetail = useCallback((id: string) => {
    const seq = ++detailSeq.current;
    setIsLoadingDetail(true);
    setDetailError(null);
    fetchCadetById(id)
      .then((d) => { if (seq === detailSeq.current) setSelectedCadet(d); })
      .catch((e) => { if (seq === detailSeq.current) { setSelectedCadet(null); setDetailError(errMsg(e)); } })
      .finally(() => { if (seq === detailSeq.current) setIsLoadingDetail(false); });
  }, []);

  useEffect(() => {
    if (!selectedCadetId) {
      detailSeq.current++;
      setSelectedCadet(null);
      setDetailError(null);
      setIsLoadingDetail(false);
      return;
    }
    loadDetail(selectedCadetId);
  }, [selectedCadetId, loadDetail]);

  const updateFilter = (key: keyof CadetFilterParams, val: unknown) => {
    setFilters((prev) => ({ ...prev, [key]: val }) as CadetFilterParams);
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const setPageSize = (n: number) => {
    setPageSizeState(n);
    setPage(1);
  };

  /** Reload everything after a write (create / edit / allotment / import). */
  const refetch = useCallback(async () => {
    await Promise.all([loadList(), loadStats()]);
    if (selectedCadetId) loadDetail(selectedCadetId);
  }, [loadList, loadStats, loadDetail, selectedCadetId]);

  return {
    cadets, total, page, setPage, pageSize, setPageSize, totalPages,
    selectedCadet, selectedCadetId, setSelectedCadetId, isLoadingDetail, detailError,
    retryDetail: () => { if (selectedCadetId) loadDetail(selectedCadetId); },
    stats, statsError, masterData, mastersError, mastersLoaded,
    filters, updateFilter, resetFilters,
    isLoading, listError, refetch,
  };
}
