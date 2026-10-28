import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  ListTodo,
  Mail,
  MessageSquare,
  Paperclip,
  Plus,
  Printer,
  Search,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { ReportExportModal } from "./ReportExportModal.js";

type ServiceType =
  | "EDUCATIONAL_CONSULTANCY"
  | "EDTECH"
  | "TEACHER_TRAINING"
  | "CURRICULUM_SUPPORT"
  | "STUDENT_SUPPORT"
  | "STUDY_ABROAD"
  | "OTHER";
type CaseStage =
  | "ENQUIRY"
  | "ASSESSMENT"
  | "RESEARCH"
  | "APPLICATION"
  | "OFFER"
  | "VISA"
  | "ENROLLED"
  | "CLOSED";
type ProgramStatus =
  | "SHORTLISTED"
  | "PREPARING"
  | "SUBMITTED"
  | "WAITING"
  | "OFFER_RECEIVED"
  | "DECLINED"
  | "WITHDRAWN"
  | "ENROLLED";
type CaseTaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
type Priority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type Member = { id: string; displayName: string; email?: string };
type CaseTask = {
  id: string;
  title: string;
  description: string | null;
  status: CaseTaskStatus;
  priority: Priority;
  dueDate: string | null;
  createdBy: Member;
  project: { id: string; name: string };
  assignees: Array<{ user: Member }>;
  _count?: { attachments: number; comments: number; subtasks: number };
};
type Funding = {
  id: string;
  name: string;
  type: string;
  amount: number | string | null;
  currency: string | null;
  eligibility: string | null;
  deadline: string | null;
  sourceUrl: string | null;
};
type ResearchOption = {
  id: string;
  serviceType: ServiceType;
  title: string;
  institutionName: string | null;
  countryCode: string | null;
  subjectArea: string | null;
  degreeLevel: string | null;
  intake: string | null;
  tuitionAmount: number | string | null;
  tuitionCurrency: string | null;
  applicationFeeAmount: number | string | null;
  applicationFeeCurrency: string | null;
  sourceUrl: string | null;
  fundingOptions: Funding[];
};
type CaseProgram = {
  id: string;
  status: ProgramStatus;
  applicationDeadline: string | null;
  submittedAt: string | null;
  notes: string | null;
  researchEntry: ResearchOption;
};
type StudentCase = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  serviceType: ServiceType;
  stage: CaseStage;
  destinationCountry: string | null;
  subjectArea: string | null;
  studyLevel: string | null;
  targetIntake: string | null;
  budgetAmount: number | string | null;
  budgetCurrency: string | null;
  notes: string | null;
  lastMilestoneAlertSentAt?: string | null;
  owner: Member | null;
  createdBy: Member;
  programs: CaseProgram[];
  tasks: CaseTask[];
  _count: { programs: number; tasks: number };
  createdAt: string;
  updatedAt: string;
};
type CaseOptions = { members: Member[]; research: ResearchOption[] };
type CaseForm = {
  fullName: string;
  email: string;
  phone: string;
  serviceType: ServiceType;
  stage: CaseStage;
  destinationCountry: string;
  subjectArea: string;
  studyLevel: string;
  targetIntake: string;
  budgetAmount: string;
  budgetCurrency: string;
  notes: string;
  ownerId: string;
};

const services: Record<ServiceType, string> = {
  STUDY_ABROAD: "Study abroad",
  EDUCATIONAL_CONSULTANCY: "Educational consultancy",
  TEACHER_TRAINING: "Teacher training",
  CURRICULUM_SUPPORT: "Curriculum support",
  STUDENT_SUPPORT: "Student support",
  EDTECH: "EdTech",
  OTHER: "Other",
};
const stages: CaseStage[] = [
  "ENQUIRY",
  "ASSESSMENT",
  "RESEARCH",
  "APPLICATION",
  "OFFER",
  "VISA",
  "ENROLLED",
  "CLOSED",
];
const stageLabels: Record<CaseStage, string> = {
  ENQUIRY: "Enquiry",
  ASSESSMENT: "Assessment",
  RESEARCH: "Research",
  APPLICATION: "Application",
  OFFER: "Offer",
  VISA: "Visa",
  ENROLLED: "Enrolled",
  CLOSED: "Closed",
};

function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    if (diffSec < 60) return "just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays === 1) return "yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}
const programStatuses: ProgramStatus[] = [
  "SHORTLISTED",
  "PREPARING",
  "SUBMITTED",
  "WAITING",
  "OFFER_RECEIVED",
  "DECLINED",
  "WITHDRAWN",
  "ENROLLED",
];
const programStatusLabels: Record<ProgramStatus, string> = {
  SHORTLISTED: "Shortlisted",
  PREPARING: "Preparing application",
  SUBMITTED: "Submitted",
  WAITING: "Awaiting decision",
  OFFER_RECEIVED: "Offer received",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
  ENROLLED: "Enrolled",
};
const priorityTone: Record<Priority, string> = {
  LOW: "bg-slate-100 text-slate-600",
  NORMAL: "bg-blue-50 text-blue-700",
  HIGH: "bg-orange-50 text-orange-700",
  URGENT: "bg-rose-50 text-rose-700",
};
const assigneeTones = [
  "bg-violet-700 text-white",
  "bg-amber-600 text-white",
  "bg-emerald-600 text-white",
  "bg-sky-600 text-white",
  "bg-rose-600 text-white",
  "bg-indigo-600 text-white",
];

