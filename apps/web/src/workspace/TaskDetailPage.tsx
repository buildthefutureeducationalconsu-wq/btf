import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRightLeft,
  CalendarDays,
  Check,
  CheckSquare,
  Circle,
  Clock,
  Download,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  Play,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { getApiUrl, requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.js";

type Status = "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
type Priority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
type Subtask = { id: string; title: string; completed: boolean; position: number };
type Comment = { id: string; body: string; createdAt: string; author: { id: string; displayName: string } };
type Attachment = {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
  createdBy: { id: string; displayName: string };
};
type Activity = {
  id: string;
  action: string;
  details: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; displayName: string };
};
type TimeEntry = {
  id: string;
  durationMinutes: number;
  description: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  user: { id: string; displayName: string };
};
type Task = {
  id: string;
  title: string;
  description: string | null;
  status: Status;
  priority: Priority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  project: { id: string; name: string };
  studentCase: { id: string; fullName: string } | null;
  createdBy: { id: string; displayName: string };
  assignees: Array<{ user: { id: string; displayName: string } }>;
  subtasks: Subtask[];
  comments: Comment[];
  attachments: Attachment[];
  activities: Activity[];
  timeEntries: TimeEntry[];
};

const stages: Array<[Status, string]> = [
  ["TODO", "To do"],
  ["IN_PROGRESS", "In Progress"],
  ["REVIEW", "Review"],
  ["READY", "Ready"],
];

