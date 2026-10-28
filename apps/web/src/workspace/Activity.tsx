import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Activity as ActivityIcon, ArrowUpRight, CalendarDays, FileSpreadsheet, Paperclip, Plus, Search, UserRound } from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { hasPermission } from "../auth/permissions.js";
import { CreateTaskDialog } from "./CreateTaskDialog.js";
import { ReportExportModal } from "./ReportExportModal.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.js";

type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type ActivityTask = {
  id: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority;
  dueDate: string | null; createdAt: string; updatedAt: string;
  project: { id: string; name: string }; studentCase: { id: string; fullName: string } | null;
  createdBy: { id: string; displayName: string };
  assignees: Array<{ user: { id: string; displayName: string; email: string } }>;
  _count?: { attachments: number; comments: number };
};

const columns: Array<{ status: TaskStatus; title: string; tone: string }> = [
  { status: "TODO", title: "To do", tone: "bg-slate-100 text-slate-600" },
  { status: "IN_PROGRESS", title: "In Progress", tone: "bg-violet-100 text-violet-800" },
  { status: "REVIEW", title: "Review", tone: "bg-amber-100 text-amber-800" },
  { status: "READY", title: "Ready", tone: "bg-emerald-100 text-emerald-800" },
];
const statusLabels: Record<TaskStatus, string> = { TODO: "To do", IN_PROGRESS: "In Progress", REVIEW: "Review", READY: "Ready" };
const priorityTone: Record<TaskPriority, string> = { LOW: "bg-slate-100 text-slate-600", NORMAL: "bg-blue-50 text-blue-700", HIGH: "bg-orange-50 text-orange-700", URGENT: "bg-rose-50 text-rose-700" };