const quickTaskPresets = [
  {
    icon: "📄",
    title: "Request bank statement & affidavit",
    priority: "HIGH" as const,
    description: "Request official 6-month bank statement and signed sponsor affidavit to verify funding eligibility.",
    daysDue: 5,
  },
  {
    icon: "📝",
    title: "Review SOP & Personal Statement",
    priority: "NORMAL" as const,
    description: "Provide feedback on the student's Statement of Purpose and academic CV/resume.",
    daysDue: 4,
  },
  {
    icon: "🛂",
    title: "Book visa biometric & medical appointment",
    priority: "URGENT" as const,
    description: "Schedule biometric enrollment appointment and verify passport validity with visa checklist.",
    daysDue: 3,
  },
  {
    icon: "📬",
    title: "Submit application fee & transcripts",
    priority: "HIGH" as const,
    description: "Ensure university application fee is paid and official transcripts are uploaded.",
    daysDue: 7,
  },
  {
    icon: "✈️",
    title: "Pre-departure briefing & accommodation",
    priority: "NORMAL" as const,
    description: "Conduct pre-departure orientation, housing confirmation, and travel insurance review.",
    daysDue: 14,
  },
];

const emptyForm: CaseForm = {
  fullName: "",
  email: "",
  phone: "",
  serviceType: "STUDY_ABROAD",
  stage: "ENQUIRY",
  destinationCountry: "",
  subjectArea: "",
  studyLevel: "",
  targetIntake: "",
  budgetAmount: "",
  budgetCurrency: "USD",
  notes: "",
  ownerId: "",
};

function money(amount: string | number | null, currency: string | null) {
  return amount == null
    ? "Not recorded"
    : `${currency ?? ""} ${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim();
}
function dateLabel(value: string | null) {
  return value
    ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Not set";
}
function researchName(record: ResearchOption) {
  return `${record.institutionName || "Institution not set"} · ${record.title}`;
}
function initialValues(record?: StudentCase): CaseForm {
  return record
    ? {
        fullName: record.fullName,
        email: record.email ?? "",
        phone: record.phone ?? "",
        serviceType: record.serviceType,
        stage: record.stage,
        destinationCountry: record.destinationCountry ?? "",
        subjectArea: record.subjectArea ?? "",
        studyLevel: record.studyLevel ?? "",
        targetIntake: record.targetIntake ?? "",
        budgetAmount: record.budgetAmount == null ? "" : String(record.budgetAmount),
        budgetCurrency: record.budgetCurrency ?? "USD",
        notes: record.notes ?? "",
        ownerId: record.owner?.id ?? "",
      }
    : { ...emptyForm };
}
function initials(name: string) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}
function isOverdue(task: CaseTask) {
  return Boolean(
    task.dueDate &&
      task.status !== "READY" &&
      task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10),
  );
}

export function StudentCasesPage() {
  const { user } = useAdminSession();
  const navigate = useNavigate();
  const [cases, setCases] = useState<StudentCase[]>([]);
  const [options, setOptions] = useState<CaseOptions>({ members: [], research: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [showCreate, setShowCreate] = useState(false);
  const [showReports, setShowReports] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (serviceFilter !== "ALL") params.set("service", serviceFilter);
      if (stageFilter !== "ALL") params.set("stage", stageFilter);
      const [data, optionData] = await Promise.all([
        requestApi<StudentCase[]>(`/cases${params.size ? `?${params.toString()}` : ""}`),
        requestApi<CaseOptions>("/cases/options"),
      ]);
      setCases(data);
      setOptions(optionData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load cases.");
    } finally {
      setLoading(false);
    }
  }, [query, serviceFilter, stageFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  const activeCount = cases.filter((item) => item.stage !== "CLOSED" && item.stage !== "ENROLLED").length;
  const studyAbroadCount = cases.filter((item) => item.serviceType === "STUDY_ABROAD").length;
  const attachedPrograms = cases.reduce((total, item) => total + item.programs.length, 0);

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Client follow-through</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Cases</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Coordinate student support from first enquiry to application outcome, with researched programs and follow-up tasks linked to each case.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReports(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm"
          >
            <FileSpreadsheet size={16} className="text-emerald-600" /> Reports & Export
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]"
          >
            <Plus size={17} /> New case
          </button>
        </div>
      </header>
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Metric icon={<Users size={17} />} label="Active cases" value={loading ? "—" : String(activeCount)} detail="Open student and client journeys" />
        <Metric icon={<GraduationCap size={17} />} label="Study abroad" value={loading ? "—" : String(studyAbroadCount)} detail="Cases with international study goals" />
        <Metric icon={<BookOpenCheck size={17} />} label="Program options" value={loading ? "—" : String(attachedPrograms)} detail="Research records linked to cases" />
      </div>
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-bold">Case pipeline</h2>
            <p className="mt-0.5 text-xs text-slate-500">Move each client forward and keep program choices attached.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-slate-400">
              <Search size={15} />
              <span className="sr-only">Search cases</span>
              <input
                className="w-36 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 sm:w-48"
                placeholder="Name, subject, intake…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <select
              aria-label="Filter by service"
              className="h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              value={serviceFilter}
              onChange={(event) => setServiceFilter(event.target.value)}
            >
              <option value="ALL">All services</option>
              {Object.entries(services).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Filter by stage"
              className="h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              value={stageFilter}
              onChange={(event) => setStageFilter(event.target.value)}
            >
              <option value="ALL">All stages</option>
              {stages.map((stage) => (
                <option key={stage} value={stage}>{stageLabels[stage]}</option>
              ))}
            </select>
          </div>
        </header>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading cases…</p>
        ) : cases.length === 0 ? (
          <div className="grid min-h-64 place-items-center px-5 py-9 text-center">
            <div>
              <UserRound className="mx-auto text-[#6722a2]" size={30} />
              <h3 className="mt-3 font-semibold">
                {query || serviceFilter !== "ALL" || stageFilter !== "ALL" ? "No matching cases" : "Start with a student or client case"}
              </h3>
              <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-slate-500">
                {query || serviceFilter !== "ALL" || stageFilter !== "ALL"
                  ? "Try a different search or filter."
                  : "Record the client's goals, assign a team member, and connect research records as possible programs."}
              </p>
              {!query && serviceFilter === "ALL" && stageFilter === "ALL" && (
                <button
                  onClick={() => setShowCreate(true)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white"
                >
                  <Plus size={15} /> Create first case
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-[#fbfaf8] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Student / client</th>
                  <th className="px-4 py-3">Service & goals</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Programs</th>
                  <th className="px-4 py-3">Follow-ups</th>
                  <th className="px-5 py-3">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cases.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => navigate(`/admin/cases/${item.id}`)}
                    className="cursor-pointer transition hover:bg-[#fcfafc]"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{item.fullName}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.email || item.phone || "No contact details"}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-slate-700">{services[item.serviceType]}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {[item.destinationCountry, item.subjectArea, item.targetIntake].filter(Boolean).join(" · ") || "Goals not set"}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          item.stage === "ENROLLED"
                            ? "bg-emerald-50 text-emerald-700"
                            : item.stage === "CLOSED"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-violet-50 text-violet-700"
                        }`}
                      >
                        {stageLabels[item.stage]}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {item.programs.length} linked
                      {item.programs.length > 0 && (
                        <span className="mt-1 block max-w-48 truncate text-xs text-slate-500">
                          {item.programs[0].researchEntry.institutionName} · {item.programs[0].researchEntry.title}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                        <ListTodo size={14} className="text-[#6722a2]" />
                        <span>{item._count?.tasks ?? item.tasks?.length ?? 0}</span>
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">{item.owner?.displayName ?? "Unassigned"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {showCreate && (
        <CaseDialog
          members={options.members}
          currentUserId={user?.id}
          onClose={() => setShowCreate(false)}
          onSaved={(item) => {
            setShowCreate(false);
            navigate(`/admin/cases/${item.id}`);
          }}
        />
      )}
      {showReports && <ReportExportModal initialTab="CASES" onClose={() => setShowReports(false)} />}
    </section>
  );
}

