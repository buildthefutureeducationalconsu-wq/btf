import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, Check, CircleAlert, ListTodo, Plus, UserRound, X } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";

type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE" | "BLOCKED";
type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type TaskMember = { id: string; displayName: string; email: string; role: "ADMIN" | "STAFF" };
type TaskProject = { id: string; name: string; status: string; organization: { name: string } };
type TaskRecord = {
  id: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority; dueDate: string | null; createdAt: string;
  project: { id: string; name: string };
  studentCase: { id: string; fullName: string } | null;
  createdBy: { id: string; displayName: string };
  assignees: Array<{ user: { id: string; displayName: string; email: string } }>;
};

const statuses: TaskStatus[] = ["TODO", "IN_PROGRESS", "REVIEW", "DONE", "BLOCKED"];
const statusName: Record<TaskStatus, string> = { TODO: "To do", IN_PROGRESS: "In progress", REVIEW: "In review", DONE: "Done", BLOCKED: "Blocked" };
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
  const [members, setMembers] = useState<TaskMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<TaskStatus | "ALL">("ALL");
  const [mineOnly, setMineOnly] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [taskData, memberData] = await Promise.all([
        requestApi<TaskRecord[]>("/tasks"),
        requestApi<TaskMember[]>("/tasks/members"),
      ]);
      setTasks(taskData);
      setMembers(memberData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (searchParams.get("create") === "1" && user?.role === "ADMIN" && !loading) setShowCreate(true);
  }, [loading, searchParams, user?.role]);

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const matchesStatus = filter === "ALL" || task.status === filter;
    const matchesOwner = !mineOnly || Boolean(user && task.assignees.some((assignee) => assignee.user.id === user.id));
    return matchesStatus && matchesOwner;
  }), [filter, mineOnly, tasks, user]);
  const openCount = tasks.filter((task) => task.status !== "DONE").length;
  const inProgressCount = tasks.filter((task) => task.status === "IN_PROGRESS").length;
  const overdueCount = tasks.filter((task) => task.dueDate && task.status !== "DONE" && task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10)).length;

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
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Team workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Tasks</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Coordinate the team’s work, owners, priorities, and due dates in one place.</p></div>{user?.role === "ADMIN" && <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]" onClick={() => setShowCreate(true)}><Plus size={17} /> New task</button>}</header>
      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-3"><TaskMetric label="Open tasks" value={loading ? "—" : String(openCount)} icon={<ListTodo size={17} />} /><TaskMetric label="In progress" value={loading ? "—" : String(inProgressCount)} icon={<Check size={17} />} /><TaskMetric label="Past due" value={loading ? "—" : String(overdueCount)} icon={<CircleAlert size={17} />} /></div>
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h2 className="font-bold">Work queue</h2><p className="mt-0.5 text-xs text-slate-500">{user?.role === "STAFF" ? "Tasks assigned to you." : "Tasks across the BTF team."}</p></div><div className="flex flex-wrap items-center gap-2">{user?.role === "ADMIN" && <div className="flex items-center rounded-lg border border-slate-200 p-1" aria-label="Task assignment filter"><button type="button" aria-pressed={!mineOnly} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${!mineOnly ? "bg-[#f2e8fb] text-[#6722a2]" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setMineOnly(false)}>All</button><button type="button" aria-pressed={mineOnly} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${mineOnly ? "bg-[#f2e8fb] text-[#6722a2]" : "text-slate-500 hover:bg-slate-50"}`} onClick={() => setMineOnly(true)}><UserRound size={13} /> Me</button></div>}<label className="text-xs font-semibold text-slate-500">Status<select className="ml-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800" value={filter} onChange={(event) => setFilter(event.target.value as TaskStatus | "ALL")}><option value="ALL">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{statusName[status]}</option>)}</select></label></div></header>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading tasks…</p> : visibleTasks.length === 0 ? <div className="grid min-h-56 place-items-center px-5 py-8 text-center"><div><ListTodo className="mx-auto text-[#6722a2]" size={28} /><h3 className="mt-3 font-semibold">{mineOnly && tasks.length ? "No tasks assigned to you" : tasks.length ? "No tasks in this status" : user?.role === "ADMIN" ? "Your team task list is clear" : "No tasks assigned yet"}</h3><p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">{mineOnly && tasks.length ? "Turn off Me to return to the full team queue." : user?.role === "ADMIN" ? "Create a task and assign it to one or more team members." : "When an admin assigns you a task, it will appear here."}</p>{user?.role === "ADMIN" && !tasks.length && <button className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" onClick={() => setShowCreate(true)}><Plus size={15} /> Create first task</button>}</div></div> : (
          <ul className="divide-y divide-slate-100">{visibleTasks.map((task) => <li key={task.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_150px_190px_155px] lg:items-center">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900">{task.title}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${task.priority === "URGENT" ? "bg-red-50 text-red-700" : task.priority === "HIGH" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{priorityName[task.priority]}</span></div>{task.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{task.description}</p>}<p className="mt-1 text-[11px] text-slate-400">{user?.role === "ADMIN" ? <Link className="font-semibold text-[#6722a2] hover:underline" to={`/admin/projects/${task.project.id}`}>{task.project.name}</Link> : task.project.name} · Created by {task.createdBy.displayName}</p>{task.studentCase && <Link className="mt-1 inline-block text-xs font-semibold text-[#6722a2] hover:underline" to={`/admin/cases/${task.studentCase.id}`}>Case · {task.studentCase.fullName}</Link>}</div>
            <p className={`flex items-center gap-1.5 text-xs ${task.dueDate && task.status !== "DONE" && task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10) ? "font-semibold text-red-700" : "text-slate-500"}`}><CalendarDays size={14} />{formatDate(task.dueDate)}</p>
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500"><UserRound size={14} /> <span className="truncate">{task.assignees.length ? task.assignees.map((assignee) => assignee.user.displayName).join(", ") : "Unassigned"}</span></div>
            <label className="sr-only" htmlFor={`task-status-${task.id}`}>Status for {task.title}</label><select id={`task-status-${task.id}`} disabled={workingId === task.id} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50" value={task.status} onChange={(event) => void changeStatus(task, event.target.value as TaskStatus)}>{statuses.map((status) => <option key={status} value={status}>{statusName[status]}</option>)}</select>
          </li>)}</ul>
        )}
      </section>
      {showCreate && <CreateTaskDialog members={members} defaultProjectId={searchParams.get("projectId") ?? ""} onClose={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); await load(); }} />}
    </section>
  );
}

function TaskMetric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="flex items-center gap-3 rounded-2xl border border-[#efebe7] bg-white p-4"><span className="grid size-9 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]">{icon}</span><div><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-0.5 text-2xl font-bold">{value}</p></div></div>;
}

function CreateTaskDialog({ members, defaultProjectId, onClose, onCreated }: { members: TaskMember[]; defaultProjectId: string; onClose: () => void; onCreated: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [projects, setProjects] = useState<TaskProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(defaultProjectId);

  useEffect(() => {
    requestApi<TaskProject[]>("/projects")
      .then((data) => setProjects(data))
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load projects."))
      .finally(() => setProjectsLoading(false));
  }, []);
  useEffect(() => {
    if (projects.length && !projects.some((project) => project.id === selectedProjectId)) setSelectedProjectId(projects[0].id);
  }, [projects, selectedProjectId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const values = new FormData(event.currentTarget);
    try {
      await requestApi("/tasks", { method: "POST", body: JSON.stringify({ projectId: selectedProjectId, title: values.get("title"), description: values.get("description"), priority: values.get("priority"), dueDate: values.get("dueDate") || undefined, assigneeIds: selected }) });
      await onCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create task.");
    } finally {
      setSaving(false);
    }
  }

  function toggleMember(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((memberId) => memberId !== id) : [...current, id]);
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="create-task-title">
        <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold" id="create-task-title">Create a task</h2><p className="mt-1 text-sm text-slate-500">Add the work, set a priority, and assign an owner.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
        <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
          {projectsLoading ? <p className="text-sm text-slate-500 sm:col-span-2">Loading projects…</p> : projects.length === 0 ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2"><p>Create a project before adding project tasks.</p><Link className="mt-1 inline-flex font-semibold text-[#6722a2] underline" to="/admin/projects" onClick={onClose}>Open Projects</Link></div> : <label className="block text-sm font-medium sm:col-span-2">Project<select className="form-input" required value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)}>{projects.map((project) => <option key={project.id} value={project.id}>{project.name} · {project.organization.name}</option>)}</select></label>}
          <label className="block text-sm font-medium sm:col-span-2">Task title<input className="form-input" name="title" required minLength={2} maxLength={240} placeholder="e.g. Prepare teacher training materials" /></label>
          <label className="block text-sm font-medium sm:col-span-2">Description <span className="font-normal text-slate-400">(optional)</span><textarea className="form-input min-h-24 resize-y" name="description" maxLength={3000} /></label>
          <label className="block text-sm font-medium">Priority<select className="form-input" name="priority" defaultValue="NORMAL"><option value="LOW">Low</option><option value="NORMAL">Normal</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select></label>
          <label className="block text-sm font-medium">Due date<input className="form-input" name="dueDate" type="date" /></label>
          <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">Assign to <span className="font-normal text-slate-400">(optional)</span></legend><div className="mt-2 grid max-h-40 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2">{members.map((member) => <label key={member.id} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50"><input className="accent-[#6722a2]" type="checkbox" checked={selected.includes(member.id)} onChange={() => toggleMember(member.id)} /><span className="min-w-0"><span className="block truncate font-medium">{member.displayName}</span><span className="block truncate text-[11px] text-slate-500">{member.role === "ADMIN" ? "Admin" : "Staff"}</span></span></label>)}</div></fieldset>
          {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
          <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving || projectsLoading || !projects.length} type="submit">{saving ? "Creating…" : "Create task"}</button></div>
        </form>
      </section>
    </div>
  );
}