function formatDate(value: string | null) {
  if (!value) return "No due date";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
function isOverdue(task: ActivityTask) { return Boolean(task.dueDate && task.status !== "READY" && task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10)); }
function initials(name: string) { return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?"; }

export function ActivityPage() {
  const { user } = useAdminSession();
  const navigate = useNavigate();
  const canManageTasks = Boolean(user && hasPermission(user, "TASKS", "MANAGE"));
  const [tasks, setTasks] = useState<ActivityTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [view, setView] = useState<"BOARD" | "LIST">("BOARD");
  const [sortBy, setSortBy] = useState<"due" | "newest">("due");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "ALL">("ALL");
  const [workingId, setWorkingId] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showReports, setShowReports] = useState(false);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  const load = useCallback(async () => {
    setError("");
    try { setTasks(await requestApi<ActivityTask[]>("/tasks")); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load team activity."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [task.title, task.description, task.project.name, task.studentCase?.fullName, ...task.assignees.map((item) => item.user.displayName)].some((value) => value?.toLowerCase().includes(term));
    const matchesMine = !mineOnly || Boolean(user && task.assignees.some((item) => item.user.id === user.id));
    const matchesPriority = priorityFilter === "ALL" || task.priority === priorityFilter;
    return matchesSearch && matchesMine && matchesPriority;
  }).sort((first, second) => sortBy === "newest"
    ? second.createdAt.localeCompare(first.createdAt)
    : (first.dueDate ?? "9999-12-31").localeCompare(second.dueDate ?? "9999-12-31")), [mineOnly, priorityFilter, search, sortBy, tasks, user]);

  async function updateStatus(task: ActivityTask, status: TaskStatus) {
    setWorkingId(task.id); setError("");
    try {
      await requestApi(`/tasks/${task.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update task status."); }
    finally { setWorkingId(""); }
  }

  return <section className="min-w-0 pt-1 pb-2">
    <section className="-mx-4 -mt-1 min-w-0 sm:-mx-6 lg:-mx-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9e4dd] bg-[#fbfaf8] px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3"><h1 className="text-xl font-semibold tracking-tight text-slate-900">Activity</h1><div className="flex items-center rounded-full bg-[#eeece9] p-1" aria-label="Task view"><button type="button" onClick={() => setView("LIST")} className={`rounded-full px-3 py-1.5 text-xs ${view === "LIST" ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600"}`}>List</button><button type="button" onClick={() => setView("BOARD")} className={`rounded-full px-3 py-1.5 text-xs ${view === "BOARD" ? "bg-[#211e24] font-semibold text-white shadow-sm" : "text-slate-600"}`}>Board</button></div></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowReports(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm"><FileSpreadsheet size={16} className="text-emerald-600" /> Reports & Export</button>
          {canManageTasks && <button type="button" onClick={() => setShowCreate(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#f58220] px-4 text-sm font-semibold text-white hover:bg-[#e87515]"><Plus size={16} /> Add task</button>}
        </div>
      </header>
      <div className="flex flex-col gap-3 border-b border-[#e9e4dd] bg-[#fbfaf8] px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2"><label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-slate-400 sm:max-w-[420px]"><Search size={14} /><span className="sr-only">Search tasks</span><input className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search tasks, students, projects…" value={search} onChange={(event) => setSearch(event.target.value)} /></label><button type="button" aria-pressed={mineOnly} onClick={() => setMineOnly((current) => !current)} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs ${mineOnly ? "border-violet-200 bg-violet-50 font-semibold text-[#6722a2]" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}><UserRound size={13} /> Me</button></div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end"><div className="flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs text-slate-600"><span>Sort by</span><Select value={sortBy} onValueChange={(value) => setSortBy(value as "due" | "newest")}><SelectTrigger className="h-7 w-auto min-w-[118px] border-0 bg-transparent px-0 py-0 text-xs shadow-none focus:ring-0"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="due">Due date</SelectItem><SelectItem value="newest">Recently added</SelectItem></SelectContent></Select></div><div className="flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs text-slate-600"><span>Filters</span><Select value={priorityFilter} onValueChange={(value) => setPriorityFilter(value as TaskPriority | "ALL")}><SelectTrigger className="h-7 w-auto min-w-[112px] border-0 bg-transparent px-0 py-0 text-xs shadow-none focus:ring-0"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All priority</SelectItem>{(["LOW", "NORMAL", "HIGH", "URGENT"] as TaskPriority[]).map((priority) => <SelectItem key={priority} value={priority}>{priority[0] + priority.slice(1).toLowerCase()}</SelectItem>)}</SelectContent></Select></div><span className="px-1 text-xs text-slate-500">{visibleTasks.length} tasks</span></div>
      </div>
      {error && <p role="alert" className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {loading ? <div className="grid min-h-72 place-items-center text-sm text-slate-500">Loading team activity…</div> : !visibleTasks.length ? <div className="grid min-h-64 place-items-center px-6 py-10 text-center"><div><ActivityIcon className="mx-auto text-[#6722a2]" size={28} /><h2 className="mt-3 font-semibold">{tasks.length ? "No tasks match this view" : "Your team board is ready"}</h2><p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">{tasks.length ? "Try another search or turn off Me to see the full team." : "Tasks created for BTF projects will appear here as the team moves them forward."}</p></div></div> : view === "BOARD" ? (
        <div className="overflow-x-auto overscroll-x-contain px-4 py-3 sm:px-6 lg:px-8"><div className="grid min-h-[calc(100vh-175px)] min-w-[960px] grid-cols-4 items-start gap-4 xl:min-w-0">
          {columns.map((column) => {
            const columnTasks = visibleTasks.filter((task) => task.status === column.status);
            return <section key={column.status} aria-label={`${column.title}, ${columnTasks.length} tasks`} onDragOver={(event) => { if (canManageTasks) { event.preventDefault(); setDragOverStatus(column.status); } }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverStatus(null); }} onDrop={(event) => { if (!canManageTasks) return; event.preventDefault(); const taskId = event.dataTransfer.getData("text/task-id"); const dragged = tasks.find((task) => task.id === taskId); setDragOverStatus(null); if (dragged && dragged.status !== column.status) void updateStatus(dragged, column.status); }} className={`min-h-[420px] rounded-xl px-0.5 transition-colors ${dragOverStatus === column.status ? "bg-violet-50/70 ring-1 ring-violet-200" : ""}`}>
              <header className="flex items-center justify-between border-b border-[#e7e2dc] px-1 pb-3"><div className="flex items-center gap-2"><h2 className="text-sm font-semibold text-slate-800">{column.title}</h2><span className="rounded-full bg-[#eeece9] px-2 py-0.5 text-[10px] font-semibold text-slate-500">{columnTasks.length}</span></div><span className={`size-2 rounded-full ${column.status === "READY" ? "bg-emerald-500" : column.status === "REVIEW" ? "bg-orange-500" : column.status === "IN_PROGRESS" ? "bg-violet-500" : "bg-slate-300"}`} /></header>
              <ul className="space-y-2">{columnTasks.map((task) => <li key={task.id}><ActivityTaskCard task={task} draggable={canManageTasks && workingId !== task.id} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/task-id", task.id); }} onDragEnd={() => setDragOverStatus(null)} onOpen={() => navigate(`/admin/tasks/${task.id}`)} /></li>)}</ul>
              {!columnTasks.length && <p className="px-2 py-5 text-[11px] text-slate-400">No tasks</p>}
            </section>;
          })}
        </div></div>
      ) : <ul className="space-y-2 p-4">{visibleTasks.map((task) => <li key={task.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-violet-200 sm:flex-row sm:items-center sm:px-5"><button type="button" onClick={() => navigate(`/admin/tasks/${task.id}`)} className="min-w-0 flex-1 text-left"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${columns.find((column) => column.status === task.status)?.tone}`}>{statusLabels[task.status]}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityTone[task.priority]}`}>{task.priority.toLowerCase()} priority</span><span className="truncate text-xs text-slate-400">{task.project.name}</span></div><h2 className="mt-1 truncate text-sm font-semibold">{task.title}</h2></button><span className={`flex items-center gap-1.5 text-xs ${isOverdue(task) ? "font-semibold text-rose-700" : "text-slate-500"}`}><CalendarDays size={14} />{formatDate(task.dueDate)}</span><button type="button" onClick={() => navigate(`/admin/tasks/${task.id}`)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#6722a2]">Open <ArrowUpRight size={14} /></button></li>)}</ul>}
    </section>
    {showCreate && <CreateTaskDialog defaultProjectId="" onClose={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); await load(); }} />}
    {showReports && <ReportExportModal initialTab="TASKS" onClose={() => setShowReports(false)} />}
  </section>;
}

function ActivityTaskCard({ task, onOpen, draggable, onDragStart, onDragEnd }: { task: ActivityTask; onOpen: () => void; draggable: boolean; onDragStart: React.DragEventHandler<HTMLElement>; onDragEnd: React.DragEventHandler<HTMLElement> }) {
  return <article draggable={draggable} onDragStart={onDragStart} onDragEnd={onDragEnd} className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(20,20,20,0.03)] transition hover:border-violet-200 hover:shadow-sm active:cursor-grabbing">
    <button type="button" onClick={onOpen} className="block w-full p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6722a2]">
      <div className="flex flex-wrap items-center gap-1.5"><span className="max-w-full truncate rounded-full bg-violet-50 px-2 py-1 text-[10px] font-semibold text-violet-800">{task.project.name}</span><span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase ${priorityTone[task.priority]}`}>{task.priority}</span></div>
      <h3 className="mt-2 text-sm font-semibold leading-5 text-slate-900">{task.title}</h3>
      {task.description && <p className="mt-1 line-clamp-3 text-xs leading-4 text-slate-500">{task.description}</p>}
      {task.studentCase && <p className="mt-2 truncate text-[10px] font-medium text-[#6722a2]">Case · {task.studentCase.fullName}</p>}
    </button>
    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] ${isOverdue(task) ? "bg-rose-50 font-semibold text-rose-700" : "bg-[#f7f6f4] text-slate-600"}`}><CalendarDays size={12} /><span className="truncate">{formatDate(task.dueDate)}</span></span>
        {Boolean(task._count?.attachments) && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-1.5 py-1 text-[10px] font-medium text-slate-500" title={`${task._count?.attachments} attachment(s)`}>
            <Paperclip size={11} />
            <span>{task._count?.attachments}</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2"><div className="flex -space-x-1.5" aria-label={task.assignees.length ? `Assigned to ${task.assignees.map((assignee) => assignee.user.displayName).join(", ")}` : "Unassigned"}>{task.assignees.slice(0, 3).map(({ user }) => <span key={user.id} title={user.displayName} className="grid size-6 place-items-center rounded-full border-2 border-white bg-[#efe6f5] text-[8px] font-bold text-[#6722a2]">{initials(user.displayName)}</span>)}{task.assignees.length > 3 && <span className="grid size-6 place-items-center rounded-full border-2 border-white bg-slate-100 text-[8px] font-bold text-slate-600">+{task.assignees.length - 3}</span>}{!task.assignees.length && <span className="text-[10px] text-slate-400">Unassigned</span>}</div><button type="button" aria-label={`Open ${task.title}`} onClick={onOpen} className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-[#6722a2]"><ArrowUpRight size={14} /></button></div>
    </div>
  </article>;
}