export function StudentCaseDetailPage() {
  const { user } = useAdminSession();
  const { caseId = "" } = useParams();
  const [studentCase, setStudentCase] = useState<StudentCase | null>(null);
  const [options, setOptions] = useState<CaseOptions>({ members: [], research: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [addingProgram, setAddingProgram] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [taskPreset, setTaskPreset] = useState<{
    title: string;
    description: string;
    priority: Priority;
    dueDate: string;
  } | null>(null);
  const [taskFilter, setTaskFilter] = useState<"ALL" | "OPEN" | "COMPLETED">("ALL");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [sendingMilestoneEmail, setSendingMilestoneEmail] = useState(false);
  const [milestoneFeedback, setMilestoneFeedback] = useState<string | null>(null);

  function notifyMilestone(message: string) {
    setMilestoneFeedback(message);
    setTimeout(() => setMilestoneFeedback(null), 5000);
  }

  async function handleWhatsAppClick() {
    if (!studentCase?.phone) return;
    try {
      const res = await requestApi<{ text: string; url: string | null }>(`/cases/${caseId}/whatsapp-link`);
      if (res.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
      } else {
        notifyMilestone("Unable to format WhatsApp link with the current phone number.");
      }
    } catch {
      notifyMilestone("Failed to generate WhatsApp link.");
    }
  }

  async function handleSendMilestoneEmail() {
    setSendingMilestoneEmail(true);
    setActionError("");
    try {
      const res = await requestApi<{ success: boolean; whatsappUrl: string | null }>(`/cases/${caseId}/milestone-alert`, {
        method: "POST",
      });
      if (res.success) {
        notifyMilestone(`Milestone alert email dispatched to ${studentCase?.fullName || "student"} & advisor!`);
      } else {
        notifyMilestone("Milestone alert preview logged (SMTP preview mode).");
      }
      await load();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "Could not send milestone alert.");
    } finally {
      setSendingMilestoneEmail(false);
    }
  }

  const load = useCallback(async () => {
    setError("");
    try {
      const [detail, optionData] = await Promise.all([
        requestApi<StudentCase>(`/cases/${caseId}`),
        requestApi<CaseOptions>("/cases/options"),
      ]);
      setStudentCase(detail);
      setOptions(optionData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load the case.");
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateProgram(programId: string, patch: Record<string, unknown>) {
    setActionError("");
    try {
      await requestApi(`/cases/${caseId}/programs/${programId}`, { method: "PATCH", body: JSON.stringify(patch) });
      await load();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "Could not update this program.");
    }
  }

  async function removeProgram(programId: string) {
    setActionError("");
    try {
      await requestApi(`/cases/${caseId}/programs/${programId}`, { method: "DELETE" });
      await load();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "Could not remove this program.");
    }
  }

  async function saveCase(form: CaseForm) {
    if (!studentCase) return;
    setSaving(true);
    setActionError("");
    const isStageTransition = form.stage !== studentCase.stage;
    try {
      await requestApi(`/cases/${caseId}`, { method: "PATCH", body: JSON.stringify(toCasePayload(form)) });
      setEditing(false);
      await load();
      if (isStageTransition) {
        notifyMilestone(`Case progressed to ${stageLabels[form.stage]}. Automated milestone alert email dispatched!`);
      }
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "Could not save case details.");
    } finally {
      setSaving(false);
    }
  }

  async function updateTaskStatus(taskId: string, status: CaseTaskStatus) {
    setActionError("");
    try {
      await requestApi(`/tasks/${taskId}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setStudentCase((current) =>
        current
          ? {
              ...current,
              tasks: current.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
            }
          : current,
      );
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "Could not update this task.");
    }
  }

  function triggerPreset(preset: (typeof quickTaskPresets)[number]) {
    const d = new Date();
    d.setDate(d.getDate() + preset.daysDue);
    setTaskPreset({
      title: preset.title,
      description: preset.description,
      priority: preset.priority,
      dueDate: d.toISOString().slice(0, 10),
    });
    setAddingTask(true);
  }

  if (loading) return <section className="py-8 text-sm text-slate-500">Loading case…</section>;
  if (error || !studentCase) {
    return (
      <section className="py-8">
        <Link to="/admin/cases" className="inline-flex items-center gap-2 text-sm font-semibold text-[#6722a2]">
          <ArrowLeft size={16} /> Cases
        </Link>
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || "Case not found."}
        </p>
      </section>
    );
  }

  const alreadyLinked = new Set(studentCase.programs.map((program) => program.researchEntry.id));
  const availableResearch = options.research.filter(
    (record) => !alreadyLinked.has(record.id) && (record.serviceType === studentCase.serviceType || studentCase.serviceType === "STUDY_ABROAD"),
  );
  const nextDeadline = studentCase.programs
    .map((program) => program.applicationDeadline)
    .filter((value): value is string => Boolean(value))
    .sort()[0] ?? null;

  const filteredTasks = (studentCase.tasks || []).filter((task) => {
    if (taskFilter === "OPEN") return task.status !== "READY";
    if (taskFilter === "COMPLETED") return task.status === "READY";
    return true;
  });
  const openTasksCount = (studentCase.tasks || []).filter((task) => task.status !== "READY").length;
  const completedTasksCount = (studentCase.tasks || []).filter((task) => task.status === "READY").length;

  return (
    <section className="py-7">
      <Link to="/admin/cases" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-[#6722a2]">
        <ArrowLeft size={16} /> All cases
      </Link>
      {actionError && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{actionError}</p>}
      {milestoneFeedback && (
        <div role="status" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span className="font-semibold">{milestoneFeedback}</span>
          </div>
          <button type="button" onClick={() => setMilestoneFeedback(null)} className="rounded p-1 text-emerald-600 hover:bg-emerald-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Header */}
      <header className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">
            {services[studentCase.serviceType]} · case file
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{studentCase.fullName}</h1>
          <p className="mt-2 text-sm text-slate-500">
            {[studentCase.email, studentCase.phone].filter(Boolean).join(" · ") || "No contact details recorded"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {studentCase.phone ? (
            <button
              type="button"
              onClick={handleWhatsAppClick}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#20ba59] transition"
              title="Open pre-composed milestone update in WhatsApp"
            >
              <MessageSquare size={16} /> WhatsApp Student
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-400 cursor-not-allowed"
              title="Add a student phone number to enable WhatsApp messaging"
            >
              <MessageSquare size={16} /> WhatsApp
            </button>
          )}

          <button
            type="button"
            disabled={sendingMilestoneEmail}
            onClick={handleSendMilestoneEmail}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 text-sm font-bold text-[#6722a2] shadow-sm hover:bg-violet-100 transition disabled:opacity-50"
            title="Dispatch official milestone alert email to student & consultant"
          >
            <Mail size={16} />
            {sendingMilestoneEmail ? "Sending…" : "Email Milestone"}
          </button>

          <select
            aria-label="Case stage"
            value={studentCase.stage}
            onChange={(event) => void saveCase({ ...initialValues(studentCase), stage: event.target.value as CaseStage })}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm"
          >
            {stages.map((stage) => (
              <option key={stage} value={stage}>{stageLabels[stage]}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
            title="Print or export student case dossier to PDF"
          >
            <Printer size={15} /> Print / Save PDF
          </button>
          <button onClick={() => setEditing(true)} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold shadow-sm hover:bg-slate-50">
            Edit details
          </button>
        </div>
      </header>

      {/* Interactive Milestone Progress Bar */}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#efebe7] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Student Journey Milestones</p>
          {studentCase.lastMilestoneAlertSentAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 size={12} /> Milestone alert dispatched {formatRelativeTime(studentCase.lastMilestoneAlertSentAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
              <Clock size={12} /> Auto-dispatches on stage change
            </span>
          )}
        </div>
        <div className="flex min-w-[650px] items-center justify-between">
          {stages.slice(0, 7).map((stage, idx) => {
            const currentIndex = stages.indexOf(studentCase.stage);
            const isPast = idx < currentIndex;
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => void saveCase({ ...initialValues(studentCase), stage })}
                title={`Advance to ${stageLabels[stage]}`}
                className={`group flex flex-1 flex-col items-center text-center transition ${
                  isCurrent ? "font-bold text-[#6722a2]" : isPast ? "text-slate-700 font-medium" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <div className="flex w-full items-center">
                  {idx > 0 && <div className={`h-0.5 flex-1 transition ${isPast || isCurrent ? "bg-[#6722a2]" : "bg-slate-200"}`} />}
                  <div
                    className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition ${
                      isCurrent
                        ? "bg-[#6722a2] text-white shadow ring-4 ring-violet-100"
                        : isPast
                        ? "bg-[#6722a2] text-white"
                        : "border-2 border-slate-200 bg-white text-slate-400 group-hover:border-slate-300"
                    }`}
                  >
                    {isPast ? <Check size={13} strokeWidth={3} /> : idx + 1}
                  </div>
                  {idx < 6 && <div className={`h-0.5 flex-1 transition ${isPast ? "bg-[#6722a2]" : "bg-slate-200"}`} />}
                </div>
                <span className="mt-2 text-[11px] leading-tight">{stageLabels[stage]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DetailMetric label="Destination" value={studentCase.destinationCountry || "Not set"} />
        <DetailMetric label="Subject area" value={studentCase.subjectArea || "Not set"} />
        <DetailMetric label="Study level / intake" value={[studentCase.studyLevel, studentCase.targetIntake].filter(Boolean).join(" · ") || "Not set"} />
        <DetailMetric label="Next application deadline" value={dateLabel(nextDeadline)} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.75fr)]">
        {/* Shortlisted Programs */}
        <section className="overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-bold">Program shortlist & applications</h2>
              <p className="mt-0.5 text-xs text-slate-500">Compare researched options and follow each application separately.</p>
            </div>
            <button
              onClick={() => setAddingProgram(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#6722a2] px-3 py-2 text-xs font-bold text-white hover:bg-[#581c87]"
            >
              <Plus size={14} /> Add program
            </button>
          </header>
          {studentCase.programs.length ? (
            <div className="divide-y divide-slate-100">
              {studentCase.programs.map((program) => (
                <CaseProgramCard
                  key={program.id}
                  program={program}
                  onStatus={(status) => void updateProgram(program.id, { status })}
                  onDeadline={(applicationDeadline) => void updateProgram(program.id, { applicationDeadline: applicationDeadline || null })}
                  onRemove={() => void removeProgram(program.id)}
                />
              ))}
            </div>
          ) : (
            <div className="grid min-h-44 place-items-center px-5 py-8 text-center">
              <div>
                <GraduationCap className="mx-auto text-[#6722a2]" size={26} />
                <h3 className="mt-2 font-semibold">No programs linked yet</h3>
                <p className="mt-1 text-sm text-slate-500">Add a saved program from Research to compare it with this client’s goals.</p>
                <Link to="/admin/research" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#6722a2]">
                  Open Research <ExternalLink size={14} />
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Aside: Case Owner & Notes */}
        <aside className="space-y-5">
          <section className="rounded-2xl border border-[#efebe7] bg-white p-5">
            <h2 className="font-bold">Case owner</h2>
            <p className="mt-2 text-sm text-slate-700">{studentCase.owner?.displayName ?? "Unassigned"}</p>
            <p className="mt-1 text-xs text-slate-500">Created by {studentCase.createdBy.displayName}</p>
            <div className="my-4 border-t border-slate-100" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Budget guide</h3>
            <p className="mt-2 text-lg font-bold">{money(studentCase.budgetAmount, studentCase.budgetCurrency)}</p>
            <p className="mt-1 text-xs text-slate-400">Planning figure shared by the client.</p>
          </section>
          <section className="rounded-2xl border border-[#efebe7] bg-white p-5">
            <h2 className="font-bold">Case notes</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{studentCase.notes || "No notes yet."}</p>
            <button onClick={() => setEditing(true)} className="mt-3 text-xs font-semibold text-[#6722a2] hover:underline">
              Update notes
            </button>
          </section>
        </aside>
      </div>

      {/* Linked Follow-up Tasks Section */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]">
              <ListTodo size={17} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold">Follow-up tasks</h2>
                <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-800">
                  {studentCase.tasks.length}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Action items linked to this student that also appear on the team Activity board.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTaskFilter("ALL")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  taskFilter === "ALL" ? "bg-white font-bold text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                All ({studentCase.tasks.length})
              </button>
              <button
                type="button"
                onClick={() => setTaskFilter("OPEN")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  taskFilter === "OPEN" ? "bg-white font-bold text-[#6722a2] shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Open ({openTasksCount})
              </button>
              <button
                type="button"
                onClick={() => setTaskFilter("COMPLETED")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  taskFilter === "COMPLETED" ? "bg-white font-bold text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Ready ({completedTasksCount})
              </button>
            </div>

            <button
              onClick={() => {
                setTaskPreset(null);
                setAddingTask(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6722a2] px-3 text-xs font-bold text-white transition hover:bg-[#581c87]"
            >
              <Plus size={14} /> Add follow-up
            </button>
          </div>
        </header>

        {/* One-Click Quick Presets Bar */}
        <div className="border-b border-slate-100 bg-[#faf8f5] px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <Sparkles size={12} className="text-amber-500" /> Quick actions:
            </span>
            {quickTaskPresets.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => triggerPreset(preset)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs transition hover:border-[#6722a2] hover:text-[#6722a2]"
              >
                <span>{preset.icon}</span>
                <span>{preset.title.split("&")[0].trim()}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Task List */}
        {filteredTasks.length ? (
          <ul className="divide-y divide-slate-100">
            {filteredTasks.map((task) => (
              <li
                key={task.id}
                className="group flex flex-col gap-3 p-4 transition hover:bg-[#fcfaf6] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void updateTaskStatus(task.id, task.status === "READY" ? "TODO" : "READY")}
                    title={task.status === "READY" ? "Mark as to do" : "Mark as completed"}
                    className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition ${
                      task.status === "READY"
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-slate-300 bg-white text-transparent hover:border-[#6722a2]"
                    }`}
                  >
                    {task.status === "READY" && <Check size={13} strokeWidth={3} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/admin/tasks/${task.id}`}
                        className={`truncate text-sm font-semibold transition hover:text-[#6722a2] ${
                          task.status === "READY" ? "text-slate-400 line-through" : "text-slate-900"
                        }`}
                      >
                        {task.title}
                      </Link>
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${priorityTone[task.priority]}`}>
                        {task.priority}
                      </span>
                      {task.status === "IN_PROGRESS" && (
                        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[9px] font-bold text-violet-800">
                          In Progress
                        </span>
                      )}
                      {task.status === "REVIEW" && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-800">
                          Review
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">{task.description}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={12} className={isOverdue(task) ? "text-rose-600" : ""} />
                        <span className={isOverdue(task) ? "font-semibold text-rose-600" : ""}>
                          {dateLabel(task.dueDate)} {isOverdue(task) && "(Overdue)"}
                        </span>
                      </span>
                      {Boolean(task._count?.attachments) && (
                        <span className="inline-flex items-center gap-1 text-slate-500" title={`${task._count?.attachments} attachment(s)`}>
                          <Paperclip size={12} />
                          <span>{task._count?.attachments}</span>
                        </span>
                      )}
                      {Boolean(task._count?.subtasks) && (
                        <span className="inline-flex items-center gap-1 text-slate-500" title={`${task._count?.subtasks} checklist item(s)`}>
                          <CheckSquare size={12} />
                          <span>{task._count?.subtasks} items</span>
                        </span>
                      )}
                      {Boolean(task._count?.comments) && (
                        <span className="inline-flex items-center gap-1 text-slate-500" title={`${task._count?.comments} comment(s)`}>
                          <span>💬 {task._count?.comments}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 pt-2 sm:border-0 sm:pt-0">
                  <div className="flex items-center gap-2">
                    {task.assignees.length ? (
                      <div className="flex -space-x-1.5" title={task.assignees.map((a) => a.user.displayName).join(", ")}>
                        {task.assignees.slice(0, 3).map(({ user: member }, idx) => (
                          <span
                            key={member.id}
                            className={`grid size-6 place-items-center rounded-full ring-2 ring-white text-[9px] font-bold ${
                              assigneeTones[idx % assigneeTones.length]
                            }`}
                          >
                            {initials(member.displayName)}
                          </span>
                        ))}
                        {task.assignees.length > 3 && (
                          <span className="grid size-6 place-items-center rounded-full bg-slate-200 ring-2 ring-white text-[8px] font-bold text-slate-600">
                            +{task.assignees.length - 3}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">Unassigned</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={task.status}
                      onChange={(event) => void updateTaskStatus(task.id, event.target.value as CaseTaskStatus)}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                    >
                      <option value="TODO">To do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="REVIEW">Review</option>
                      <option value="READY">Ready</option>
                    </select>

                    <Link
                      to={`/admin/tasks/${task.id}`}
                      title="Open task details"
                      className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-400 transition hover:bg-slate-50 hover:text-[#6722a2]"
                    >
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid min-h-36 place-items-center px-5 py-8 text-center">
            <div>
              <Check className="mx-auto text-[#6722a2]" size={24} />
              <h3 className="mt-2 text-sm font-semibold">
                {taskFilter === "ALL" ? "No follow-ups yet" : `No ${taskFilter.toLowerCase()} follow-up tasks`}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {taskFilter === "ALL"
                  ? "Use the quick action buttons above or click 'Add follow-up' to create a task."
                  : "All clear in this view."}
              </p>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <CaseDialog
          record={studentCase}
          members={options.members}
          onClose={() => setEditing(false)}
          onSubmit={(form) => void saveCase(form)}
          saving={saving}
        />
      )}

      {addingProgram && (
        <AddProgramDialog
          research={availableResearch}
          onClose={() => setAddingProgram(false)}
          onAdded={async (researchEntryId, applicationDeadline) => {
            setSaving(true);
            setActionError("");
            try {
              await requestApi(`/cases/${caseId}/programs`, {
                method: "POST",
                body: JSON.stringify({ researchEntryId, applicationDeadline: applicationDeadline || null }),
              });
              setAddingProgram(false);
              await load();
            } catch (reason) {
              setActionError(reason instanceof Error ? reason.message : "Could not add this program.");
            } finally {
              setSaving(false);
            }
          }}
          saving={saving}
        />
      )}

      {addingTask && (
        <CaseTaskDialog
          members={options.members}
          defaultAssigneeId={studentCase.owner?.id ?? user?.id}
          initialData={taskPreset}
          onClose={() => {
            setAddingTask(false);
            setTaskPreset(null);
          }}
          onCreated={async (payload) => {
            setSaving(true);
            setActionError("");
            try {
              await requestApi(`/cases/${caseId}/tasks`, {
                method: "POST",
                body: JSON.stringify(payload),
              });
              setAddingTask(false);
              setTaskPreset(null);
              await load();
            } catch (reason) {
              setActionError(reason instanceof Error ? reason.message : "Could not create the task.");
            } finally {
              setSaving(false);
            }
          }}
          saving={saving}
        />
      )}
    </section>
  );
}

function CaseTaskDialog({
  members,
  defaultAssigneeId,
  initialData,
  onClose,
  onCreated,
  saving,
}: {
  members: Member[];
  defaultAssigneeId?: string;
  initialData?: { title: string; description: string; priority: Priority; dueDate: string } | null;
  onClose: () => void;
  onCreated: (payload: Record<string, unknown>) => Promise<void>;
  saving: boolean;
}) {
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const values = new FormData(event.currentTarget);
    const assigneeId = String(values.get("assigneeId") || "");
    try {
      await onCreated({
        title: values.get("title"),
        description: values.get("description"),
        priority: values.get("priority"),
        dueDate: values.get("dueDate") || undefined,
        ...(assigneeId ? { assigneeIds: [assigneeId] } : {}),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the task.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="case-task-title" className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 id="case-task-title" className="text-xl font-bold">
              {initialData?.title ? "Confirm Follow-up Task" : "Add a follow-up"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">This task will automatically appear on the shared Activity board.</p>
          </div>
          <button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm font-medium sm:col-span-2">
            Task title
            <input
              autoFocus
              required
              minLength={2}
              maxLength={240}
              name="title"
              defaultValue={initialData?.title ?? ""}
              className="form-input mt-1"
              placeholder="e.g. Request academic transcripts"
            />
          </label>

          <label className="block text-sm font-medium sm:col-span-2">
            Details <span className="font-normal text-slate-400">(optional)</span>
            <textarea
              name="description"
              maxLength={3000}
              defaultValue={initialData?.description ?? ""}
              className="form-input mt-1 min-h-20 resize-y"
              placeholder="Context or instructions for the team…"
            />
          </label>

          <label className="block text-sm font-medium">
            Priority
            <select
              name="priority"
              defaultValue={initialData?.priority ?? "NORMAL"}
              className="form-input mt-1"
            >
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </label>

          <label className="block text-sm font-medium">
            Due date
            <input
              type="date"
              name="dueDate"
              defaultValue={initialData?.dueDate ?? ""}
              className="form-input mt-1"
            />
          </label>

          <label className="block text-sm font-medium sm:col-span-2">
            Assign to
            <select name="assigneeId" defaultValue={defaultAssigneeId ?? ""} className="form-input mt-1">
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName}
                </option>
              ))}
            </select>
          </label>

          {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}

          <div className="mt-3 flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold">
              Cancel
            </button>
            <button
              disabled={saving}
              className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#581c87] disabled:opacity-60"
            >
              {saving ? "Creating…" : "Create follow-up"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CaseProgramCard({
  program,
  onStatus,
  onDeadline,
  onRemove,
}: {
  program: CaseProgram;
  onStatus: (value: ProgramStatus) => void;
  onDeadline: (value: string) => void;
  onRemove: () => void;
}) {
  const record = program.researchEntry;
  return (
    <article className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#6722a2]">
            {[record.countryCode, record.degreeLevel, record.subjectArea].filter(Boolean).join(" · ")}
          </p>
          <h3 className="mt-1 text-base font-bold">{record.title}</h3>
          <p className="mt-1 text-sm text-slate-600">{record.institutionName || "Institution not listed"}</p>
        </div>
        <select
          aria-label={`Application status for ${record.title}`}
          value={program.status}
          onChange={(event) => onStatus(event.target.value as ProgramStatus)}
          className="h-9 max-w-52 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
        >
          {programStatuses.map((status) => (
            <option key={status} value={status}>{programStatusLabels[status]}</option>
          ))}
        </select>
      </div>
      <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
        <div className="rounded-lg bg-[#faf9f6] p-3">
          <span className="block text-slate-400">Tuition</span>
          <strong className="mt-1 block text-slate-700">{money(record.tuitionAmount, record.tuitionCurrency)}</strong>
        </div>
        <div className="rounded-lg bg-[#faf9f6] p-3">
          <span className="block text-slate-400">Application fee</span>
          <strong className="mt-1 block text-slate-700">{money(record.applicationFeeAmount, record.applicationFeeCurrency)}</strong>
        </div>
        <div className="rounded-lg bg-[#faf9f6] p-3">
          <span className="block text-slate-400">Intake</span>
          <strong className="mt-1 block text-slate-700">{record.intake || "Not recorded"}</strong>
        </div>
      </div>
      {record.fundingOptions.length > 0 && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <strong>Funding:</strong> {record.fundingOptions.map((option) => option.name).join(" · ")}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3">
        <label className="text-xs font-semibold text-slate-600">
          Application deadline
          <input
            aria-label={`Application deadline for ${record.title}`}
            type="date"
            defaultValue={program.applicationDeadline?.slice(0, 10) ?? ""}
            onBlur={(event) => {
              if (event.target.value !== (program.applicationDeadline?.slice(0, 10) ?? "")) {
                onDeadline(event.target.value);
              }
            }}
            className="mt-1 block h-9 rounded-lg border border-slate-200 px-2 text-xs"
          />
        </label>
        <div className="flex items-center gap-3">
          {record.sourceUrl && (
            <a
              href={record.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6722a2]"
            >
              Research source <ExternalLink size={12} />
            </a>
          )}
          <button onClick={onRemove} className="text-xs font-medium text-slate-400 hover:text-red-700">
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}

function CaseDialog({
  record,
  members,
  currentUserId,
  onClose,
  onSaved,
  onSubmit,
  saving = false,
}: {
  record?: StudentCase;
  members: Member[];
  currentUserId?: string;
  onClose: () => void;
  onSaved?: (item: StudentCase) => void;
  onSubmit?: (form: CaseForm) => void;
  saving?: boolean;
}) {
  const [form, setForm] = useState<CaseForm>(() => initialValues(record));
  const [error, setError] = useState("");
  const edit = Boolean(record);
  const set = <K extends keyof CaseForm>(key: K, value: CaseForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (onSubmit) {
      onSubmit(form);
      return;
    }
    try {
      const item = await requestApi<StudentCase>("/cases", {
        method: "POST",
        body: JSON.stringify(toCasePayload({ ...form, ownerId: form.ownerId || currentUserId || "" })),
      });
      onSaved?.(item);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this case.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="case-dialog-title" className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a42c4]">
              {edit ? "Case profile" : "New client journey"}
            </p>
            <h2 id="case-dialog-title" className="mt-1 text-xl font-bold">
              {edit ? "Edit case details" : "Create a case"}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </header>
        <form onSubmit={(event) => void submit(event)} className="min-h-0 space-y-4 overflow-y-auto px-5 py-5">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Student / client name" required>
              <input
                className="form-input"
                required
                minLength={2}
                maxLength={160}
                value={form.fullName}
                onChange={(event) => set("fullName", event.target.value)}
              />
            </Field>
            <Field label="Service area">
              <select
                className="form-input"
                value={form.serviceType}
                onChange={(event) => set("serviceType", event.target.value as ServiceType)}
              >
                {Object.entries(services).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Email">
              <input
                className="form-input"
                type="email"
                maxLength={320}
                value={form.email}
                onChange={(event) => set("email", event.target.value)}
              />
            </Field>
            <Field label="Phone / WhatsApp">
              <input
                className="form-input"
                maxLength={40}
                value={form.phone}
                onChange={(event) => set("phone", event.target.value)}
              />
            </Field>
            <Field label="Case stage">
              <select
                className="form-input"
                value={form.stage}
                onChange={(event) => set("stage", event.target.value as CaseStage)}
              >
                {stages.map((stage) => (
                  <option key={stage} value={stage}>{stageLabels[stage]}</option>
                ))}
              </select>
            </Field>
            <Field label="Assigned owner">
              <select
                className="form-input"
                value={form.ownerId}
                onChange={(event) => set("ownerId", event.target.value)}
              >
                <option value="">Assign to me</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>{member.displayName}</option>
                ))}
              </select>
            </Field>
            <Field label="Destination country">
              <input
                className="form-input uppercase"
                maxLength={2}
                value={form.destinationCountry}
                onChange={(event) =>
                  set("destinationCountry", event.target.value.replace(/[^a-z]/gi, "").slice(0, 2))
                }
                placeholder="e.g. CA, GB, US"
              />
            </Field>
            <Field label="Subject / area of interest">
              <input
                className="form-input"
                maxLength={160}
                value={form.subjectArea}
                onChange={(event) => set("subjectArea", event.target.value)}
                placeholder="Health sciences, nursing…"
              />
            </Field>
            <Field label="Study level">
              <input
                className="form-input"
                maxLength={100}
                value={form.studyLevel}
                onChange={(event) => set("studyLevel", event.target.value)}
                placeholder="Undergraduate, postgraduate…"
              />
            </Field>
            <Field label="Target intake">
              <input
                className="form-input"
                maxLength={120}
                value={form.targetIntake}
                onChange={(event) => set("targetIntake", event.target.value)}
                placeholder="Fall 2027"
              />
            </Field>
            <Field label="Budget guide">
              <span className="flex gap-2">
                <input
                  className="form-input min-w-20 flex-1"
                  min="0"
                  step="0.01"
                  value={form.budgetAmount}
                  onChange={(event) => set("budgetAmount", event.target.value)}
                  placeholder="Amount"
                />
                <select
                  className="form-input w-24"
                  value={form.budgetCurrency}
                  onChange={(event) => set("budgetCurrency", event.target.value)}
                >
                  {["USD", "GBP", "EUR", "CAD", "AUD", "GHS"].map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              </span>
            </Field>
            <Field label="Notes">
              <textarea
                className="form-input min-h-20 resize-y"
                maxLength={8000}
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
                placeholder="Goals, questions, agreed follow-up…"
              />
            </Field>
          </div>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold">
              Cancel
            </button>
            <button
              disabled={saving}
              type="submit"
              className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {saving ? "Saving…" : edit ? "Save case" : "Create case"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function AddProgramDialog({
  research,
  onClose,
  onAdded,
  saving,
}: {
  research: ResearchOption[];
  onClose: () => void;
  onAdded: (id: string, deadline: string) => void;
  saving: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [deadline, setDeadline] = useState("");
  const filtered = research.filter((item) =>
    `${item.title} ${item.institutionName ?? ""} ${item.countryCode ?? ""} ${item.subjectArea ?? ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="add-program-title" className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="add-program-title" className="text-lg font-bold">Add researched program</h2>
            <p className="mt-1 text-sm text-slate-500">Select an option saved in Research.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </header>
        <div className="space-y-4 p-5">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-slate-400">
            <Search size={15} />
            <span className="sr-only">Search programs</span>
            <input
              className="w-full bg-transparent text-sm text-slate-800 outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search program, institution, country…"
            />
          </label>
          {research.length ? (
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSelected(item.id)}
                  className={`w-full rounded-xl border p-3 text-left ${
                    selected === item.id ? "border-[#6722a2] bg-violet-50" : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span className="block text-sm font-semibold">{researchName(item)}</span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {[item.countryCode, item.subjectArea, item.degreeLevel, item.intake].filter(Boolean).join(" · ")}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              No matching active research records.{" "}
              <Link to="/admin/research" onClick={onClose} className="font-semibold text-[#6722a2] underline">
                Add one in Research
              </Link>
            </div>
          )}
          <Field label="Application deadline">
            <input className="form-input" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
          </Field>
          <button
            disabled={!selected || saving}
            onClick={() => onAdded(selected, deadline)}
            className="w-full rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Adding…" : "Add to this case"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Metric({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-[#efebe7] bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className="grid size-8 place-items-center rounded-lg bg-[#f3eafa] text-[#6722a2]">{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}

function DetailMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#efebe7] bg-white p-4">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 truncate text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-slate-700">
      {label}
      {required && <span className="ml-1 text-red-600">*</span>}
      <span className="mt-0.5 block">{children}</span>
    </label>
  );
}

function toCasePayload(form: CaseForm) {
  return {
    ...form,
    email: form.email || undefined,
    phone: form.phone || undefined,
    destinationCountry: form.destinationCountry.toUpperCase() || undefined,
    subjectArea: form.subjectArea || undefined,
    studyLevel: form.studyLevel || undefined,
    targetIntake: form.targetIntake || undefined,
    budgetAmount: form.budgetAmount ? Number(form.budgetAmount) : null,
    budgetCurrency: form.budgetAmount ? form.budgetCurrency : undefined,
    notes: form.notes || undefined,
    ownerId: form.ownerId || null,
  };
}
