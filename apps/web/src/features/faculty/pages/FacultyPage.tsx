import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Users, GraduationCap, BookOpen, Monitor, Star, ShieldCheck } from "lucide-react";
import { NdaPageShell, NdaHero, NdaKpiRow } from "../../../components/NdaPageShell";
import { NdaTabs } from "../../../components/NdaUi";
import { FacultyDirectory } from "../components/FacultyDirectory";
import { SubjectAssignmentsView, ClassAssignmentsView } from "../components/AssignmentViews";
import { AccountsView } from "../components/AccountsView";
import { invalidateFaculty, loadFacultySnapshot } from "../services/faculty.service";
import { errorMessage } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";
import type { FacultySnapshot, FacultyTabType } from "../types/faculty.types";

const TABS: { id: FacultyTabType; label: string; icon: React.ElementType }[] = [
  { id: "directory", label: "Instructor Directory", icon: Users },
  { id: "subject-assignments", label: "Subject Assignments", icon: BookOpen },
  { id: "class-assignments", label: "Class Assignments", icon: Monitor },
  { id: "supervisors", label: "HoF & Course OIC", icon: Star },
  { id: "accounts", label: "User Accounts & Roles", icon: ShieldCheck },
];
const KEYS = TABS.map((t) => t.id as string);

export const FacultyPage: React.FC<{ initialTab?: FacultyTabType }> = ({ initialTab = "directory" }) => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const active: FacultyTabType = KEYS.includes(tab ?? "") ? (tab as FacultyTabType) : initialTab;
  const { permissions } = useAuth();
  const can = (p: string) => permissions.includes(p);

  const [snap, setSnap] = useState<FacultySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setSnap(await loadFacultySnapshot()); setError(null); }
    catch (e) { setSnap(null); setError(errorMessage(e, "Could not load faculty data")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const changed = useCallback(() => { invalidateFaculty(); void load(); }, [load]);
  const retry = useCallback(() => { invalidateFaculty(); void load(); }, [load]);

  const activeSubj = snap?.subjectAssignments.filter((a) => !a.endedAt) ?? [];
  const activeCls = snap?.classAssignments.filter((a) => !a.endedAt) ?? [];
  const activeFaculty = snap?.faculty.filter((f) => f.active).length ?? 0;
  const teaching = new Set(activeSubj.map((a) => a.facultyId)).size;
  const crumb = { directory: "Instructor Directory", "subject-assignments": "Subject Assignments", "class-assignments": "Class Assignments", supervisors: "HoF & Course OIC", accounts: "User Accounts & Roles" }[active];

  const common = { snap, loading, error, onRetry: retry, onChanged: changed, canAssign: can("faculty.assign") };

  return (
    <NdaPageShell crumbs={["Faculty & Instructors", crumb]}>
      <NdaHero icon={<Users />} title="Faculty & Instructor Management" subtitle="Manage faculty profiles, academic assignments, roles and instructional responsibilities." />
      <NdaKpiRow loading={loading && !snap} error={snap ? null : error} onRetry={retry} cards={[
        { title: "Total Faculty", value: snap?.faculty.length, sub: "Faculty records on file", icon: <Users strokeWidth={1.8} />, iconBg: "bg-[#7A1526]", tint: "bg-white" },
        { title: "Active Instructors", value: activeFaculty, sub: `Marked active (${snap ? snap.faculty.length - activeFaculty : 0} inactive)`, icon: <GraduationCap strokeWidth={1.8} />, iconBg: "bg-[#1E4E8C]", tint: "bg-[#F6F9FE]" },
        { title: "Subject Assignments", value: activeSubj.length, sub: `Active, ${teaching} faculty teaching`, icon: <BookOpen strokeWidth={1.8} />, iconBg: "bg-[#B87A28]", tint: "bg-[#FFFAF0]" },
        { title: "Class Assignments", value: activeCls.length, sub: "Active class responsibilities", icon: <Monitor strokeWidth={1.8} />, iconBg: "bg-[#237844]", tint: "bg-[#F5FBF7]" },
      ]} />
      <NdaTabs label="Faculty management sections" tabs={TABS} active={active} onSelect={(k) => navigate(k === "directory" ? "/faculty" : `/faculty/${k}`)} />

      {active === "directory" && <FacultyDirectory {...common} canManage={can("faculty.manage")} canAccounts={can("users.read")} />}
      {active === "subject-assignments" && <SubjectAssignmentsView {...common} />}
      {active === "class-assignments" && <ClassAssignmentsView {...common} mode="all" />}
      {active === "supervisors" && <ClassAssignmentsView {...common} mode="supervisors" />}
      {active === "accounts" && <AccountsView snap={snap} onChanged={changed} perms={{ read: can("users.read"), manage: can("users.manage"), reset: can("users.reset_credentials"), roles: can("roles.assign"), createLogin: can("faculty.manage") && (can("users.manage") || can("roles.assign")) }} />}
    </NdaPageShell>
  );
};

export default FacultyPage;
