import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  ListTodo,
  MessageSquare,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { CreateTaskDialog } from "./CreateTaskDialog.js";
import { ReportExportModal } from "./ReportExportModal.js";

type HomeSummaryResponse = {
  stats: {
    myPendingCount: number;
    myOverdueCount: number;
    myTodayCount: number;
    myMinutesToday: number;
    myHoursToday: number;
    urgentCasesCount: number;
  };
  myTasks: Array<{
    id: string;
    title: string;
    status: "TODO" | "IN_PROGRESS" | "REVIEW" | "READY";
    priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
    dueDate: string | null;
    project: { id: string; name: string };
    studentCase: { id: string; fullName: string } | null;
    subtasks?: Array<{ id: string; title: string; completed: boolean }>;
  }>;
  todayTasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    project: { name: string };
  }>;
  overdueTasks: Array<{
    id: string;
    title: string;
    dueDate: string;
    project: { name: string };
  }>;
  todayTimeEntries: Array<{
    id: string;
    durationMinutes: number;
    description: string | null;
    createdAt: string;
    task: { id: string; title: string; project: { name: string } };
  }>;
  urgentCases: Array<{
    id: string;
    fullName: string;
    stage: string;
    destinationCountry: string | null;
    subjectArea: string | null;
    owner: { displayName: string } | null;
    tasks: Array<{ id: string; status: string }>;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    details: string;
    createdAt: string;
    actor: { displayName: string };
    task: { id: string; title: string; project: { name: string } };
  }>;
  teamMembers: Array<{
    id: string;
    displayName: string;
    email: string;
    role: string;
    activeTasksCount: number;
  }>;
  recentChatMessages: Array<{
    id: string;
    content: string;
    createdAt: string;
    sender: { displayName: string };
    channel: { name: string };
  }>;
};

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
};

function formatMins(mins: number): string {
  if (!mins) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "B"
  );
}

