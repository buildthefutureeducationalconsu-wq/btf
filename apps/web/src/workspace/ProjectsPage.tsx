import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, CircleAlert, Columns3, FolderKanban, List, Pencil, Plus, Search, UserRound, X } from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { hasPermission } from "../auth/permissions.js";

type ProjectStatus = "PLANNED" | "ACTIVE" | "BLOCKED" | "AT_RISK" | "COMPLETED" | "CANCELLED";
type ServiceType = "EDUCATIONAL_CONSULTANCY" | "EDTECH" | "TEACHER_TRAINING" | "CURRICULUM_SUPPORT" | "STUDENT_SUPPORT" | "STUDY_ABROAD" | "OTHER";
type OrganizationType = "SCHOOL" | "UNIVERSITY" | "EDUCATION_PROVIDER" | "PARTNER" | "OTHER";
type Member = { id: string; displayName: string; email: string; role: "ADMIN" | "STAFF" };
type Organization = { id: string; name: string; type: OrganizationType };
type ProjectOptions = { organizations: Organization[]; members: Member[] };
type ProjectOwner = { id: string; displayName: string; email: string };
type ProjectSummary = {
  id: string; name: string; serviceType: ServiceType; description: string | null; status: ProjectStatus;
  startDate: string | null; dueDate: string | null; updatedAt: string;
  organization: { id: string; name: string; type: OrganizationType; countryCode: string };
  owner: ProjectOwner; _count: { tasks: number };
};
type ProjectTask = {
  id: string; title: string; description: string | null; status: "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT"; dueDate: string | null;
  createdBy: { id: string; displayName: string };
  assignees: Array<{ user: Member }>;
};
type ProjectDetail = ProjectSummary & { tasks: ProjectTask[] };

const statuses: ProjectStatus[] = ["PLANNED", "ACTIVE", "BLOCKED", "AT_RISK", "COMPLETED", "CANCELLED"];
const statusLabels: Record<ProjectStatus, string> = { PLANNED: "Planned", ACTIVE: "Active", BLOCKED: "Blocked", AT_RISK: "At risk", COMPLETED: "Completed", CANCELLED: "Cancelled" };
const serviceLabels: Record<ServiceType, string> = { EDUCATIONAL_CONSULTANCY: "Educational consultancy", EDTECH: "EdTech", TEACHER_TRAINING: "Teacher training", CURRICULUM_SUPPORT: "Curriculum support", STUDENT_SUPPORT: "Student support", STUDY_ABROAD: "Study abroad", OTHER: "Other" };

