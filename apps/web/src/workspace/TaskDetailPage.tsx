import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Check, Circle, MessageSquare, Plus, Trash2 } from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.js";

type Status = "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
type Priority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type Subtask = { id: string; title: string; completed: boolean; position: number };
type Comment = { id: string; body: string; createdAt: string; author: { id: string; displayName: string } };
type Task = {
  id: string; title: string; description: string | null; status: Status; priority: Priority; dueDate: string | null; createdAt: string; updatedAt: string;
  project: { id: string; name: string }; studentCase: { id: string; fullName: string } | null; createdBy: { id: string; displayName: string };
  assignees: Array<{ user: { id: string; displayName: string } }>; subtasks: Subtask[]; comments: Comment[];
};
const stages: Array<[Status, string]> = [["TODO", "To do"], ["IN_PROGRESS", "In Progress"], ["REVIEW", "Review"], ["READY", "Ready"]];
const priorities: Array<[Priority, string]> = [["LOW", "Low"], ["NORMAL", "Normal"], ["HIGH", "High"], ["URGENT", "Urgent"]];

const assigneeTones = [
  "bg-violet-700 text-white",
  "bg-amber-600 text-white",
  "bg-emerald-600 text-white",
  "bg-sky-600 text-white",
  "bg-rose-600 text-white",
  "bg-indigo-600 text-white",
];