export function HomePage() {
  const { user } = useAdminSession();
  const navigate = useNavigate();
  const [data, setData] = useState<HomeSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showReports, setShowReports] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const summary = await requestApi<HomeSummaryResponse>("/home/summary");
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspace summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const firstName = useMemo(() => {
    return user?.displayName?.split(/\s+/)[0] || "Team Member";
  }, [user]);

  const todayStr = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, []);

  // Daily target: 7 hours = 420 minutes
  const dailyWorkPercent = useMemo(() => {
    if (!data) return 0;
    return Math.min(100, Math.round((data.stats.myMinutesToday / 420) * 100));
  }, [data]);

  return (
    <section className="py-6 space-y-7">
      {/* 1. Header & Welcome Area */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-[#6722a2]">
              <Sparkles size={12} /> BTF Command Center
            </span>
            <span className="text-xs text-slate-400">· {todayStr}</span>
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {getGreeting()}, {firstName} 👋
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Here is your daily operational briefing, standup focus, and case follow-ups.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReports(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <FileSpreadsheet size={15} className="text-emerald-600" />
            Reports & Export
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/chat")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <MessageSquare size={15} className="text-[#6722a2]" />
            Scrum Chat
          </button>
          <button
            type="button"
            onClick={() => setShowCreateTask(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#6722a2] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#531b83]"
          >
            <Plus size={15} />
            New Task
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid h-64 place-items-center text-xs text-slate-400">
          Preparing your workspace briefings…
        </div>
      )}

      {data && !loading && (
        <>
          {/* 2. Top KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {/* My Pending Tasks */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-violet-200">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  My Active Tasks
                </span>
                <ListTodo size={17} className="text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.stats.myPendingCount}</p>
              <div className="mt-1 flex items-center gap-1.5 text-xs">
                {data.stats.myOverdueCount > 0 ? (
                  <span className="flex items-center gap-1 font-semibold text-rose-600">
                    <AlertCircle size={12} /> {data.stats.myOverdueCount} overdue
                  </span>
                ) : (
                  <span className="text-emerald-600 font-medium">All on schedule</span>
                )}
                {data.stats.myTodayCount > 0 && (
                  <span className="text-slate-400">· {data.stats.myTodayCount} due today</span>
                )}
              </div>
            </div>

            {/* Time Tracked Today */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-violet-200">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tracked Today
                </span>
                <Clock size={17} className="text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatMins(data.stats.myMinutesToday)}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-amber-500 transition-all duration-500"
                    style={{ width: `${dailyWorkPercent}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-slate-500">{dailyWorkPercent}% goal</span>
              </div>
            </div>

            {/* Urgent Student Cases */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-violet-200">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Active Cases
                </span>
                <GraduationCap size={17} className="text-sky-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.stats.urgentCasesCount}</p>
              <p className="mt-1 text-xs text-slate-500">Needs advisor follow-up</p>
            </div>

            {/* Active Team Members */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-violet-200">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Team Members
                </span>
                <Users size={17} className="text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.teamMembers.length}</p>
              <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span>Collaborating across BTF</span>
              </div>
            </div>
          </div>

          {/* 3. Morning Scrum & Standup Hub Banner */}
          <div className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50/90 via-purple-50/60 to-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="grid size-10 place-items-center rounded-xl bg-[#6722a2] text-white">
                  <MessageSquare size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Morning Scrum & Daily Standup</h3>
                  <p className="text-xs text-slate-600 max-w-xl mt-0.5">
                    Connect with teammates in <span className="font-semibold text-[#6722a2]">#morning-scrum</span>. Share what you accomplished yesterday, your key focus for today, and any blockers.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/admin/chat")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6722a2] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#531b83] transition"
                >
                  Join Morning Scrum <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {/* Team members workload avatars */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-violet-100/80 pt-3">
              <span className="text-[11px] font-semibold text-slate-500">Team focus today:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {data.teamMembers.map((member) => (
                  <span
                    key={member.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 shadow-xs"
                    title={`${member.displayName} has ${member.activeTasksCount} active task(s)`}
                  >
                    <span className="grid size-4 place-items-center rounded-full bg-[#efe6f5] text-[8px] font-bold text-[#6722a2]">
                      {initials(member.displayName)}
                    </span>
                    <span className="font-medium">{member.displayName.split(" ")[0]}</span>
                    <span className="rounded bg-slate-100 px-1 text-[9px] font-bold text-slate-500">
                      {member.activeTasksCount}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Two-Column Dashboard Layout */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column (7 cols): Tasks & Student Cases */}
            <div className="space-y-6 lg:col-span-7">
              {/* Upcoming Deadlines & Action Items */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">My Priority Tasks</h3>
                    <p className="text-xs text-slate-400">Items requiring immediate follow-through</p>
                  </div>
                  <Link
                    to="/admin/tasks"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6722a2] hover:text-[#531b83]"
                  >
                    View All Tasks <ArrowUpRight size={14} />
                  </Link>
                </div>

                <div className="mt-3 divide-y divide-slate-100">
                  {data.myTasks.slice(0, 5).map((task) => {
                    const isOverdue =
                      task.dueDate &&
                      task.status !== "READY" &&
                      task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10);
                    return (
                      <div key={task.id} className="flex items-center justify-between py-3 hover:bg-slate-50/50 rounded-lg px-2 transition">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-semibold text-violet-800">
                              {task.project.name}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                task.priority === "URGENT"
                                  ? "bg-rose-50 text-rose-700"
                                  : task.priority === "HIGH"
                                  ? "bg-orange-50 text-orange-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {task.priority}
                            </span>
                            {task.studentCase && (
                              <span className="text-[10px] text-slate-400">
                                · Case: {task.studentCase.fullName}
                              </span>
                            )}
                          </div>
                          <h4 className="mt-1 text-xs font-semibold text-slate-900 truncate">
                            {task.title}
                          </h4>
                          {task.dueDate && (
                            <span
                              className={`mt-0.5 block text-[10px] ${
                                isOverdue ? "font-bold text-rose-600" : "text-slate-400"
                              }`}
                            >
                              {isOverdue ? "⚠️ Overdue: " : "Due: "}
                              {new Date(task.dueDate).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          )}
                        </div>
                        <Link
                          to={`/admin/tasks/${task.id}`}
                          className="ml-3 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6722a2] shadow-xs hover:bg-slate-50"
                        >
                          Open <ArrowRight size={11} />
                        </Link>
                      </div>
                    );
                  })}
                  {data.myTasks.length === 0 && (
                    <div className="py-8 text-center text-xs text-slate-400">
                      <CheckCircle2 size={24} className="mx-auto text-emerald-500 mb-1" />
                      No pending tasks! You are all caught up.
                    </div>
                  )}
                </div>
              </div>

              {/* Urgent Student Cases */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Student Pipeline Highlights</h3>
                    <p className="text-xs text-slate-400">Admissions, offers, and visa processing</p>
                  </div>
                  <Link
                    to="/admin/cases"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6722a2] hover:text-[#531b83]"
                  >
                    View All Cases <ArrowUpRight size={14} />
                  </Link>
                </div>

                <div className="mt-3 divide-y divide-slate-100">
                  {data.urgentCases.slice(0, 4).map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-3 hover:bg-slate-50/50 rounded-lg px-2 transition">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-900 truncate">{c.fullName}</h4>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              STAGE_COLORS[c.stage] || "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {STAGE_LABELS[c.stage] || c.stage}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          {c.destinationCountry || "Overseas"} · Advisor: {c.owner?.displayName || "Unassigned"}
                        </p>
                      </div>
                      <Link
                        to={`/admin/cases/${c.id}`}
                        className="ml-3 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
                      >
                        Dossier <ExternalLink size={10} />
                      </Link>
                    </div>
                  ))}
                  {data.urgentCases.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">No active cases in pipeline</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column (5 cols): Today's Timesheet, Team Activity, Chat Snippets */}
            <div className="space-y-6 lg:col-span-5">
              {/* Today's Logged Time */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Today's Timesheet</h3>
                    <p className="text-xs text-slate-400">Logged consulting & project effort</p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                    {formatMins(data.stats.myMinutesToday)}
                  </span>
                </div>

                <div className="mt-3 divide-y divide-slate-100">
                  {data.todayTimeEntries.map((te) => (
                    <div key={te.id} className="py-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold text-slate-800 truncate">
                          {te.task.title}
                        </h4>
                        <span className="text-xs font-bold text-slate-900">
                          {formatMins(te.durationMinutes)}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {te.task.project.name} · {te.description || "Routine task progress"}
                      </p>
                    </div>
                  ))}
                  {data.todayTimeEntries.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No time logged yet today. Use the stopwatch on any task to track your work!
                    </p>
                  )}
                </div>
              </div>

              {/* Recent Activity Audit Stream */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Workspace Activity</h3>
                    <p className="text-xs text-slate-400">Recent updates from across the team</p>
                  </div>
                  <Link
                    to="/admin/activity"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6722a2] hover:text-[#531b83]"
                  >
                    Activity Board <ArrowUpRight size={14} />
                  </Link>
                </div>

                <div className="mt-3 divide-y divide-slate-100">
                  {data.recentActivities.slice(0, 5).map((act) => (
                    <div key={act.id} className="py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 text-xs">
                          {act.actor.displayName}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {act.action.replace(/_/g, " ").toLowerCase()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">{act.details}</p>
                      <span className="mt-0.5 block text-[10px] text-slate-400">
                        Task: {act.task.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chat Highlights */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Team Chat Highlights</h3>
                    <p className="text-xs text-slate-400">Latest scrum & channel messages</p>
                  </div>
                  <Link
                    to="/admin/chat"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#6722a2] hover:text-[#531b83]"
                  >
                    Open Chat <ArrowUpRight size={14} />
                  </Link>
                </div>

                <div className="mt-3 divide-y divide-slate-100">
                  {data.recentChatMessages.map((msg) => (
                    <div key={msg.id} className="py-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-800">
                          {msg.sender.displayName}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                          #{msg.channel.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{msg.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Task Creation Dialog */}
      {showCreateTask && (
        <CreateTaskDialog
          defaultProjectId=""
          onClose={() => setShowCreateTask(false)}
          onCreated={async () => {
            setShowCreateTask(false);
            await loadData();
          }}
        />
      )}

      {/* Reports Export Modal */}
      {showReports && (
        <ReportExportModal
          initialTab="EXECUTIVE"
          onClose={() => setShowReports(false)}
        />
      )}
    </section>
  );
}