function dateLabel(value: string | null) {
  if (!value) return "No date set";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function statusClasses(status: ProjectStatus) {
  if (status === "ACTIVE") return "bg-emerald-50 text-emerald-700";
  if (status === "BLOCKED" || status === "AT_RISK") return "bg-amber-50 text-amber-800";
  if (status === "COMPLETED") return "bg-violet-50 text-violet-700";
  if (status === "CANCELLED") return "bg-slate-100 text-slate-500";
  return "bg-blue-50 text-blue-700";
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const { user } = useAdminSession();
  const canManageProjects = Boolean(user && hasPermission(user, "PROJECTS", "MANAGE"));
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [options, setOptions] = useState<ProjectOptions>({ organizations: [], members: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "ALL">("ALL");

  const load = useCallback(async () => {
    setError("");
    try {
      const [projectData, optionData] = await Promise.all([
        requestApi<ProjectSummary[]>("/projects"),
        requestApi<ProjectOptions>("/projects/options"),
      ]);
      setProjects(projectData);
      setOptions(optionData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => projects.filter((project) => {
    const matchesStatus = statusFilter === "ALL" || project.status === statusFilter;
    const haystack = `${project.name} ${project.organization.name} ${project.owner.displayName} ${serviceLabels[project.serviceType]}`.toLocaleLowerCase();
    return matchesStatus && haystack.includes(query.trim().toLocaleLowerCase());
  }), [projects, query, statusFilter]);
  const activeCount = projects.filter((project) => project.status === "ACTIVE").length;
  const openTaskCount = projects.reduce((total, project) => total + project._count.tasks, 0);
  const overdueCount = projects.filter((project) => project.dueDate && project.status !== "COMPLETED" && project.status !== "CANCELLED" && project.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10)).length;

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Team workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Projects</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Keep client engagements and internal initiatives organized, with their owners, dates, and work in one place.</p></div>
        {canManageProjects && <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]" onClick={() => setShowCreate(true)}><Plus size={17} /> New project</button>}
      </header>
      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <ProjectMetric label="Projects" value={loading ? "—" : String(projects.length)} icon={<FolderKanban size={17} />} />
        <ProjectMetric label="Active" value={loading ? "—" : String(activeCount)} icon={<BriefcaseBusiness size={17} />} />
        <ProjectMetric label="Past due" value={loading ? "—" : String(overdueCount)} icon={<CircleAlert size={17} />} detail={`${openTaskCount} tasks across all projects`} />
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div><h2 className="font-bold">Project portfolio</h2><p className="mt-0.5 text-xs text-slate-500">Client work and internal initiatives.</p></div>
          <div className="flex flex-wrap gap-2">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-slate-400"><Search size={15} /><span className="sr-only">Search projects</span><input className="w-36 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 sm:w-48" placeholder="Search projects" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <label className="sr-only" htmlFor="project-status-filter">Filter projects by status</label><select id="project-status-filter" className="h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as ProjectStatus | "ALL")}><option value="ALL">All statuses</option>{statuses.map((status) => <option value={status} key={status}>{statusLabels[status]}</option>)}</select>
          </div>
        </header>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading projects…</p> : filtered.length === 0 ? (
          <div className="grid min-h-64 place-items-center px-5 py-9 text-center"><div><FolderKanban className="mx-auto text-[#6722a2]" size={29} /><h3 className="mt-3 font-semibold">{projects.length ? "No matching projects" : "Start with a project"}</h3><p className="mt-1 max-w-md text-sm leading-5 text-slate-500">{projects.length ? "Try a different search or status." : "Create a client engagement or internal initiative, then attach tasks and assign the team."}</p>{!projects.length && canManageProjects && <button className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" onClick={() => setShowCreate(true)}><Plus size={15} /> Create first project</button>}</div></div>
        ) : <ul className="divide-y divide-slate-100">{filtered.map((project) => <li key={project.id}>
          <Link to={`/admin/projects/${project.id}`} className="group grid gap-4 px-5 py-4 transition hover:bg-[#fcfafc] sm:grid-cols-[minmax(0,1fr)_150px_150px] sm:items-center">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold text-slate-900 group-hover:text-[#6722a2]">{project.name}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusClasses(project.status)}`}>{statusLabels[project.status]}</span></div><p className="mt-1 truncate text-sm text-slate-500">{project.organization.name} <span className="px-1 text-slate-300">·</span> {serviceLabels[project.serviceType]}</p></div>
            <div className="flex items-center gap-2 text-xs text-slate-600"><span className="grid size-8 place-items-center rounded-full bg-[#f2e8fb] font-bold text-[#6722a2]">{project.owner.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span><span className="min-w-0"><span className="block text-[10px] text-slate-400">OWNER</span><span className="block truncate font-medium">{project.owner.displayName}</span></span></div>
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500 sm:justify-end"><span className="flex items-center gap-1.5"><CalendarDays size={14} />{dateLabel(project.dueDate)}</span><span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 font-semibold">{project._count.tasks} tasks</span></div>
          </Link>
        </li>)}</ul>}
      </section>
      {showCreate && <CreateProjectDialog options={options} onClose={() => setShowCreate(false)} onCreated={async (project) => { setShowCreate(false); await load(); navigate(`/admin/projects/${project.id}`); }} />}
    </section>
  );
}

export function ProjectDetailPage() {
  const { projectId = "" } = useParams();
  const { user } = useAdminSession();
  const canManageProjects = Boolean(user && hasPermission(user, "PROJECTS", "MANAGE"));
  const canManageTasks = Boolean(user && hasPermission(user, "TASKS", "MANAGE"));
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [options, setOptions] = useState<ProjectOptions>({ organizations: [], members: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<"LIST" | "BOARD" | "CALENDAR">("BOARD");
  const [mineOnly, setMineOnly] = useState(false);
  const [workingTaskId, setWorkingTaskId] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [detail, projectOptions] = await Promise.all([
        requestApi<ProjectDetail>(`/projects/${projectId}`),
        requestApi<ProjectOptions>("/projects/options"),
      ]);
      setProject(detail);
      setOptions(projectOptions);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <section className="py-8 text-sm text-slate-500">Loading project…</section>;
  if (error || !project) return <section className="py-8"><Link to="/admin/projects" className="inline-flex items-center gap-2 text-sm font-semibold text-[#6722a2]"><ArrowLeft size={16} /> Projects</Link><p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error || "Project not found."}</p></section>;

  const doneTasks = project.tasks.filter((task) => task.status === "READY").length;
  const taskPercent = project.tasks.length ? Math.round((doneTasks / project.tasks.length) * 100) : 0;
  const visibleTasks = mineOnly && user ? project.tasks.filter((task) => task.assignees.some((assignee) => assignee.user.id === user.id)) : project.tasks;

  async function changeTaskStatus(task: ProjectTask, status: ProjectTask["status"]) {
    setWorkingTaskId(task.id);
    setError("");
    try {
      await requestApi(`/tasks/${task.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update task status.");
    } finally {
      setWorkingTaskId("");
    }
  }

  return (
    <section className="py-7">
      <Link to="/admin/projects" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-[#6722a2]"><ArrowLeft size={16} /> All projects</Link>
      {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <header className="mt-5 flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">{project.organization.name} · {serviceLabels[project.serviceType]}</p><h1 className="mt-1 break-words text-3xl font-bold tracking-tight">{project.name}</h1><p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-6 text-slate-500">{project.description || "No project description yet."}</p></div>{canManageProjects && <button className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold hover:bg-slate-50" onClick={() => setEditing(true)}><Pencil size={15} /> Edit project</button>}</header>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DetailMetric label="Status" value={statusLabels[project.status]} detail={<span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClasses(project.status)}`}>{statusLabels[project.status]}</span>} />
        <DetailMetric label="Project owner" value={project.owner.displayName} detail={<span className="truncate text-xs text-slate-500">{project.owner.email}</span>} />
        <DetailMetric label="Timeline" value={project.startDate ? dateLabel(project.startDate) : "Not started"} detail={<span className="text-xs text-slate-500">Due {dateLabel(project.dueDate)}</span>} />
        <DetailMetric label="Task progress" value={`${doneTasks} of ${project.tasks.length} ready`} detail={<span className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#6722a2]" style={{ width: `${taskPercent}%` }} /></span>} />
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div><h2 className="font-bold">Project tasks</h2><p className="mt-0.5 text-xs text-slate-500">One task set, shown in the view that suits the work.</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 p-1" aria-label="Task view">
              {(["LIST", "BOARD", "CALENDAR"] as const).map((mode) => <button key={mode} type="button" aria-pressed={view === mode} onClick={() => setView(mode)} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition ${view === mode ? "bg-[#f2e8fb] text-[#6722a2]" : "text-slate-500 hover:bg-slate-50"}`}>{mode === "LIST" ? <List size={14} /> : mode === "BOARD" ? <Columns3 size={14} /> : <CalendarDays size={14} />}<span className="hidden sm:inline">{mode[0] + mode.slice(1).toLowerCase()}</span></button>)}
            </div>
            <button type="button" aria-pressed={mineOnly} onClick={() => setMineOnly((current) => !current)} className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${mineOnly ? "border-[#6722a2] bg-[#f2e8fb] text-[#6722a2]" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}><UserRound size={14} /> Me</button>
            {canManageTasks && <Link to={`/admin/tasks?projectId=${project.id}&create=1`} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#6722a2] px-3 text-xs font-bold text-white hover:bg-[#541985]"><Plus size={14} /> Add task</Link>}
          </div>
        </header>
        {project.tasks.length === 0 ? <div className="grid min-h-52 place-items-center px-5 py-8 text-center"><div><FolderKanban className="mx-auto text-[#6722a2]" size={25} /><h3 className="mt-3 font-semibold">No tasks in this project</h3><p className="mt-1 text-sm text-slate-500">Add the first task to start coordinating this work.</p>{canManageTasks && <Link to={`/admin/tasks?projectId=${project.id}&create=1`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#6722a2]">Create a task <Plus size={14} /></Link>}</div></div> : visibleTasks.length === 0 ? <div className="grid min-h-44 place-items-center px-5 py-8 text-center"><div><UserRound className="mx-auto text-[#6722a2]" size={25} /><h3 className="mt-3 font-semibold">No tasks assigned to you</h3><p className="mt-1 text-sm text-slate-500">Turn off Me to see every task in this project.</p></div></div> : view === "LIST" ? <ProjectTaskList tasks={visibleTasks} workingTaskId={workingTaskId} onStatusChange={canManageTasks ? changeTaskStatus : undefined} /> : view === "BOARD" ? <ProjectTaskBoard tasks={visibleTasks} workingTaskId={workingTaskId} onStatusChange={canManageTasks ? changeTaskStatus : undefined} /> : <ProjectTaskCalendar tasks={visibleTasks} workingTaskId={workingTaskId} onStatusChange={canManageTasks ? changeTaskStatus : undefined} />}
      </section>
      {editing && <EditProjectDialog project={project} options={options} onClose={() => setEditing(false)} onSaved={async () => { setEditing(false); await load(); }} />}
    </section>
  );
}

function ProjectTaskList({ tasks, workingTaskId, onStatusChange }: { tasks: ProjectTask[]; workingTaskId: string; onStatusChange?: (task: ProjectTask, status: ProjectTask["status"]) => void }) {
  return <ul className="divide-y divide-slate-100">{tasks.map((task) => <li key={task.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_140px_180px] md:items-center"><TaskSummary task={task} /><p className="flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays size={14} />{dateLabel(task.dueDate)}</p>{onStatusChange ? <TaskStatusSelect task={task} working={workingTaskId === task.id} onChange={onStatusChange} /> : <span className="text-xs font-medium text-slate-500">{boardColumns.find((column) => column.status === task.status)?.title}</span>}</li>)}</ul>;
}

const boardColumns: Array<{ status: ProjectTask["status"]; title: string }> = [
  { status: "TODO", title: "To do" },
  { status: "IN_PROGRESS", title: "In progress" },
  { status: "REVIEW", title: "Review" },
  { status: "READY", title: "Ready" },
];

function ProjectTaskBoard({ tasks, workingTaskId, onStatusChange }: { tasks: ProjectTask[]; workingTaskId: string; onStatusChange?: (task: ProjectTask, status: ProjectTask["status"]) => void }) {
  return <div className="overflow-x-auto px-4 py-5"><div className="grid min-h-[420px] min-w-[1060px] grid-cols-4 items-start gap-5 2xl:min-w-0">{boardColumns.map((column) => {
    const columnTasks = tasks.filter((task) => task.status === column.status);
    return <section key={column.status} className="min-h-64 px-0.5" aria-label={`${column.title}, ${columnTasks.length} tasks`}>
      <header className="flex items-center justify-between border-b border-[#e7e2dc] px-1 pb-3"><div className="flex items-center gap-2"><h3 className="text-sm font-semibold text-slate-800">{column.title}</h3><span className="rounded-full bg-[#eeece9] px-2 py-0.5 text-[10px] font-semibold text-slate-500">{columnTasks.length}</span></div><span className={`size-2 rounded-full ${column.status === "READY" ? "bg-emerald-500" : column.status === "REVIEW" ? "bg-orange-500" : column.status === "IN_PROGRESS" ? "bg-violet-500" : "bg-slate-300"}`} /></header>
      <ul className="space-y-3 pt-3">{columnTasks.map((task) => <li key={task.id} className="rounded-xl border border-[#e9e6e2] bg-white p-3.5 shadow-[0_1px_2px_rgba(20,20,20,0.035)] transition hover:border-violet-200 hover:shadow-sm"><div className="flex items-center"><span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${task.priority === "URGENT" ? "bg-rose-50 text-rose-700" : task.priority === "HIGH" ? "bg-orange-50 text-orange-700" : task.priority === "NORMAL" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"}`}>{task.priority === "NORMAL" ? "Normal" : task.priority}</span></div><h4 className="mt-2.5 text-sm font-semibold leading-5 text-slate-900">{task.title}</h4>{task.description && <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-slate-500">{task.description}</p>}<div className="mt-3"><span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] ${task.dueDate && task.status !== "READY" && task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10) ? "bg-rose-50 font-semibold text-rose-700" : "bg-[#f7f6f4] text-slate-600"}`}><CalendarDays size={12} />{dateLabel(task.dueDate)}</span></div><div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5"><div className="flex -space-x-1.5" aria-label={task.assignees.length ? `Assigned to ${task.assignees.map((assignee) => assignee.user.displayName).join(", ")}` : "Unassigned"}>{task.assignees.slice(0, 3).map(({ user }) => <span key={user.id} title={user.displayName} className="grid size-6 place-items-center rounded-full border-2 border-white bg-[#efe6f5] text-[8px] font-bold text-[#6722a2]">{user.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span>)}{task.assignees.length > 3 && <span className="grid size-6 place-items-center rounded-full border-2 border-white bg-slate-100 text-[8px] font-bold text-slate-600">+{task.assignees.length - 3}</span>}{!task.assignees.length && <span className="text-[10px] text-slate-400">Unassigned</span>}</div><select aria-label={`Move ${task.title}`} disabled={!onStatusChange || workingTaskId === task.id} value={task.status} onChange={(event) => onStatusChange?.(task, event.target.value as ProjectTask["status"])} className="max-w-24 bg-transparent text-right text-[10px] font-semibold text-slate-500 outline-none disabled:opacity-50">{boardColumns.map((stage) => <option key={stage.status} value={stage.status}>{stage.title}</option>)}</select></div></li>)}</ul>
      {!columnTasks.length && <p className="px-1 py-5 text-[11px] text-slate-400">No tasks</p>}
    </section>;
  })}</div></div>;
}

function ProjectTaskCalendar({ tasks, workingTaskId, onStatusChange }: { tasks: ProjectTask[]; workingTaskId: string; onStatusChange?: (task: ProjectTask, status: ProjectTask["status"]) => void }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - mondayOffset);
  const days = Array.from({ length: 42 }, (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index));
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const taskDays = new Map<string, ProjectTask[]>();
  for (const task of tasks) {
    if (!task.dueDate) continue;
    const key = task.dueDate.slice(0, 10);
    taskDays.set(key, [...(taskDays.get(key) ?? []), task]);
  }
  const noDateCount = tasks.filter((task) => !task.dueDate).length;
  const monthTitle = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return <div className="p-4">
    <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-semibold">{monthTitle}</h3><p className="mt-0.5 text-xs text-slate-500">Tasks appear on their due date.</p></div><div className="flex gap-1"><button aria-label="Previous month" className="grid size-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><button aria-label="Next month" className="grid size-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div></div>
    <div className="overflow-x-auto"><div className="grid min-w-[700px] grid-cols-7 border-l border-t border-slate-200">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="border-b border-r border-slate-200 bg-[#f8f7f5] px-2 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">{day}</div>)}{days.map((day) => {
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      const dayTasks = taskDays.get(key) ?? [];
      const currentMonth = day.getMonth() === month.getMonth();
      const today = key === todayKey;
      return <div key={key} className={`min-h-28 border-b border-r border-slate-200 p-1.5 ${currentMonth ? "bg-white" : "bg-slate-50/70"}`}><span className={`grid size-6 place-items-center rounded-full text-[11px] ${today ? "bg-[#6722a2] font-bold text-white" : currentMonth ? "text-slate-700" : "text-slate-300"}`}>{day.getDate()}</span><ul className="mt-1 space-y-1">{dayTasks.slice(0, 3).map((task) => <li key={task.id} className="rounded-md border border-violet-100 bg-violet-50 px-1.5 py-1"><p className="truncate text-[10px] font-semibold text-violet-900" title={task.title}>{task.title}</p><TaskStatusSelect task={task} working={workingTaskId === task.id} onChange={onStatusChange ?? (() => undefined)} canChange={Boolean(onStatusChange)} compact /></li>)}{dayTasks.length > 3 && <li className="px-1 text-[9px] font-medium text-slate-500">+{dayTasks.length - 3} more</li>}</ul></div>;
    })}</div></div>
    {noDateCount > 0 && <p className="mt-3 text-xs text-slate-500">{noDateCount} {noDateCount === 1 ? "task has" : "tasks have"} no due date and {noDateCount === 1 ? "is" : "are"} not shown on the calendar.</p>}
  </div>;
}

function TaskSummary({ task }: { task: ProjectTask }) {
  return <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{task.title}</h3><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{task.priority.toLowerCase()}</span></div>{task.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{task.description}</p>}<p className="mt-1 text-xs text-slate-400">Assigned to {task.assignees.length ? task.assignees.map((assignee) => assignee.user.displayName).join(", ") : "no one yet"}</p></div>;
}

function TaskStatusSelect({ task, working, onChange, compact = false, canChange = true }: { task: ProjectTask; working: boolean; onChange: (task: ProjectTask, status: ProjectTask["status"]) => void; compact?: boolean; canChange?: boolean }) {
  return <label className={compact ? "mt-2 block" : "block"}><span className="sr-only">Status for {task.title}</span><select aria-label={`Status for ${task.title}`} disabled={!canChange || working} className={`${compact ? "w-full border-0 bg-transparent px-0 py-0.5 text-[10px]" : "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"} font-semibold text-slate-600 disabled:opacity-50`} value={task.status} onChange={(event) => onChange(task, event.target.value as ProjectTask["status"])}><option value="TODO">To do</option><option value="IN_PROGRESS">In Progress</option><option value="REVIEW">Review</option><option value="READY">Ready</option></select></label>;
}

function ProjectMetric({ label, value, icon, detail }: { label: string; value: string; icon: ReactNode; detail?: string }) {
  return <div className="flex items-center gap-3 rounded-2xl border border-[#efebe7] bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]">{icon}</span><div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-0.5 text-2xl font-bold">{value}</p>{detail && <p className="mt-1 text-[11px] text-slate-500">{detail}</p>}</div></div>;
}

function DetailMetric({ label, value, detail }: { label: string; value: string; detail: ReactNode }) {
  return <div className="min-w-0 rounded-2xl border border-[#efebe7] bg-white p-4"><p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-2 truncate text-sm font-semibold text-slate-900">{value}</p><div className="mt-2">{detail}</div></div>;
}

function CreateProjectDialog({ options, onClose, onCreated }: { options: ProjectOptions; onClose: () => void; onCreated: (project: ProjectSummary) => Promise<void> }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [organizationChoice, setOrganizationChoice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    const values = new FormData(event.currentTarget);
    const payload = {
      name: values.get("name"),
      ...(organizationChoice === "__new__" ? { organizationName: values.get("organizationName") } : organizationChoice ? { organizationId: organizationChoice } : {}),
      serviceType: values.get("serviceType"), description: values.get("description"), status: values.get("status"),
      ownerId: values.get("ownerId") || undefined, startDate: values.get("startDate") || undefined, dueDate: values.get("dueDate") || undefined,
    };
    try {
      const project = await requestApi<ProjectSummary>("/projects", { method: "POST", body: JSON.stringify(payload) });
      await onCreated(project);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create project."); }
    finally { setSaving(false); }
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="new-project-heading">
      <header className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#8a42c4]">Project setup</p><h2 className="mt-1 text-xl font-bold" id="new-project-heading">Create a project</h2><p className="mt-1 text-sm text-slate-500">Start an internal initiative or client engagement.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
      <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
        <label className="block text-sm font-medium sm:col-span-2">Project name<input className="form-input" name="name" required minLength={2} maxLength={200} placeholder="e.g. Teacher training rollout" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Client or organization<select className="form-input" value={organizationChoice} onChange={(event) => setOrganizationChoice(event.target.value)}><option value="">BTF internal workspace</option>{options.organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}<option value="__new__">Add a new organization…</option></select></label>
        {organizationChoice === "__new__" && <label className="block text-sm font-medium sm:col-span-2">Organization name<input className="form-input" name="organizationName" required minLength={2} maxLength={200} placeholder="School, institution, or client" /></label>}
        <label className="block text-sm font-medium">Service area<select className="form-input" name="serviceType" defaultValue="EDUCATIONAL_CONSULTANCY">{Object.entries(serviceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="block text-sm font-medium">Project owner<select className="form-input" name="ownerId" defaultValue=""><option value="">You (project creator)</option>{options.members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label>
        <label className="block text-sm font-medium">Status<select className="form-input" name="status" defaultValue="PLANNED">{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
        <span aria-hidden="true" />
        <label className="block text-sm font-medium">Start date<input className="form-input" name="startDate" type="date" /></label>
        <label className="block text-sm font-medium">Due date<input className="form-input" name="dueDate" type="date" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Description <span className="font-normal text-slate-400">(optional)</span><textarea className="form-input min-h-24 resize-y" name="description" maxLength={3000} placeholder="What does this project deliver?" /></label>
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Creating…" : "Create project"}</button></div>
      </form>
    </section>
  </div>;
}

function EditProjectDialog({ project, options, onClose, onSaved }: { project: ProjectDetail; options: ProjectOptions; onClose: () => void; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const owners = options.members.some((member) => member.id === project.owner.id)
    ? options.members
    : [{ ...project.owner, role: "STAFF" as const }, ...options.members];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const values = new FormData(event.currentTarget);
    try {
      await requestApi(`/projects/${project.id}`, { method: "PATCH", body: JSON.stringify({
        name: values.get("name"), description: values.get("description"), serviceType: values.get("serviceType"),
        status: values.get("status"), ownerId: values.get("ownerId"), startDate: values.get("startDate") || null, dueDate: values.get("dueDate") || null,
      }) });
      await onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update project."); }
    finally { setSaving(false); }
  }
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="edit-project-heading">
    <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold" id="edit-project-heading">Edit project</h2><p className="mt-1 text-sm text-slate-500">Update ownership, status, and project dates.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
    <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <label className="block text-sm font-medium sm:col-span-2">Project name<input className="form-input" name="name" required minLength={2} maxLength={200} defaultValue={project.name} /></label>
      <label className="block text-sm font-medium">Service area<select className="form-input" name="serviceType" defaultValue={project.serviceType}>{Object.entries(serviceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block text-sm font-medium">Owner<select className="form-input" name="ownerId" defaultValue={project.owner.id}>{owners.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label>
      <label className="block text-sm font-medium">Status<select className="form-input" name="status" defaultValue={project.status}>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
      <span aria-hidden="true" />
      <label className="block text-sm font-medium">Start date<input className="form-input" name="startDate" type="date" defaultValue={project.startDate?.slice(0, 10) ?? ""} /></label>
      <label className="block text-sm font-medium">Due date<input className="form-input" name="dueDate" type="date" defaultValue={project.dueDate?.slice(0, 10) ?? ""} /></label>
      <label className="block text-sm font-medium sm:col-span-2">Description<textarea className="form-input min-h-24 resize-y" name="description" maxLength={3000} defaultValue={project.description ?? ""} /></label>
      {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
      <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving…" : "Save changes"}</button></div>
    </form>
  </section></div>;
}