function getInitials(name: string): string {
  if (!name) return "?";
  if (name.includes("@")) {
    const userPart = name.split("@")[0];
    if (userPart.toLowerCase().includes("buildthefuture")) return "BT";
    const parts = userPart.split(/[._-]/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return userPart.slice(0, 2).toUpperCase();
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatShortName(name: string): string {
  if (!name) return "";
  if (name.includes("@")) {
    const userPart = name.split("@")[0];
    if (userPart.toLowerCase().includes("buildthefuture")) return "BTF Admin";
    const cleaned = userPart.replace(/[._-]/g, " ");
    const firstWord = cleaned.split(/\s+/)[0];
    return firstWord ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1) : userPart;
  }
  return name.split(/\s+/)[0];
}

export function TaskDetailPage() {
  const { taskId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAdminSession();
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  const [description, setDescription] = useState("");
  const [newSubtask, setNewSubtask] = useState("");
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    setError("");
    try { const result = await requestApi<Task>(`/tasks/${taskId}`); setTask(result); setDescription(result.description ?? ""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load this task."); }
    finally { setLoading(false); }
  }, [taskId]);
  useEffect(() => { void load(); }, [load]);

  async function save(fields: Partial<Pick<Task, "title" | "description" | "status" | "priority" | "dueDate">>) {
    if (!task) return;
    setSaving(true); setError("");
    try { const updated = await requestApi<Task>(`/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(fields) }); setTask((current) => current ? { ...current, ...updated } : updated); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save task changes."); }
    finally { setSaving(false); }
  }

  async function addSubtask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const title = newSubtask.trim(); if (!task || !title) return;
    setSaving(true);
    try { const item = await requestApi<Subtask>(`/tasks/${task.id}/subtasks`, { method: "POST", body: JSON.stringify({ title }) }); setTask((current) => current ? { ...current, subtasks: [...current.subtasks, item] } : current); setNewSubtask(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not add checklist item."); }
    finally { setSaving(false); }
  }
  async function toggleSubtask(item: Subtask) {
    if (!task) return;
    const updated = await requestApi<Subtask>(`/tasks/${task.id}/subtasks/${item.id}`, { method: "PATCH", body: JSON.stringify({ completed: !item.completed }) }).catch((reason) => { setError(reason instanceof Error ? reason.message : "Could not update checklist item."); return null; });
    if (updated) setTask((current) => current ? { ...current, subtasks: current.subtasks.map((entry) => entry.id === item.id ? updated : entry) } : current);
  }
  async function removeSubtask(item: Subtask) {
    if (!task) return;
    try { await requestApi(`/tasks/${task.id}/subtasks/${item.id}`, { method: "DELETE" }); setTask((current) => current ? { ...current, subtasks: current.subtasks.filter((entry) => entry.id !== item.id) } : current); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not remove checklist item."); }
  }
  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!task || !comment.trim()) return;
    try { const result = await requestApi<Comment>(`/tasks/${task.id}/comments`, { method: "POST", body: JSON.stringify({ body: comment.trim() }) }); setTask((current) => current ? { ...current, comments: [...current.comments, result] } : current); setComment(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not add comment."); }
  }

  if (loading) return <div className="grid min-h-64 place-items-center text-sm text-slate-500">Loading task…</div>;
  if (!task) return <section className="mx-auto max-w-3xl py-12"><button onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm text-[#6722a2]"><ArrowLeft size={16} /> Back</button><p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error || "Task not found."}</p></section>;
  const completed = task.subtasks.filter((item) => item.completed).length;

  return <main className="-mx-4 min-h-[calc(100dvh-68px)] bg-[#f7f3eb] sm:-mx-6 lg:-mx-8">
    <header className="border-b border-[#e7dfd3] bg-[#f7f3eb] px-4 py-5 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-[1500px]"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><nav className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-400"><Link to="/admin/activity" className="hover:text-[#6722a2]">Activity</Link><span>›</span><Link to={`/admin/projects/${task.project.id}`} className="hover:text-[#6722a2]">{task.project.name}</Link></nav><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Task #{task.id.slice(0, 8).toUpperCase()}</p><div className="mt-1 flex items-center"><input aria-label="Task title" disabled={saving} value={task.title} onChange={(event) => setTask({ ...task, title: event.target.value })} onBlur={() => void save({ title: task.title })} className="min-w-0 w-full bg-transparent text-2xl font-bold tracking-tight text-slate-900 outline-none focus:border-b focus:border-violet-400 sm:text-3xl" /></div>{task.studentCase && <Link className="mt-2 inline-block text-xs font-semibold text-[#6722a2] hover:underline" to={`/admin/cases/${task.studentCase.id}`}>Client case · {task.studentCase.fullName}</Link>}</div><button onClick={() => navigate(-1)} aria-label="Back to activity" className="grid size-10 shrink-0 place-items-center rounded-full border border-[#e7dfd3] bg-white text-slate-500 hover:text-[#6722a2]"><ArrowLeft size={17} /></button></div>
        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4"><Metric label="Status"><Select value={task.status} onValueChange={(value) => void save({ status: value as Status })}><SelectTrigger className="h-8 border-0 bg-transparent px-0 py-0 text-sm font-semibold shadow-none"><SelectValue /></SelectTrigger><SelectContent>{stages.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></Metric><Metric label="Deadline"><input type="date" aria-label="Deadline" value={task.dueDate?.slice(0, 10) ?? ""} onChange={(event) => void save({ dueDate: event.target.value || null })} className="w-full bg-transparent text-sm font-semibold outline-none" /></Metric><Metric label="Priority"><Select value={task.priority} onValueChange={(value) => void save({ priority: value as Priority })}><SelectTrigger className="h-8 border-0 bg-transparent px-0 py-0 text-sm font-semibold shadow-none"><SelectValue /></SelectTrigger><SelectContent>{priorities.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></Metric><Metric label="Assigned to">
            {task.assignees.length ? (
              <div className="flex h-8 min-w-0 items-center gap-2">
                <div className="flex shrink-0 -space-x-1.5 items-center">
                  {task.assignees.slice(0, 3).map(({ user: member }, idx) => (
                    <span
                      key={member.id}
                      title={member.displayName}
                      className={`grid size-6 place-items-center rounded-full ring-2 ring-white text-[10px] font-bold ${assigneeTones[idx % assigneeTones.length]}`}
                    >
                      {getInitials(member.displayName)}
                    </span>
                  ))}
                  {task.assignees.length > 3 && (
                    <span className="grid size-6 place-items-center rounded-full bg-slate-200 ring-2 ring-white text-[9px] font-bold text-slate-600">
                      +{task.assignees.length - 3}
                    </span>
                  )}
                </div>
                <span
                  className="block min-w-0 flex-1 truncate text-sm font-medium text-slate-700"
                  title={task.assignees.map(({ user: member }) => member.displayName).join(", ")}
                >
                  {task.assignees.map(({ user: member }) => formatShortName(member.displayName)).join(", ")}
                </span>
              </div>
            ) : (
              <div className="flex h-8 items-center">
                <span className="text-sm font-medium text-slate-400">Unassigned</span>
              </div>
            )}
          </Metric></div>
      </div>
    </header>
    <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-5 sm:px-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(330px,.85fr)] lg:px-10 lg:py-7">
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6"><div className="flex items-center justify-between"><h2 className="font-bold text-slate-900">Description</h2><button type="button" onClick={() => { setDescription(task.description ?? ""); setEditingDescription((value) => !value); }} className="text-xs font-semibold text-[#6722a2]">{editingDescription ? "Cancel edit" : "Edit"}</button></div>{editingDescription ? <div className="mt-3"><textarea autoFocus value={description} onChange={(event) => setDescription(event.target.value)} maxLength={3000} rows={5} className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-violet-400" /><div className="mt-2 flex justify-end"><button type="button" disabled={saving} onClick={async () => { await save({ description }); setEditingDescription(false); }} className="rounded-lg bg-[#6722a2] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save description"}</button></div></div> : <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">{task.description || "No description yet. Use Edit to add context for the team."}</p>}</section>
        <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-slate-900">Checklist</h2><p className="mt-1 text-xs text-slate-500">{completed} of {task.subtasks.length} completed</p></div>{task.subtasks.length > 0 && <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${completed / task.subtasks.length * 100}%` }} /></div>}</div><ul className="mt-4 divide-y divide-slate-100">{task.subtasks.map((item) => <li key={item.id} className="flex items-center gap-3 py-3"><button type="button" aria-label={`${item.completed ? "Uncheck" : "Complete"} ${item.title}`} onClick={() => void toggleSubtask(item)} className={`grid size-5 shrink-0 place-items-center rounded-md border ${item.completed ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 text-transparent hover:border-violet-400"}`}>{item.completed && <Check size={13} />}</button><span className={`min-w-0 flex-1 text-sm ${item.completed ? "text-slate-400 line-through" : "text-slate-700"}`}>{item.title}</span><button type="button" aria-label={`Delete ${item.title}`} onClick={() => void removeSubtask(item)} className="rounded p-1 text-slate-300 hover:text-rose-600"><Trash2 size={14} /></button></li>)}</ul><form onSubmit={(event) => void addSubtask(event)} className="mt-3 flex gap-2"><label className="sr-only" htmlFor="new-subtask">Add checklist item</label><input id="new-subtask" value={newSubtask} onChange={(event) => setNewSubtask(event.target.value)} maxLength={240} placeholder="Add a checklist item…" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400" /><button disabled={saving || !newSubtask.trim()} className="inline-flex items-center gap-1 rounded-xl bg-[#6722a2] px-3 text-xs font-bold text-white disabled:opacity-50"><Plus size={14} /> Add</button></form></section>
        <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6"><h2 className="font-bold text-slate-900">Task details</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2"><Info label="Created by" value={task.createdBy.displayName} /><Info label="Project" value={task.project.name} /><Info label="Created" value={new Date(task.createdAt).toLocaleDateString()} /><Info label="Last updated" value={new Date(task.updatedAt).toLocaleString()} /></dl></section>
      </div>
      <section className="flex min-h-[440px] flex-col overflow-hidden rounded-2xl border border-[#e7dfd3] bg-[#fcfaf6]"><header className="flex items-center gap-2 border-b border-[#e7dfd3] px-4 py-4"><MessageSquare size={16} className="text-[#6722a2]" /><h2 className="font-bold">Comments & updates</h2><span className="ml-auto text-xs text-slate-400">{task.comments.length}</span></header><div className="min-h-48 flex-1 space-y-3 overflow-y-auto p-4">{task.comments.length ? task.comments.map((entry) => <article key={entry.id} className="rounded-xl border border-[#e7dfd3] bg-white p-4"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{entry.author.displayName}</span><time className="text-[10px] text-slate-400">{new Date(entry.createdAt).toLocaleString()}</time></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{entry.body}</p></article>) : <div className="grid h-full min-h-48 place-items-center text-center"><div><Circle size={22} className="mx-auto text-slate-300" /><p className="mt-2 text-sm font-medium text-slate-600">No comments yet</p><p className="mt-1 text-xs text-slate-400">Share a note with the team working on this task.</p></div></div>}</div><form onSubmit={(event) => void postComment(event)} className="flex items-end gap-2 border-t border-[#e7dfd3] bg-white p-3"><label className="sr-only" htmlFor="task-comment">Write a comment</label><textarea id="task-comment" value={comment} onChange={(event) => setComment(event.target.value)} rows={2} maxLength={4000} placeholder="Write a comment…" className="min-h-10 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-violet-400" /><button disabled={!comment.trim()} className="rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50">Send</button></form></section>
    </div>
    <footer className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 pb-6 text-[11px] text-slate-400 sm:px-7 lg:px-10"><span>Created {new Date(task.createdAt).toLocaleDateString()} by {task.createdBy.displayName}{user?.role === "ADMIN" ? " · Admin view" : ""}</span><Link to={`/admin/projects/${task.project.id}`} className="font-semibold text-[#6722a2]">Open project</Link></footer>
  </main>;
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) { return <div className="min-w-0 overflow-hidden rounded-xl border border-[#e7dfd3] bg-white px-3 py-2.5"><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>{children}</div>; }
function Info({ label, value }: { label: string; value: string }) { return <div><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt><dd className="mt-1 truncate text-sm font-medium text-slate-700">{value}</dd></div>; }