const priorities: Array<[Priority, string]> = [
  ["LOW", "Low"],
  ["NORMAL", "Normal"],
  ["HIGH", "High"],
  ["URGENT", "Urgent"],
];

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatMinutes(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return "0m";
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

function formatTimerSeconds(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

function formatTimestamp(isoString: string): string {
  const d = new Date(isoString);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const timeStr = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (isToday) return `Today at ${timeStr}`;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday at ${timeStr}`;
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} at ${timeStr}`;
}

function getFileIcon(mime: string, name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.includes("pdf") || ext === "pdf") {
    return <FileText className="size-5 text-rose-500" />;
  }
  if (mime.includes("sheet") || mime.includes("excel") || mime.includes("csv") || ["xlsx", "xls", "csv"].includes(ext)) {
    return <FileSpreadsheet className="size-5 text-emerald-600" />;
  }
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) {
    return <FileImage className="size-5 text-sky-500" />;
  }
  if (mime.includes("zip") || mime.includes("tar") || mime.includes("compressed") || ["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return <FileArchive className="size-5 text-amber-500" />;
  }
  if (mime.includes("word") || ["doc", "docx"].includes(ext)) {
    return <FileText className="size-5 text-blue-600" />;
  }
  return <Paperclip className="size-5 text-slate-400" />;
}

function getActivityIcon(action: string) {
  if (action === "STATUS_CHANGED") return <ArrowRightLeft size={12} className="text-[#6722a2]" />;
  if (action === "PRIORITY_CHANGED") return <AlertCircle size={12} className="text-amber-600" />;
  if (action === "DEADLINE_CHANGED") return <CalendarDays size={12} className="text-sky-600" />;
  if (action.startsWith("ATTACHMENT")) return <Paperclip size={12} className="text-emerald-600" />;
  if (action.startsWith("SUBTASK")) return <CheckSquare size={12} className="text-blue-600" />;
  if (action.startsWith("TIME")) return <Clock size={12} className="text-teal-600" />;
  if (action === "TASK_CREATED") return <Plus size={12} className="text-[#6722a2]" />;
  return <History size={12} className="text-slate-400" />;
}

export function TaskDetailPage() {
  const { taskId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAdminSession();
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState("");
  const [editingDescription, setEditingDescription] = useState(false);
  const [description, setDescription] = useState("");
  const [newSubtask, setNewSubtask] = useState("");
  const [comment, setComment] = useState("");
  const [activeTab, setActiveTab] = useState<"COMMENTS" | "UPDATES">("COMMENTS");
  const [feedSearch, setFeedSearch] = useState("");

  // Live Timer & Time Tracking Dialog
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerStartMs, setTimerStartMs] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showTimeDialog, setShowTimeDialog] = useState(false);
  const [prefilledMinutes, setPrefilledMinutes] = useState<number | null>(null);

  // Email Reminder State
  const [sendingReminder, setSendingReminder] = useState(false);
  const [reminderMessage, setReminderMessage] = useState<string | null>(null);

  const timerKey = `btf_active_timer_${taskId}`;

  // Check running timer on mount or task change
  useEffect(() => {
    const saved = localStorage.getItem(timerKey);
    if (saved) {
      const startMs = Number(saved);
      if (!Number.isNaN(startMs) && startMs > 0) {
        setTimerStartMs(startMs);
        setTimerRunning(true);
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
      }
    } else {
      setTimerRunning(false);
      setTimerStartMs(null);
      setElapsedSeconds(0);
    }
  }, [timerKey]);

  // Interval timer tick
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (timerRunning && timerStartMs) {
      interval = setInterval(() => {
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - timerStartMs) / 1000)));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerRunning, timerStartMs]);

  const toggleTimer = () => {
    if (timerRunning) {
      // Stop timer and open log dialog
      const finalSec = elapsedSeconds;
      const mins = Math.max(1, Math.round(finalSec / 60));
      localStorage.removeItem(timerKey);
      setTimerRunning(false);
      setTimerStartMs(null);
      setElapsedSeconds(0);
      setPrefilledMinutes(mins);
      setShowTimeDialog(true);
    } else {
      // Start timer
      const now = Date.now();
      localStorage.setItem(timerKey, String(now));
      setTimerStartMs(now);
      setTimerRunning(true);
      setElapsedSeconds(0);
    }
  };

  const load = useCallback(async () => {
    setError("");
    try {
      const result = await requestApi<Task>(`/tasks/${taskId}`);
      setTask({
        ...result,
        attachments: result.attachments ?? [],
        activities: result.activities ?? [],
        timeEntries: result.timeEntries ?? [],
      });
      setDescription(result.description ?? "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this task.");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(fields: Partial<Pick<Task, "title" | "description" | "status" | "priority" | "dueDate">>) {
    if (!task) return;
    setSaving(true);
    setError("");
    try {
      const updated = await requestApi<Task>(`/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify(fields),
      });
      setTask((current) => (current ? { ...current, ...updated } : updated));
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save task changes.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendReminder() {
    if (!task) return;
    setSendingReminder(true);
    setReminderMessage(null);
    try {
      const res = await requestApi<{ success: boolean; count: number }>(`/tasks/${task.id}/send-reminder`, {
        method: "POST",
      });
      setReminderMessage(`Deadline reminder email sent to ${res.count} assignee(s)!`);
      setTimeout(() => setReminderMessage(null), 5000);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send reminder.");
    } finally {
      setSendingReminder(false);
    }
  }

  async function addSubtask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newSubtask.trim();
    if (!task || !title) return;
    setSaving(true);
    try {
      const item = await requestApi<Subtask>(`/tasks/${task.id}/subtasks`, {
        method: "POST",
        body: JSON.stringify({ title }),
      });
      setTask((current) => (current ? { ...current, subtasks: [...current.subtasks, item] } : current));
      setNewSubtask("");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add checklist item.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleSubtask(item: Subtask) {
    if (!task) return;
    const updated = await requestApi<Subtask>(`/tasks/${task.id}/subtasks/${item.id}`, {
      method: "PATCH",
      body: JSON.stringify({ completed: !item.completed }),
    }).catch((reason) => {
      setError(reason instanceof Error ? reason.message : "Could not update checklist item.");
      return null;
    });
    if (updated) {
      setTask((current) =>
        current ? { ...current, subtasks: current.subtasks.map((entry) => (entry.id === item.id ? updated : entry)) } : current,
      );
      await load();
    }
  }

  async function removeSubtask(item: Subtask) {
    if (!task) return;
    try {
      await requestApi(`/tasks/${task.id}/subtasks/${item.id}`, { method: "DELETE" });
      setTask((current) =>
        current ? { ...current, subtasks: current.subtasks.filter((entry) => entry.id !== item.id) } : current,
      );
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove checklist item.");
    }
  }

  async function uploadAttachment(file: File) {
    if (!task) return;
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const newAttachment = await requestApi<Attachment>(`/tasks/${task.id}/attachments`, {
        method: "POST",
        body: formData,
      });
      setTask((current) =>
        current ? { ...current, attachments: [newAttachment, ...(current.attachments ?? [])] } : current,
      );
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not upload file.");
    } finally {
      setUploading(false);
    }
  }

  async function downloadAttachment(attachment: Attachment) {
    if (!task) return;
    setDownloadingId(attachment.id);
    setAttachmentError("");
    try {
      const res = await fetch(getApiUrl(`/tasks/${task.id}/attachments/${attachment.id}/download`), {
        credentials: "include",
      });
      if (!res.ok) {
        let msg = "Failed to download file.";
        try {
          const body = await res.json();
          if (body?.message) {
            msg = Array.isArray(body.message) ? body.message[0] : body.message;
          }
        } catch {
          // Non-JSON response
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = attachment.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (reason) {
      const msg = reason instanceof Error ? reason.message : "Could not download file.";
      setAttachmentError(msg);
      setError(msg);
    } finally {
      setDownloadingId(null);
    }
  }

  async function deleteAttachment(attachment: Attachment) {
    if (!task) return;
    if (!window.confirm(`Delete "${attachment.fileName}"?`)) return;
    try {
      await requestApi(`/tasks/${task.id}/attachments/${attachment.id}`, { method: "DELETE" });
      setTask((current) =>
        current ? { ...current, attachments: current.attachments.filter((item) => item.id !== attachment.id) } : current,
      );
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete attachment.");
    }
  }

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || !comment.trim()) return;
    try {
      const result = await requestApi<Comment>(`/tasks/${task.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: comment.trim() }),
      });
      setTask((current) => (current ? { ...current, comments: [...current.comments, result] } : current));
      setComment("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add comment.");
    }
  }

  async function logTime(durationMinutes: number, description?: string) {
    if (!task) return;
    setSaving(true);
    try {
      await requestApi(`/tasks/${task.id}/time-entries`, {
        method: "POST",
        body: JSON.stringify({ durationMinutes, description: description || undefined }),
      });
      setShowTimeDialog(false);
      setPrefilledMinutes(null);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not log time.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTimeEntry(entryId: string) {
    if (!task) return;
    if (!window.confirm("Delete this time entry?")) return;
    try {
      await requestApi(`/tasks/${task.id}/time-entries/${entryId}`, { method: "DELETE" });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete time entry.");
    }
  }

  if (loading) return <div className="grid min-h-64 place-items-center text-sm text-slate-500">Loading task…</div>;
  if (!task) {
    return (
      <section className="mx-auto max-w-3xl py-12">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm text-[#6722a2]">
          <ArrowLeft size={16} /> Back
        </button>
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error || "Task not found."}
        </p>
      </section>
    );
  }

  const completed = task.subtasks.filter((item) => item.completed).length;
  const totalTrackedMinutes = (task.timeEntries || []).reduce((sum, e) => sum + e.durationMinutes, 0);

  const filteredComments = (task.comments || []).filter((entry) => {
    if (!feedSearch.trim()) return true;
    const q = feedSearch.toLowerCase();
    return entry.body.toLowerCase().includes(q) || entry.author.displayName.toLowerCase().includes(q);
  });

  const filteredActivities = (task.activities || []).filter((act) => {
    if (!feedSearch.trim()) return true;
    const q = feedSearch.toLowerCase();
    return act.details.toLowerCase().includes(q) || act.actor.displayName.toLowerCase().includes(q);
  });

  return (
    <main className="-mx-4 min-h-[calc(100dvh-68px)] bg-[#f7f3eb] sm:-mx-6 lg:-mx-8">
      {/* Top Header */}
      <header className="border-b border-[#e7dfd3] bg-[#f7f3eb] px-4 py-5 sm:px-7 lg:px-10">
        <div className="mx-auto max-w-[1500px]">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <nav className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <Link to="/admin/activity" className="hover:text-[#6722a2]">
                  Activity
                </Link>
                <span>›</span>
                <Link to={`/admin/projects/${task.project.id}`} className="hover:text-[#6722a2]">
                  {task.project.name}
                </Link>
              </nav>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Task #{task.id.slice(0, 8).toUpperCase()}
              </p>
              <div className="mt-1 flex items-center">
                <input
                  aria-label="Task title"
                  disabled={saving}
                  value={task.title}
                  onChange={(event) => setTask({ ...task, title: event.target.value })}
                  onBlur={() => void save({ title: task.title })}
                  className="min-w-0 w-full bg-transparent text-2xl font-bold tracking-tight text-slate-900 outline-none focus:border-b focus:border-violet-400 sm:text-3xl"
                />
              </div>
              {task.studentCase && (
                <Link
                  className="mt-2 inline-block text-xs font-semibold text-[#6722a2] hover:underline"
                  to={`/admin/cases/${task.studentCase.id}`}
                >
                  Client case · {task.studentCase.fullName}
                </Link>
              )}
            </div>
            <div className="flex items-center gap-2">
              {task.assignees.length > 0 && (
                <button
                  type="button"
                  onClick={handleSendReminder}
                  disabled={sendingReminder || !task.dueDate}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#e7dfd3] bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50 transition"
                  title={task.dueDate ? "Dispatch deadline reminder email to assignees" : "Set a due date first"}
                >
                  <Mail size={14} />
                  {sendingReminder ? "Dispatching…" : "Email Reminder"}
                </button>
              )}
              <button
                onClick={() => navigate(-1)}
                aria-label="Back to activity"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-[#e7dfd3] bg-white text-slate-500 hover:text-[#6722a2]"
              >
                <ArrowLeft size={17} />
              </button>
            </div>
          </div>
          {reminderMessage && (
            <div role="status" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 shadow-xs">
              <div className="flex items-center gap-2">
                <Send size={13} className="text-emerald-600" />
                <span>{reminderMessage}</span>
              </div>
              <button type="button" onClick={() => setReminderMessage(null)} className="rounded p-1 text-emerald-600 hover:bg-emerald-100">
                <X size={13} />
              </button>
            </div>
          )}
          {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

          {/* Stat Cards Row: 5 Cards Matching Reference Mockup */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {/* 1. Status */}
            <Metric label="Status">
              <Select value={task.status} onValueChange={(value) => void save({ status: value as Status })}>
                <SelectTrigger className="h-8 border-0 bg-transparent px-0 py-0 text-sm font-semibold shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {stages.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Metric>

            {/* 2. Deadline */}
            <Metric label="Deadline">
              <input
                type="date"
                aria-label="Deadline"
                value={task.dueDate?.slice(0, 10) ?? ""}
                onChange={(event) => void save({ dueDate: event.target.value || null })}
                className="w-full bg-transparent text-sm font-semibold outline-none"
              />
            </Metric>

            {/* 3. Tracked Time (Directly from Mockup) */}
            <Metric label="Tracked time">
              <div className="flex h-8 items-center justify-between gap-1">
                {timerRunning ? (
                  <span className="font-mono text-sm font-bold text-[#6722a2] animate-pulse" title="Timer is actively recording">
                    {formatTimerSeconds(elapsedSeconds)}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPrefilledMinutes(null);
                      setShowTimeDialog(true);
                    }}
                    className="truncate text-left text-sm font-semibold text-slate-800 hover:text-[#6722a2] hover:underline"
                    title="View logged time entries"
                  >
                    {formatMinutes(totalTrackedMinutes)}
                  </button>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleTimer}
                    title={timerRunning ? "Stop timer & save log" : "Start live timer"}
                    className={`grid size-7 place-items-center rounded-lg border transition ${
                      timerRunning
                        ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-300 hover:bg-violet-50 hover:text-[#6722a2]"
                    }`}
                  >
                    {timerRunning ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrefilledMinutes(null);
                      setShowTimeDialog(true);
                    }}
                    title="Log time manually or view logs"
                    className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400 transition hover:border-violet-300 hover:text-[#6722a2]"
                  >
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            </Metric>

            {/* 4. Priority */}
            <Metric label="Priority">
              <Select value={task.priority} onValueChange={(value) => void save({ priority: value as Priority })}>
                <SelectTrigger className="h-8 border-0 bg-transparent px-0 py-0 text-sm font-semibold shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Metric>

            {/* 5. Assigned to */}
            <Metric label="Assigned to">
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
            </Metric>
          </div>
        </div>
      </header>

      {/* Main Grid: Left Details + Right Feed */}
      <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-5 sm:px-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(330px,.85fr)] lg:px-10 lg:py-7">
        <div className="space-y-5">
          {/* Description Section */}
          <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Description</h2>
              <button
                type="button"
                onClick={() => {
                  setDescription(task.description ?? "");
                  setEditingDescription((value) => !value);
                }}
                className="text-xs font-semibold text-[#6722a2]"
              >
                {editingDescription ? "Cancel edit" : "Edit"}
              </button>
            </div>
            {editingDescription ? (
              <div className="mt-3">
                <textarea
                  autoFocus
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={3000}
                  rows={5}
                  className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-violet-400"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      await save({ description });
                      setEditingDescription(false);
                    }}
                    className="rounded-lg bg-[#6722a2] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Save description"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                {task.description || "No description yet. Use Edit to add context for the team."}
              </p>
            )}
          </section>

          {/* Attachments Section */}
          <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900">Attachments</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {task.attachments?.length || 0} {task.attachments?.length === 1 ? "file" : "files"} attached
                </p>
              </div>
              <label
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6722a2] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#581c87] ${
                  uploading ? "pointer-events-none opacity-60" : ""
                }`}
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                <span>{uploading ? "Uploading…" : "Add attachment"}</span>
                <input
                  type="file"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      void uploadAttachment(file);
                      event.target.value = "";
                    }
                  }}
                />
              </label>
            </div>

            {attachmentError && (
              <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <div className="flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0 text-rose-600" />
                  <span>{attachmentError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachmentError("")}
                  className="rounded p-0.5 text-rose-500 hover:bg-rose-100 hover:text-rose-800"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {task.attachments && task.attachments.length > 0 ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {task.attachments.map((item) => (
                  <li key={item.id} className="group flex items-center justify-between gap-3 py-3 first:pt-2 last:pb-1">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-100 bg-slate-50">
                        {getFileIcon(item.mimeType, item.fileName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800" title={item.fileName}>
                          {item.fileName}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatFileSize(item.fileSize)} · {new Date(item.createdAt).toLocaleDateString()} by {item.createdBy.displayName}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void downloadAttachment(item)}
                        disabled={downloadingId === item.id}
                        title={downloadingId === item.id ? "Downloading..." : "Download file"}
                        className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#6722a2] disabled:opacity-50"
                      >
                        {downloadingId === item.id ? (
                          <Loader2 size={15} className="animate-spin text-[#6722a2]" />
                        ) : (
                          <Download size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAttachment(item)}
                        title="Delete attachment"
                        className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#fcfaf6] p-6 text-center">
                <Paperclip className="mx-auto size-7 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">No attachments yet</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Upload briefs, spreadsheets, PDFs, or scanned case documents.
                </p>
              </div>
            )}
          </section>

          {/* Checklist Section */}
          <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900">Checklist</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {completed} of {task.subtasks.length} completed
                </p>
              </div>
              {task.subtasks.length > 0 && (
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${(completed / task.subtasks.length) * 100}%` }}
                  />
                </div>
              )}
            </div>
            <ul className="mt-4 divide-y divide-slate-100">
              {task.subtasks.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <button
                    type="button"
                    aria-label={`${item.completed ? "Uncheck" : "Complete"} ${item.title}`}
                    onClick={() => void toggleSubtask(item)}
                    className={`grid size-5 shrink-0 place-items-center rounded-md border ${
                      item.completed
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-slate-300 text-transparent hover:border-violet-400"
                    }`}
                  >
                    {item.completed && <Check size={13} />}
                  </button>
                  <span className={`min-w-0 flex-1 text-sm ${item.completed ? "text-slate-400 line-through" : "text-slate-700"}`}>
                    {item.title}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => void removeSubtask(item)}
                    className="rounded p-1 text-slate-300 hover:text-rose-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <form onSubmit={(event) => void addSubtask(event)} className="mt-3 flex gap-2">
              <label className="sr-only" htmlFor="new-subtask">
                Add checklist item
              </label>
              <input
                id="new-subtask"
                value={newSubtask}
                onChange={(event) => setNewSubtask(event.target.value)}
                maxLength={240}
                placeholder="Add a checklist item…"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400"
              />
              <button
                disabled={saving || !newSubtask.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-[#6722a2] px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                <Plus size={14} /> Add
              </button>
            </form>
          </section>

          {/* Task Details Section */}
          <section className="rounded-2xl border border-[#e7dfd3] bg-white p-5 sm:p-6">
            <h2 className="font-bold text-slate-900">Task details</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Info label="Created by" value={task.createdBy.displayName} />
              <Info label="Project" value={task.project.name} />
              <Info label="Created" value={new Date(task.createdAt).toLocaleDateString()} />
              <Info label="Last updated" value={new Date(task.updatedAt).toLocaleString()} />
            </dl>
          </section>
        </div>

        {/* Right column: Comments vs Updates (Audit Trail) */}
        <section className="flex min-h-[520px] flex-col overflow-hidden rounded-2xl border border-[#e7dfd3] bg-[#fcfaf6]">
          {/* Two-tab Switcher Header */}
          <header className="border-b border-[#e7dfd3] bg-white px-4 pt-3.5">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveTab("COMMENTS")}
                className={`relative pb-3 text-xs font-bold uppercase tracking-wider transition ${
                  activeTab === "COMMENTS"
                    ? "text-[#6722a2]"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquare size={14} />
                  <span>Comments</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeTab === "COMMENTS" ? "bg-violet-100 text-[#6722a2]" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {task.comments.length}
                  </span>
                </span>
                {activeTab === "COMMENTS" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#6722a2]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("UPDATES")}
                className={`relative pb-3 text-xs font-bold uppercase tracking-wider transition ${
                  activeTab === "UPDATES"
                    ? "text-[#6722a2]"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <History size={14} />
                  <span>Updates</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      activeTab === "UPDATES" ? "bg-violet-100 text-[#6722a2]" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {task.activities?.length || 0}
                  </span>
                </span>
                {activeTab === "UPDATES" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#6722a2]" />
                )}
              </button>
            </div>

            {/* Search input for Comments or Updates */}
            <div className="pb-3 pt-2">
              <label className="flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-[#fcfaf6] px-2.5 text-slate-400 transition focus-within:border-violet-300 focus-within:bg-white">
                <Search size={13} />
                <input
                  type="text"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                  placeholder={activeTab === "COMMENTS" ? "Search team comments…" : "Search audit trail history…"}
                  className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
                />
                {feedSearch && (
                  <button
                    type="button"
                    onClick={() => setFeedSearch("")}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </label>
            </div>
          </header>

          {/* Tab 1: COMMENTS */}
          {activeTab === "COMMENTS" ? (
            <>
              <div className="min-h-48 flex-1 space-y-3 overflow-y-auto p-4">
                {filteredComments.length ? (
                  filteredComments.map((entry) => (
                    <article key={entry.id} className="rounded-xl border border-[#e7dfd3] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="grid size-6 place-items-center rounded-full bg-violet-100 text-[10px] font-bold text-[#6722a2]">
                            {getInitials(entry.author.displayName)}
                          </span>
                          <span className="text-xs font-semibold text-slate-900">{entry.author.displayName}</span>
                        </div>
                        <time className="text-[10px] text-slate-400">{formatTimestamp(entry.createdAt)}</time>
                      </div>
                      <p className="mt-2 pl-8 whitespace-pre-wrap text-sm leading-6 text-slate-600">{entry.body}</p>
                    </article>
                  ))
                ) : (
                  <div className="grid h-full min-h-48 place-items-center text-center">
                    <div>
                      <Circle size={22} className="mx-auto text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-600">
                        {feedSearch ? "No comments match your search" : "No comments yet"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {feedSearch ? "Try searching with different terms." : "Share a note or update with the team working on this task."}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Comment Post Form */}
              <form
                onSubmit={(event) => void postComment(event)}
                className="flex items-end gap-2 border-t border-[#e7dfd3] bg-white p-3"
              >
                <label className="sr-only" htmlFor="task-comment">
                  Write a comment
                </label>
                <textarea
                  id="task-comment"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  rows={2}
                  maxLength={4000}
                  placeholder="Write a comment or note for the team…"
                  className="min-h-10 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-violet-400"
                />
                <button
                  disabled={!comment.trim()}
                  className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#581c87] disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            </>
          ) : (
            /* Tab 2: UPDATES (AUDIT TRAIL) */
            <div className="min-h-48 flex-1 overflow-y-auto p-4">
              {filteredActivities.length ? (
                <div className="relative pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-0.5 before:bg-slate-200">
                  <div className="space-y-3.5">
                    {filteredActivities.map((act) => (
                      <div key={act.id} className="relative flex items-start gap-2.5">
                        <div className="absolute -left-6 mt-0.5 grid size-5 -translate-x-1/2 place-items-center rounded-full border-2 border-white bg-slate-100 shadow-xs">
                          {getActivityIcon(act.action)}
                        </div>
                        <div className="min-w-0 flex-1 rounded-xl border border-[#e7dfd3] bg-white p-3 shadow-2xs">
                          <p className="text-xs leading-5 text-slate-800">
                            <strong className="font-semibold text-slate-900">{act.actor.displayName}</strong>{" "}
                            <span className="text-slate-600">{act.details}</span>
                          </p>
                          <time className="mt-1 block text-[10px] text-slate-400">
                            {formatTimestamp(act.createdAt)}
                          </time>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid h-full min-h-48 place-items-center text-center">
                  <div>
                    <History size={22} className="mx-auto text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-600">
                      {feedSearch ? "No activity matches your search" : "No updates recorded yet"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Changes to status, deadlines, checklist, and attachments will automatically appear here.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Footer */}
      <footer className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 pb-6 text-[11px] text-slate-400 sm:px-7 lg:px-10">
        <span>
          Created {new Date(task.createdAt).toLocaleDateString()} by {task.createdBy.displayName}
          {user?.role === "ADMIN" ? " · Admin view" : ""}
        </span>
        <Link to={`/admin/projects/${task.project.id}`} className="font-semibold text-[#6722a2]">
          Open project
        </Link>
      </footer>

      {/* Time Tracking Modal Dialog */}
      {showTimeDialog && (
        <TimeTrackingDialog
          task={task}
          prefilledMinutes={prefilledMinutes}
          currentUserId={user?.id}
          isAdmin={user?.role === "ADMIN"}
          onClose={() => {
            setShowTimeDialog(false);
            setPrefilledMinutes(null);
          }}
          onSave={logTime}
          onDelete={deleteTimeEntry}
          saving={saving}
        />
      )}
    </main>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[#e7dfd3] bg-white px-3 py-2.5">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      {children}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 truncate text-sm font-medium text-slate-700">{value}</dd>
    </div>
  );
}

function TimeTrackingDialog({
  task,
  prefilledMinutes,
  currentUserId,
  isAdmin,
  onClose,
  onSave,
  onDelete,
  saving,
}: {
  task: Task;
  prefilledMinutes: number | null;
  currentUserId?: string;
  isAdmin: boolean;
  onClose: () => void;
  onSave: (durationMinutes: number, description?: string) => Promise<void>;
  onDelete: (entryId: string) => Promise<void>;
  saving: boolean;
}) {
  const [tab, setTab] = useState<"LOG" | "HISTORY">(prefilledMinutes ? "LOG" : "LOG");
  const [hours, setHours] = useState<number>(prefilledMinutes ? Math.floor(prefilledMinutes / 60) : 0);
  const [minutes, setMinutes] = useState<number>(prefilledMinutes ? prefilledMinutes % 60 : 30);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const totalMinutes = hours * 60 + minutes;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (totalMinutes <= 0) {
      setError("Please specify at least 1 minute of work.");
      return;
    }
    setError("");
    await onSave(totalMinutes, description.trim());
  }

  // Member breakdown calculation
  const memberBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; minutes: number }>();
    for (const entry of task.timeEntries || []) {
      const prev = map.get(entry.user.id) || { name: entry.user.displayName, minutes: 0 };
      map.set(entry.user.id, { name: prev.name, minutes: prev.minutes + entry.durationMinutes });
    }
    return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
  }, [task.timeEntries]);

  const totalAllMinutes = (task.timeEntries || []).reduce((sum, e) => sum + e.durationMinutes, 0);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="time-dialog-title"
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="time-dialog-title" className="text-lg font-bold text-slate-900">
              Tracked Time
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Total {formatMinutes(totalAllMinutes)} spent on this task
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X size={18} />
          </button>
        </header>

        {/* Tab switch inside dialog */}
        <div className="flex border-b border-slate-100 bg-[#faf8f5] px-5 pt-2">
          <button
            type="button"
            onClick={() => setTab("LOG")}
            className={`pb-2 text-xs font-bold transition ${
              tab === "LOG" ? "border-b-2 border-[#6722a2] text-[#6722a2]" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Log Time
          </button>
          <button
            type="button"
            onClick={() => setTab("HISTORY")}
            className={`ml-5 pb-2 text-xs font-bold transition ${
              tab === "HISTORY" ? "border-b-2 border-[#6722a2] text-[#6722a2]" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Time Logs ({task.timeEntries?.length || 0})
          </button>
        </div>

        {tab === "LOG" ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="min-h-0 space-y-4 overflow-y-auto p-5">
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</p>}

            {prefilledMinutes && (
              <div className="rounded-xl border border-violet-100 bg-violet-50/70 p-3 text-xs text-violet-900">
                <span className="font-bold">Timer stopped:</span> {formatMinutes(prefilledMinutes)} captured. Adjust below or add an optional note.
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Duration spent
              </label>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400">Hours</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={hours}
                    onChange={(e) => setHours(Math.max(0, parseInt(e.target.value) || 0))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-violet-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400">Minutes</label>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={minutes}
                    onChange={(e) => setMinutes(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-violet-400"
                  />
                </div>
              </div>
              <p className="mt-2 text-xs font-medium text-[#6722a2]">
                Total: {formatMinutes(totalMinutes)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                What did you work on? <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={280}
                rows={3}
                placeholder="e.g. Conducted visa interview prep, verified sponsor bank letters..."
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-violet-400"
              />
            </div>

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                disabled={saving || totalMinutes <= 0}
                className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#581c87] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save Time Entry"}
              </button>
            </footer>
          </form>
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
            {/* Team Breakdown */}
            {memberBreakdown.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-[#fbf9f6] p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Team Breakdown</p>
                <div className="mt-2 space-y-1.5">
                  {memberBreakdown.map((m) => (
                    <div key={m.name} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{m.name}</span>
                      <span className="font-bold text-[#6722a2]">{formatMinutes(m.minutes)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* List of individual time entries */}
            {task.timeEntries && task.timeEntries.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {task.timeEntries.map((entry) => {
                  const canDelete = isAdmin || entry.user.id === currentUserId;
                  return (
                    <li key={entry.id} className="flex items-start justify-between gap-3 py-3 first:pt-1">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-bold text-[#6722a2]">
                            {formatMinutes(entry.durationMinutes)}
                          </span>
                          <span className="text-xs font-semibold text-slate-800">{entry.user.displayName}</span>
                        </div>
                        {entry.description && (
                          <p className="mt-1 text-xs text-slate-600">{entry.description}</p>
                        )}
                        <time className="mt-0.5 block text-[10px] text-slate-400">
                          {formatTimestamp(entry.createdAt)}
                        </time>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void onDelete(entry.id)}
                          title="Delete time log"
                          className="grid size-7 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="grid min-h-36 place-items-center py-6 text-center">
                <div>
                  <Clock size={24} className="mx-auto text-slate-300" />
                  <p className="mt-2 text-xs font-semibold text-slate-600">No time logged yet</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Use the live stopwatch or log time manually to track effort.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
