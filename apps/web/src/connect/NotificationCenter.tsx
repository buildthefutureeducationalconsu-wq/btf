import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckSquare,
  Clock,
  ExternalLink,
  GraduationCap,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { hasPermission } from "../auth/permissions.js";

export type NotificationItem = {
  id: string;
  type: "DEADLINE_OVERDUE" | "DEADLINE_WARNING" | "TASK_ACTIVITY" | "CASE_UPDATE";
  title: string;
  message: string;
  link: string;
  urgency: "HIGH" | "NORMAL" | "LOW";
  createdAt: string;
};

function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}

export function NotificationCenter() {
  const { user } = useAdminSession();
  const canViewTasks = Boolean(user && hasPermission(user, "TASKS"));
  const canManageTasks = Boolean(user && hasPermission(user, "TASKS", "MANAGE"));
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [dispatching, setDispatching] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  async function handleDispatchDeadlineEmails() {
    if (!canManageTasks) return;
    setDispatching(true);
    setDispatchStatus(null);
    try {
      const res = await requestApi<{ checked: number; alerted: number }>("/tasks/notifications/check-deadlines", {
        method: "POST",
      });
      setDispatchStatus(res.alerted > 0 ? `Sent ${res.alerted} deadline alert(s)` : "Deadlines up-to-date");
      setTimeout(() => setDispatchStatus(null), 4000);
      await fetchFeed();
    } catch {
      setDispatchStatus("Failed to dispatch alerts");
      setTimeout(() => setDispatchStatus(null), 4000);
    } finally {
      setDispatching(false);
    }
  }

  // Storage key specific to current user
  const storageKey = user ? `btf_read_notifications_${user.id}` : "btf_read_notifications";

  // Load read IDs from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        setReadIds(new Set(JSON.parse(stored)));
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  // Fetch feed from backend
  async function fetchFeed() {
    if (!canViewTasks) return;
    setLoading(true);
    try {
      const feed = await requestApi<NotificationItem[]>("/tasks/notifications/feed");
      setItems(feed);
    } catch (err) {
      console.error("Failed to load notifications feed:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!canViewTasks) return;
    void fetchFeed();
    // Poll every 90 seconds
    const interval = setInterval(() => {
      void fetchFeed();
    }, 90000);
    return () => clearInterval(interval);
  }, [canViewTasks]);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const unreadCount = useMemo(() => {
    return items.filter((item) => !readIds.has(item.id)).length;
  }, [items, readIds]);

  function markAsRead(id: string) {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore
      }
      return next;
    });
  }

  function markAllAsRead() {
    const allIds = new Set(items.map((item) => item.id));
    setReadIds(allIds);
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(allIds)));
    } catch {
      // Ignore
    }
  }

  function handleSelectNotification(item: NotificationItem) {
    markAsRead(item.id);
    setOpen(false);
    navigate(item.link);
  }

  const displayedItems = useMemo(() => {
    if (filter === "UNREAD") {
      return items.filter((item) => !readIds.has(item.id));
    }
    return items;
  }, [filter, items, readIds]);

  if (!canViewTasks) return null;

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative rounded-full p-2 text-slate-500 hover:bg-black/5 hover:text-slate-800 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6722a2]"
        aria-label="Open notifications center"
        aria-expanded={open}
        title={unreadCount ? `${unreadCount} unread notification(s)` : "Notifications"}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Card */}
      {open && (
        <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#6722a2] hover:text-[#531b83]"
                  title="Mark all notifications as read"
                >
                  <CheckCheck size={13} />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                filter === "ALL"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("UNREAD")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                filter === "UNREAD"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notifications Feed */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400">Loading alerts…</div>
            )}

            {!loading && displayedItems.length === 0 && (
              <div className="py-10 text-center px-4">
                <div className="mx-auto grid size-10 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <Sparkles size={18} />
                </div>
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  {filter === "UNREAD" ? "No unread alerts" : "No notifications"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  You are completely caught up on deadlines and case milestones!
                </p>
              </div>
            )}

            {displayedItems.map((item) => {
              const isRead = readIds.has(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectNotification(item)}
                  className={`group relative flex cursor-pointer items-start gap-3 p-3.5 transition hover:bg-slate-50 ${
                    !isRead ? "bg-violet-50/30" : ""
                  }`}
                >
                  {/* Icon */}
                  <div className="mt-0.5 shrink-0">
                    {item.type === "DEADLINE_OVERDUE" ? (
                      <span className="grid size-8 place-items-center rounded-full bg-rose-100 text-rose-700">
                        <AlertTriangle size={15} />
                      </span>
                    ) : item.type === "DEADLINE_WARNING" ? (
                      <span className="grid size-8 place-items-center rounded-full bg-amber-100 text-amber-700">
                        <Clock size={15} />
                      </span>
                    ) : item.type === "CASE_UPDATE" ? (
                      <span className="grid size-8 place-items-center rounded-full bg-sky-100 text-sky-700">
                        <GraduationCap size={15} />
                      </span>
                    ) : (
                      <span className="grid size-8 place-items-center rounded-full bg-violet-100 text-violet-700">
                        <CheckSquare size={15} />
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className={`text-xs font-semibold leading-4 ${!isRead ? "text-slate-900" : "text-slate-700"}`}>
                        {item.title}
                      </h4>
                      {!isRead && (
                        <span className="size-2 shrink-0 rounded-full bg-[#6722a2]" title="Unread" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-500 line-clamp-2">
                      {item.message}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{formatRelativeTime(item.createdAt)}</span>
                      <span className="flex items-center gap-0.5 font-medium text-[#6722a2] opacity-0 group-hover:opacity-100 transition">
                        Open <ExternalLink size={10} />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
            <span className="text-[11px] font-medium text-slate-500 truncate max-w-[170px]">
              {dispatchStatus || "Updated live · 24h warnings"}
            </span>
            {canManageTasks && <button
              type="button"
              disabled={dispatching}
              onClick={handleDispatchDeadlineEmails}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#6722a2] shadow-xs hover:bg-slate-50 disabled:opacity-50 transition"
              title="Scan tasks and send email notifications for upcoming deadlines"
            >
              <Send size={11} />
              {dispatching ? "Checking…" : "Trigger Emails"}
            </button>}
          </div>
        </div>
      )}
    </div>
  );
}
