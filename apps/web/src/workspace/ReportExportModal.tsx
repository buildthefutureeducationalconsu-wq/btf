import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  GraduationCap,
  ListTodo,
  Printer,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { BtfLogo } from "../components/BtfLogo.js";

type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

type ReportTask = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  project: { id: string; name: string };
  studentCase: { id: string; fullName: string } | null;
  createdBy: { id: string; displayName: string };
  assignees: Array<{ user: { id: string; displayName: string; email: string } }>;
  subtasks?: Array<{ id: string; completed: boolean }>;
  timeEntries?: Array<{
    durationMinutes: number;
    createdAt: string;
    user: { displayName: string };
  }>;
};

type ReportCase = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  serviceType: string;
  stage: string;
  destinationCountry: string | null;
  subjectArea: string | null;
  studyLevel: string | null;
  targetIntake: string | null;
  budgetAmount: number | null;
  budgetCurrency: string | null;
  createdAt: string;
  updatedAt: string;
  owner: { id: string; displayName: string; email: string } | null;
  tasks?: Array<{ id: string; status: TaskStatus; title: string; priority?: TaskPriority }>;
  programs?: Array<{ id: string; status: string; researchEntry: { institutionName: string | null; title: string } }>;
};

type ReportTimeEntry = {
  id: string;
  durationMinutes: number;
  description: string | null;
  createdAt: string;
  user: { id: string; displayName: string; email: string };
  task: {
    id: string;
    title: string;
    project: { name: string };
    studentCase: { fullName: string } | null;
  };
};

type ExecutiveReportData = {
  summary: {
    totalCases: number;
    activeCases: number;
    enrolledCases: number;
    totalTasks: number;
    completedTasks: number;
    completionRate: number;
    overdueTasks: number;
    totalMinutesLogged: number;
    totalHoursLogged: number;
    totalProjects: number;
  };
  cases: ReportCase[];
  tasks: ReportTask[];
  timeEntries: ReportTimeEntry[];
  projects: Array<{ id: string; name: string; status: string; _count: { tasks: number } }>;
};

interface ReportExportModalProps {
  initialTab?: "EXECUTIVE" | "CASES" | "TASKS" | "TIMESHEET";
  onClose: () => void;
}

const STAGE_LABELS: Record<string, string> = {
  ENQUIRY: "Enquiry",
  ASSESSMENT: "Assessment",
  RESEARCH: "Research",
  APPLICATION: "Application",
  OFFER: "Offer Received",
  VISA: "Visa Processing",
  ENROLLED: "Enrolled & Placed",
  CLOSED: "Closed",
};

const STAGE_COLORS: Record<string, string> = {
  ENQUIRY: "bg-slate-100 text-slate-700",
  ASSESSMENT: "bg-sky-100 text-sky-800",
  RESEARCH: "bg-indigo-100 text-indigo-800",
  APPLICATION: "bg-violet-100 text-violet-800",
  OFFER: "bg-amber-100 text-amber-800",
  VISA: "bg-orange-100 text-orange-800",
  ENROLLED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-gray-100 text-gray-500",
};

