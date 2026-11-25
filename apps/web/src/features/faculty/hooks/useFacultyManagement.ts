import { useState, useEffect, useCallback } from "react";
import {
  FacultyMember,
  FacultyStats,
  FacultyFiltersState,
  FacultyTabType,
} from "../types/faculty.types";
import {
  fetchFacultyStats,
  fetchFacultyList,
} from "../services/faculty.service";

export function useFacultyManagement(initialTab: FacultyTabType = "directory") {
  const [activeTab, setActiveTab] = useState<FacultyTabType>(initialTab);
  const [stats, setStats] = useState<FacultyStats>({
    totalFaculty: 162,
    activeInstructors: 134,
    subjectAssignments: 286,
    classAssignments: 56,
  });

  const [filters, setFilters] = useState<FacultyFiltersState>({
    department: "ALL",
    stream: "ALL",
    course: "ALL",
    role: "ALL",
    status: "ALL",
    q: "",
    page: 1,
    pageSize: 10,
  });

  const [facultyList, setFacultyList] = useState<FacultyMember[]>([]);
  const [totalFaculty, setTotalFaculty] = useState(162);
  const [totalPages, setTotalPages] = useState(17);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFaculty, setSelectedFaculty] = useState<FacultyMember | null>(null);

  // Modals & Drawers state
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [statsData, listData] = await Promise.all([
        fetchFacultyStats(),
        fetchFacultyList(filters),
      ]);
      setStats(statsData);
      setFacultyList(listData.items);
      setTotalFaculty(listData.total);
      setTotalPages(listData.totalPages);
    } catch {
      // handled in service
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateFilter = (key: keyof FacultyFiltersState, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? value : 1, // Reset page on filter changes except pagination
    }));
  };

  const handleSelectFaculty = (faculty: FacultyMember) => {
    setSelectedFaculty(faculty);
  };

  const handleOpenProfile = (faculty: FacultyMember) => {
    setSelectedFaculty(faculty);
    setIsProfileDrawerOpen(true);
  };

  const handleOpenEdit = (faculty: FacultyMember) => {
    setSelectedFaculty(faculty);
    setIsEditDrawerOpen(true);
  };

  return {
    activeTab,
    setActiveTab,
    stats,
    filters,
    updateFilter,
    facultyList,
    totalFaculty,
    totalPages,
    isLoading,
    selectedFaculty,
    setSelectedFaculty,
    handleSelectFaculty,
    handleOpenProfile,
    handleOpenEdit,
    isAddDrawerOpen,
    setIsAddDrawerOpen,
    isEditDrawerOpen,
    setIsEditDrawerOpen,
    isProfileDrawerOpen,
    setIsProfileDrawerOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    refetch: loadData,
  };
}
