import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarDays, Check, CircleAlert, ListTodo, Plus, UserRound } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { hasPermission } from "../auth/permissions.js";
import { CreateTaskDialog } from "./CreateTaskDialog.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.js";

type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type TaskRecord = {
  id: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority; dueDate: string | null; createdAt: string;
  project: { id: string; name: string };
  studentCase: { id: string; fullName: string } | null;
  createdBy: { id: string; displayName: string };
  assignees: Array<{ user: { id: string; displayName: string; email: string } }>;
};

const statuses: TaskStatus[] = ["TODO", "IN_PROGRESS", "REVIEW", "READY"];
const statusName: Record<TaskStatus, string> = { TODO: "To do", IN_PROGRESS: "In progress", REVIEW: "Review", READY: "Ready" };
const priorityName: Record<TaskPriority, string> = { LOW: "Low", NORMAL: "Normal", HIGH: "High", URGENT: "Urgent" };

function formatDate(value: string | null): string {
  if (!value) return "No due date";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function TasksPage() {
  const { user } = useAdminSession();
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<TaskStatus | "ALL">("ALL");
  const [mineOnly, setMineOnly] = useState(false);
  const canManageTasks = Boolean(user && hasPermission(user, "TASKS", "MANAGE"));

  const load = useCallback(async () => {
    setError("");
    try {
      setTasks(await requestApi<TaskRecord[]>("/tasks"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (searchParams.get("create") === "1" && canManageTasks && !loading) setShowCreate(true);
  }, [canManageTasks, loading, searchParams]);

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const matchesStatus = filter === "ALL" || task.status === filter;
    const matchesOwner = !mineOnly || Boolean(user && task.assignees.some((assignee) => assignee.user.id === user.id));
    return matchesStatus && matchesOwner;
  }), [filter, mineOnly, tasks, user]);
  const openCount = tasks.filter((task) => task.status !== "READY").length;
  const inProgressCount = tasks.filter((task) => task.status === "IN_PROGRESS").length;
  const overdueCount = tasks.filter((task) => task.dueDate && task.status !== "READY" && task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10)).length;

  async function changeStatus(task: TaskRecord, status: TaskStatus) {
    setWorkingId(task.id);
    setError("");
    try {
      await requestApi(`/tasks/${task.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update task.");
    } finally {
      setWorkingId("");
    }
  }

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Team workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Tasks</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Coordinate the team’s work, owners, priorities, and due dates in one place.</p></div>{canManageTasks && <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]" onClick={() => setShowCreate(true)}><Plus size={17} /> New task</button>}</header>
      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-3"><TaskMetric label="Open tasks" value={loading ? "—" : String(openCount)} icon={<ListTodo size={17} />} /><TaskMetric label="In progress" value={loading ? "—" : String(inProgressCount)} icon={<Check size={17} />} /><TaskMetric label="Past due" value={loading ? "—" : String(overdueCount)} icon={<CircleAlert size={17} />} /></div>
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h2 className="font-bold">Work queue</h2><p className="mt-0.5 text-xs text-slate-500">{user?.role === "STAFF" ? "Tasks assigned to you." : "Tasks across the BTF team."}</p></div><div className="flex flex-wrap items-center gap-2">{canManageTasks && <div className="flex items-center rounded-lg border border-slate-200 p-1" aria-label="Task assignment filter"><button type="button" aria-pressed={!mineOnly} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${!mineOnly ? "bg-[#f2e8fb] text-[#6722a2]" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setMineOnly(false)}>All</button><button type="button" aria-pressed={mineOnly} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${mineOnly ? "bg-[#f2e8fb] text-[#6722a2]" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setMineOnly(true)}><UserRound size={13} /> Me</button></div>}<div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><span>Status</span><Select value={filter} onValueChange={(value) => setFilter(value as TaskStatus | "ALL")}><SelectTrigger className="h-9 w-[145px] text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All statuses</SelectItem>{statuses.map((status) => <SelectItem key={status} value={status}>{statusName[status]}</SelectItem>)}</SelectContent></Select></div></div></header>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading tasks…</p> : visibleTasks.length === 0 ? <div className="grid min-h-56 place-items-center px-5 py-8 text-center"><div><ListTodo className="mx-auto text-[#6722a2]" size={28} /><h3 className="mt-3 font-semibold">{mineOnly && tasks.length ? "No tasks assigned to you" : tasks.length ? "No tasks in this status" : canManageTasks ? "Your team task list is clear" : "No tasks assigned yet"}</h3><p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">{mineOnly && tasks.length ? "Turn off Me to return to the full team queue." : canManageTasks ? "Create a task and assign it to one or more team members." : "When an admin assigns you a task, it will appear here."}</p>{canManageTasks && !tasks.length && <button className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" onClick={() => setShowCreate(true)}><Plus size={15} /> Create first task</button>}</div></div> : (
          <ul className="divide-y divide-slate-100">{visibleTasks.map((task) => <li key={task.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_150px_190px_155px] lg:items-center">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Link to={`/admin/tasks/${task.id}`} className="font-semibold text-slate-900 hover:text-[#6722a2] hover:underline">{task.title}</Link><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${task.priority === "URGENT" ? "bg-red-50 text-red-700" : task.priority === "HIGH" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{priorityName[task.priority]}</span></div>{task.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{task.description}</p>}<p className="mt-1 text-[11px] text-slate-400">{canManageTasks ? <Link className="font-semibold text-[#6722a2] hover:underline" to={`/admin/projects/${task.project.id}`}>{task.project.name}</Link> : task.project.name} · Created by {task.createdBy.displayName}</p>{task.studentCase && <Link className="mt-1 inline-block text-xs font-semibold text-[#6722a2] hover:underline" to={`/admin/cases/${task.studentCase.id}`}>Case · {task.studentCase.fullName}</Link>}</div>
            <p className={`flex items-center gap-1.5 text-xs ${task.dueDate && task.status !== "READY" && task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10) ? "font-semibold text-red-700" : "text-slate-500"}`}><CalendarDays size={14} />{formatDate(task.dueDate)}</p>
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500"><UserRound size={14} /> <span className="truncate">{task.assignees.length ? task.assignees.map((assignee) => assignee.user.displayName).join(", ") : "Unassigned"}</span></div>
            <label className="sr-only" id={`task-status-label-${task.id}`}>Status for {task.title}</label><Select disabled={workingId === task.id} value={task.status} onValueChange={(value) => void changeStatus(task, value as TaskStatus)}><SelectTrigger aria-labelledby={`task-status-label-${task.id}`} className="h-9 text-xs"><SelectValue /></SelectTrigger><SelectContent>{statuses.map((status) => <SelectItem key={status} value={status}>{statusName[status]}</SelectItem>)}</SelectContent></Select>
          </li>)}</ul>
        )}
      </section>
      {showCreate && <CreateTaskDialog defaultProjectId={searchParams.get("projectId") ?? ""} onClose={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); await load(); }} />}
    </section>
  );
}

function TaskMetric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="flex items-center gap-3 rounded-2xl border border-[#efebe7] bg-white p-4"><span className="grid size-9 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]">{icon}</span><div><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-0.5 text-2xl font-bold">{value}</p></div></div>;
}