function formatMins(mins: number): string {
  if (!mins) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function ReportExportModal({ initialTab = "EXECUTIVE", onClose }: ReportExportModalProps) {
  const { user } = useAdminSession();
  const [activeTab, setActiveTab] = useState<"EXECUTIVE" | "CASES" | "TASKS" | "TIMESHEET">(initialTab);
  const [data, setData] = useState<ExecutiveReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError("");
      try {
        const report = await requestApi<ExecutiveReportData>("/tasks/reports/executive");
        setData(report);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load executive report data");
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, []);

  // Filtered views based on search & project
  const filteredCases = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.cases.filter((c) => {
      if (!term) return true;
      return (
        c.fullName.toLowerCase().includes(term) ||
        (c.email && c.email.toLowerCase().includes(term)) ||
        (c.destinationCountry && c.destinationCountry.toLowerCase().includes(term)) ||
        (c.subjectArea && c.subjectArea.toLowerCase().includes(term)) ||
        (c.owner && c.owner.displayName.toLowerCase().includes(term))
      );
    });
  }, [data, search]);

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.tasks.filter((t) => {
      const matchProject = projectFilter === "ALL" || t.project.id === projectFilter;
      if (!matchProject) return false;
      if (!term) return true;
      return (
        t.title.toLowerCase().includes(term) ||
        t.project.name.toLowerCase().includes(term) ||
        (t.studentCase && t.studentCase.fullName.toLowerCase().includes(term)) ||
        t.assignees.some((a) => a.user.displayName.toLowerCase().includes(term))
      );
    });
  }, [data, projectFilter, search]);

  const filteredTimesheet = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.timeEntries.filter((te) => {
      if (!term) return true;
      return (
        te.user.displayName.toLowerCase().includes(term) ||
        te.task.title.toLowerCase().includes(term) ||
        te.task.project.name.toLowerCase().includes(term) ||
        (te.task.studentCase && te.task.studentCase.fullName.toLowerCase().includes(term)) ||
        (te.description && te.description.toLowerCase().includes(term))
      );
    });
  }, [data, search]);

  // Aggregate staff hours
  const staffEffort = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, { name: string; email: string; minutes: number; entriesCount: number }>();
    for (const te of data.timeEntries) {
      const cur = map.get(te.user.id) || {
        name: te.user.displayName,
        email: te.user.email,
        minutes: 0,
        entriesCount: 0,
      };
      cur.minutes += te.durationMinutes;
      cur.entriesCount += 1;
      map.set(te.user.id, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
  }, [data]);

  // Export to Multi-Tab Excel Workbook
  async function handleExportExcel() {
    if (!data) return;
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const book = XLSX.utils.book_new();
      const today = new Date().toISOString().slice(0, 10);

      // Sheet 1: Executive KPI Overview
      const summaryAoa: (string | number)[][] = [
        ["BTF EDUCATIONAL CONSULT — EXECUTIVE & COMMITTEE REPORT"],
        [`Report Generated: ${new Date().toLocaleString()}`, `Prepared By: ${user?.displayName || "System"}`],
        [],
        ["EXECUTIVE KEY PERFORMANCE INDICATORS", ""],
        ["Metric", "Value", "Notes"],
        ["Total Student Cases Managed", data.summary.totalCases, "All student lifecycle records"],
        ["Active Pipeline Cases", data.summary.activeCases, "In progress / Pending enrolment"],
        ["Enrolled / Placed Students", data.summary.enrolledCases, "Successfully placed"],
        ["Total Operational Tasks", data.summary.totalTasks, "All project and student tasks"],
        ["Completed Tasks", data.summary.completedTasks, "Marked as Ready"],
        ["Overall Milestone Delivery Rate", `${data.summary.completionRate}%`, "Completed vs Total Tasks"],
        ["Overdue Tasks Requiring Action", data.summary.overdueTasks, "Tasks past deadline"],
        ["Total Tracked Staff Effort", formatMins(data.summary.totalMinutesLogged), `${data.summary.totalHoursLogged} Hours`],
        ["Active Projects Managed", data.summary.totalProjects, "Current BTF initiatives"],
        [],
        ["STUDENT CASE PIPELINE DISTRIBUTION"],
        ["Stage", "Number of Students", "Share of Pipeline"],
      ];

      const stagesCount: Record<string, number> = {};
      data.cases.forEach((c) => {
        stagesCount[c.stage] = (stagesCount[c.stage] || 0) + 1;
      });
      Object.entries(stagesCount).forEach(([stage, count]) => {
        const pct = data.cases.length ? `${Math.round((count / data.cases.length) * 100)}%` : "0%";
        summaryAoa.push([STAGE_LABELS[stage] || stage, count, pct]);
      });

      summaryAoa.push([]);
      summaryAoa.push(["STAFF EFFORT & TIMESHEET LEADERBOARD"]);
      summaryAoa.push(["Staff Member", "Email", "Logged Hours", "Sessions"]);
      staffEffort.forEach((s) => {
        summaryAoa.push([s.name, s.email, formatMins(s.minutes), s.entriesCount]);
      });

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryAoa);
      summarySheet["!cols"] = [{ wch: 38 }, { wch: 25 }, { wch: 35 }, { wch: 15 }];
      XLSX.utils.book_append_sheet(book, summarySheet, "Executive Summary");

      // Sheet 2: Student Cases Directory
      const caseRows = data.cases.map((c) => {
        const totalTasks = c.tasks?.length || 0;
        const doneTasks = c.tasks?.filter((t) => t.status === "READY").length || 0;
        const progressPct = totalTasks ? `${Math.round((doneTasks / totalTasks) * 100)}%` : "—";
        return {
          "Student Name": c.fullName,
          Email: c.email || "",
          Phone: c.phone || "",
          "Destination Country": c.destinationCountry || "",
          "Subject Area": c.subjectArea || "",
          "Study Level": c.studyLevel || "",
          "Target Intake": c.targetIntake || "",
          "Service Area": c.serviceType,
          "Pipeline Stage": STAGE_LABELS[c.stage] || c.stage,
          "Assigned Advisor": c.owner?.displayName || "Unassigned",
          "Linked Tasks": totalTasks,
          "Tasks Completed": doneTasks,
          "Milestone Progress": progressPct,
          "Budget Amount": c.budgetAmount ? `${c.budgetCurrency || "USD"} ${c.budgetAmount.toLocaleString()}` : "",
          "Created Date": formatDate(c.createdAt),
          "Last Updated": formatDate(c.updatedAt),
        };
      });
      const casesSheet = XLSX.utils.json_to_sheet(caseRows);
      casesSheet["!cols"] = [
        { wch: 24 },
        { wch: 25 },
        { wch: 16 },
        { wch: 18 },
        { wch: 20 },
        { wch: 16 },
        { wch: 16 },
        { wch: 22 },
        { wch: 18 },
        { wch: 20 },
        { wch: 12 },
        { wch: 14 },
        { wch: 16 },
        { wch: 16 },
        { wch: 14 },
        { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(book, casesSheet, "Student Cases");

      // Sheet 3: Tasks & Milestones
      const taskRows = data.tasks.map((t) => {
        const isOverdue = t.dueDate && t.status !== "READY" && t.dueDate.slice(0, 10) < today;
        const subtasksTotal = t.subtasks?.length || 0;
        const subtasksDone = t.subtasks?.filter((s) => s.completed).length || 0;
        const loggedMins = t.timeEntries?.reduce((sum, te) => sum + te.durationMinutes, 0) || 0;
        return {
          "Task Title": t.title,
          Project: t.project.name,
          "Linked Student Case": t.studentCase?.fullName || "—",
          Status: t.status,
          Priority: t.priority,
          "Due Date": t.dueDate ? t.dueDate.slice(0, 10) : "No deadline",
          "Is Overdue": isOverdue ? "YES" : "No",
          Assignees: t.assignees.map((a) => a.user.displayName).join(", ") || "Unassigned",
          "Subtasks Completed": `${subtasksDone}/${subtasksTotal}`,
          "Time Tracked": formatMins(loggedMins),
          "Created By": t.createdBy.displayName,
          "Created At": formatDate(t.createdAt),
        };
      });
      const tasksSheet = XLSX.utils.json_to_sheet(taskRows);
      tasksSheet["!cols"] = [
        { wch: 32 },
        { wch: 22 },
        { wch: 24 },
        { wch: 14 },
        { wch: 12 },
        { wch: 14 },
        { wch: 12 },
        { wch: 28 },
        { wch: 18 },
        { wch: 14 },
        { wch: 20 },
        { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(book, tasksSheet, "Tasks & Milestones");

      // Sheet 4: Staff Timesheets
      const timesheetRows = data.timeEntries.map((te) => ({
        "Staff Member": te.user.displayName,
        "Staff Email": te.user.email,
        "Task Title": te.task.title,
        Project: te.task.project.name,
        "Linked Student Case": te.task.studentCase?.fullName || "—",
        "Duration (Minutes)": te.durationMinutes,
        "Duration (Formatted)": formatMins(te.durationMinutes),
        "Date Logged": formatDate(te.createdAt),
        Description: te.description || "Routine task progress",
      }));
      const timesheetSheet = XLSX.utils.json_to_sheet(timesheetRows);
      timesheetSheet["!cols"] = [
        { wch: 22 },
        { wch: 26 },
        { wch: 32 },
        { wch: 22 },
        { wch: 24 },
        { wch: 18 },
        { wch: 20 },
        { wch: 14 },
        { wch: 40 },
      ];
      XLSX.utils.book_append_sheet(book, timesheetSheet, "Staff Timesheets");

      // Download
      XLSX.writeFileXLSX(book, `BTF-Consult-Operations-Report-${today}.xlsx`);
    } catch (err) {
      console.error("Failed to generate Excel report:", err);
      alert("Failed to export Excel file. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  // Print / Save as PDF
  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-sm print:static print:bg-white print:p-0 print:backdrop-blur-none">
      <div className="relative flex h-[92vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl print:h-auto print:max-w-none print:rounded-none print:shadow-none">
        {/* Header - Hidden in Print */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-[#6722a2]/10 text-[#6722a2]">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Reports & Analytics Center</h2>
              <p className="text-xs text-slate-500">
                Generate committee, donor, and operational reports with one click
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={loading || exporting || !data}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              title="Download full multi-tab Excel workbook"
            >
              <Download size={14} />
              {exporting ? "Generating..." : "Download Excel (.xlsx)"}
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={loading || !data}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              title="Print or Save as PDF"
            >
              <Printer size={14} />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close report dialog"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* View Switcher & Filter Bar - Hidden in Print */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-2.5 print:hidden">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("EXECUTIVE")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "EXECUTIVE"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles size={13} className="text-[#6722a2]" />
              Executive & Committee
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("CASES")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "CASES"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <GraduationCap size={13} className="text-violet-600" />
              Student Cases ({data?.cases.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("TASKS")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "TASKS"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ListTodo size={13} className="text-blue-600" />
              Tasks & Milestones ({data?.tasks.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("TIMESHEET")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "TIMESHEET"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Clock size={13} className="text-amber-600" />
              Staff Timesheets ({data?.timeEntries.length || 0})
            </button>
          </div>

          {/* Search & Project Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search report items..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-48 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs outline-none focus:border-[#6722a2] focus:ring-1 focus:ring-[#6722a2]"
              />
            </div>
            {activeTab === "TASKS" && data && (
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-[#6722a2]"
              >
                <option value="ALL">All Projects</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto px-6 py-6 print:overflow-visible print:p-0">
          {loading && (
            <div className="grid h-64 place-items-center text-sm text-slate-500">
              Aggregating operational data & analytics…
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </div>
          )}

          {data && !loading && (
            <div className="space-y-6">
              {/* Printable Branded Header - Styled for PDF / Print Output */}
              <div className="border-b border-slate-200 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-[#19171c] p-2 text-white">
                      <BtfLogo className="h-7 w-[110px]" />
                    </div>
                    <div>
                      <h1 className="text-xl font-bold tracking-tight text-slate-900">
                        BTF Educational Consult · Operations & Committee Report
                      </h1>
                      <p className="text-xs text-slate-500">
                        Official Activity Ledger, Case Progress Metrics & Timesheet Audit
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p className="font-semibold text-slate-800">
                      Generated: {new Date().toLocaleDateString(undefined, { dateStyle: "long" })}
                    </p>
                    <p>Prepared by: {user?.displayName || "System Administrator"}</p>
                  </div>
                </div>
              </div>

              {/* TAB 1: EXECUTIVE & COMMITTEE OVERVIEW */}
              {activeTab === "EXECUTIVE" && (
                <div className="space-y-6">
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="text-xs font-semibold uppercase tracking-wider">Student Cases</span>
                        <GraduationCap size={16} className="text-violet-600" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{data.summary.totalCases}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-semibold text-emerald-600">{data.summary.enrolledCases} enrolled</span>
                        <span>· {data.summary.activeCases} active</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="text-xs font-semibold uppercase tracking-wider">Milestones Done</span>
                        <CheckCircle2 size={16} className="text-emerald-600" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-slate-900">{data.summary.completionRate}%</p>
                      <div className="mt-1 text-xs text-slate-500">
                        {data.summary.completedTasks} of {data.summary.totalTasks} tasks delivered
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="text-xs font-semibold uppercase tracking-wider">Tracked Effort</span>
                        <Clock size={16} className="text-amber-600" />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-slate-900">
                        {formatMins(data.summary.totalMinutesLogged)}
                      </p>
                      <div className="mt-1 text-xs text-slate-500">
                        Across {data.timeEntries.length} logged sessions
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="text-xs font-semibold uppercase tracking-wider">Action Needed</span>
                        <AlertCircle size={16} className={data.summary.overdueTasks ? "text-rose-600" : "text-slate-400"} />
                      </div>
                      <p className={`mt-2 text-2xl font-bold ${data.summary.overdueTasks ? "text-rose-600" : "text-slate-900"}`}>
                        {data.summary.overdueTasks}
                      </p>
                      <div className="mt-1 text-xs text-slate-500">Tasks currently overdue</div>
                    </div>
                  </div>

                  {/* Student Case Pipeline Lifecycle Distribution */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-slate-900">Student Lifecycle Pipeline Funnel</h3>
                    <p className="text-xs text-slate-500">Active distribution of cases from initial enquiry to final placement</p>

                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                      {Object.keys(STAGE_LABELS).map((stg) => {
                        const count = data.cases.filter((c) => c.stage === stg).length;
                        return (
                          <div key={stg} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 text-center">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate" title={STAGE_LABELS[stg]}>
                              {STAGE_LABELS[stg]}
                            </span>
                            <span className="mt-1 block text-lg font-bold text-slate-900">{count}</span>
                            <span className={`mt-1 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${STAGE_COLORS[stg]}`}>
                              {data.cases.length ? `${Math.round((count / data.cases.length) * 100)}%` : "0%"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Two Column Grid: Projects & Staff Leaderboard */}
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {/* Projects Overview */}
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">Initiatives & Projects</h3>
                          <p className="text-xs text-slate-500">Active consulting engagements</p>
                        </div>
                        <Briefcase size={16} className="text-slate-400" />
                      </div>
                      <div className="mt-3 divide-y divide-slate-100">
                        {data.projects.map((proj) => {
                          const projTasks = data.tasks.filter((t) => t.project.id === proj.id);
                          const projDone = projTasks.filter((t) => t.status === "READY").length;
                          const projMins = projTasks.reduce(
                            (sum, t) => sum + (t.timeEntries?.reduce((s, te) => s + te.durationMinutes, 0) || 0),
                            0
                          );
                          return (
                            <div key={proj.id} className="flex items-center justify-between py-2.5">
                              <div className="min-w-0 flex-1">
                                <h4 className="truncate text-xs font-semibold text-slate-800">{proj.name}</h4>
                                <span className="text-[10px] text-slate-500">
                                  {projTasks.length} tasks · {projDone} completed
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="block text-xs font-bold text-slate-900">{formatMins(projMins)}</span>
                                <span className="text-[10px] text-slate-400">tracked</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Staff Effort Leaderboard */}
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">Team Effort Leaderboard</h3>
                          <p className="text-xs text-slate-500">Logged consulting & advisory hours</p>
                        </div>
                        <Users size={16} className="text-slate-400" />
                      </div>
                      <div className="mt-3 divide-y divide-slate-100">
                        {staffEffort.map((staff) => (
                          <div key={staff.email} className="flex items-center justify-between py-2.5">
                            <div className="flex items-center gap-2.5">
                              <span className="grid size-7 place-items-center rounded-full bg-[#efe6f5] text-[10px] font-bold text-[#6722a2]">
                                {staff.name.slice(0, 2).toUpperCase()}
                              </span>
                              <div>
                                <h4 className="text-xs font-semibold text-slate-800">{staff.name}</h4>
                                <span className="text-[10px] text-slate-400">{staff.entriesCount} logged sessions</span>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="block text-xs font-bold text-slate-900">{formatMins(staff.minutes)}</span>
                              <span className="text-[10px] text-emerald-600 font-medium">
                                {data.summary.totalMinutesLogged
                                  ? `${Math.round((staff.minutes / data.summary.totalMinutesLogged) * 100)}% effort`
                                  : "0%"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Committee Sign-off Block (Visible in Print / Committee PDFs) */}
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Committee / Donor Audit Sign-off</h4>
                    <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3">
                      <div>
                        <div className="border-b border-slate-300 pb-6 text-xs text-slate-400 font-medium">Prepared By (Signature)</div>
                        <p className="mt-1 text-xs font-semibold text-slate-700">{user?.displayName || "Operations Lead"}</p>
                      </div>
                      <div>
                        <div className="border-b border-slate-300 pb-6 text-xs text-slate-400 font-medium">Reviewed & Approved By</div>
                        <p className="mt-1 text-xs font-semibold text-slate-700">Advisory Committee Chair</p>
                      </div>
                      <div>
                        <div className="border-b border-slate-300 pb-6 text-xs text-slate-400 font-medium">Audit Date</div>
                        <p className="mt-1 text-xs font-semibold text-slate-700">{new Date().toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: STUDENT CASES */}
              {activeTab === "CASES" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Showing {filteredCases.length} student records</span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Student Name</th>
                          <th className="px-4 py-3">Destination & Subject</th>
                          <th className="px-4 py-3">Service</th>
                          <th className="px-4 py-3">Current Stage</th>
                          <th className="px-4 py-3">Advisor</th>
                          <th className="px-4 py-3">Task Progress</th>
                          <th className="px-4 py-3 text-right">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredCases.map((c) => {
                          const total = c.tasks?.length || 0;
                          const done = c.tasks?.filter((t) => t.status === "READY").length || 0;
                          const pct = total ? Math.round((done / total) * 100) : 0;
                          return (
                            <tr key={c.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                <div>{c.fullName}</div>
                                {c.email && <div className="text-[10px] font-normal text-slate-400">{c.email}</div>}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                <div>{c.destinationCountry || "General"}</div>
                                <div className="text-[10px] text-slate-400">{c.subjectArea || "Not specified"}</div>
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                                  {c.serviceType.replace(/_/g, " ")}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STAGE_COLORS[c.stage]}`}>
                                  {STAGE_LABELS[c.stage] || c.stage}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{c.owner?.displayName || "Unassigned"}</td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                                    <div className="h-full bg-violet-600" style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="text-[10px] font-medium text-slate-500">
                                    {done}/{total}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right text-slate-400">{formatDate(c.createdAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: TASKS & MILESTONES */}
              {activeTab === "TASKS" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Showing {filteredTasks.length} task items</span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Task Title</th>
                          <th className="px-4 py-3">Project</th>
                          <th className="px-4 py-3">Student Case</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Priority</th>
                          <th className="px-4 py-3">Due Date</th>
                          <th className="px-4 py-3">Assignees</th>
                          <th className="px-4 py-3 text-right">Tracked Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTasks.map((t) => {
                          const todayStr = new Date().toISOString().slice(0, 10);
                          const isOverdue = t.dueDate && t.status !== "READY" && t.dueDate.slice(0, 10) < todayStr;
                          const loggedMins = t.timeEntries?.reduce((sum, te) => sum + te.durationMinutes, 0) || 0;
                          return (
                            <tr key={t.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-semibold text-slate-900">{t.title}</td>
                              <td className="px-4 py-3 text-slate-600">{t.project.name}</td>
                              <td className="px-4 py-3 text-slate-600">{t.studentCase?.fullName || "—"}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    t.status === "READY"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : t.status === "IN_PROGRESS"
                                      ? "bg-violet-100 text-violet-800"
                                      : t.status === "REVIEW"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {t.status.replace("_", " ")}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    t.priority === "URGENT"
                                      ? "bg-rose-100 text-rose-800"
                                      : t.priority === "HIGH"
                                      ? "bg-orange-100 text-orange-800"
                                      : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {t.priority}
                                </span>
                              </td>
                              <td className={`px-4 py-3 ${isOverdue ? "font-bold text-rose-600" : "text-slate-600"}`}>
                                {t.dueDate ? t.dueDate.slice(0, 10) : "—"}
                                {isOverdue && <span className="ml-1 text-[9px] uppercase">Overdue</span>}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                {t.assignees.map((a) => a.user.displayName).join(", ") || "Unassigned"}
                              </td>
                              <td className="px-4 py-3 text-right font-medium text-slate-800">
                                {formatMins(loggedMins)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: STAFF TIMESHEETS */}
              {activeTab === "TIMESHEET" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Showing {filteredTimesheet.length} time logs</span>
                    <span className="font-semibold text-slate-700">
                      Total Hours: {formatMins(filteredTimesheet.reduce((s, te) => s + te.durationMinutes, 0))}
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Staff Member</th>
                          <th className="px-4 py-3">Task Title</th>
                          <th className="px-4 py-3">Project / Case</th>
                          <th className="px-4 py-3">Date Logged</th>
                          <th className="px-4 py-3">Description</th>
                          <th className="px-4 py-3 text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTimesheet.map((te) => (
                          <tr key={te.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-900">{te.user.displayName}</td>
                            <td className="px-4 py-3 font-medium text-slate-800">{te.task.title}</td>
                            <td className="px-4 py-3 text-slate-600">
                              <div>{te.task.project.name}</div>
                              {te.task.studentCase && (
                                <div className="text-[10px] text-violet-700">Case · {te.task.studentCase.fullName}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-500">{formatDate(te.createdAt)}</td>
                            <td className="px-4 py-3 text-slate-600 italic">
                              {te.description || "Routine task progress"}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900">
                              {formatMins(te.durationMinutes)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
