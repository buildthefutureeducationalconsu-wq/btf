import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router";
import {
  CheckSquare,
  ExternalLink,
  GraduationCap,
  Hash,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";

type ChatChannelItem = {
  id: string;
  name: string;
  displayName: string;
  topic: string | null;
  isDirect: boolean;
  directUser: { id: string; displayName: string; email: string; role: string } | null;
  createdAt: string;
  updatedAt: string;
  membersCount: number;
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    sender: { id: string; displayName: string };
  } | null;
  unreadCount: number;
};

type ReactionItem = {
  emoji: string;
  userIds: string[];
  userNames: string[];
};

type ChatMessageItem = {
  id: string;
  channelId: string;
  senderId: string;
  content: string;
  reactions: ReactionItem[] | null;
  pinned: boolean;
  linkedTaskId: string | null;
  linkedCaseId: string | null;
  createdAt: string;
  sender: {
    id: string;
    displayName: string;
    email: string;
    role: string;
  };
  linkedTask?: {
    id: string;
    title: string;
    status: string;
    priority: string;
    project: { name: string };
  } | null;
  linkedCase?: {
    id: string;
    fullName: string;
    stage: string;
    serviceType: string;
  } | null;
};

type WorkspaceUser = {
  id: string;
  displayName: string;
  email: string;
  role: string;
};

type TaskOption = {
  id: string;
  title: string;
  status: string;
  project: { name: string };
};

type CaseOption = {
  id: string;
  fullName: string;
  stage: string;
  serviceType: string;
};

const COMMON_EMOJIS = ["👍", "❤️", "🚀", "👀", "🎉", "🔥", "🙌"];

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "B"
  );
}

function formatMessageTime(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const timeStr = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    if (isToday) return timeStr;
    return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${timeStr}`;
  } catch {
    return iso;
  }
}

export function ChatPage() {
  const { user } = useAdminSession();
  const [channels, setChannels] = useState<ChatChannelItem[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [searchFilter, setSearchFilter] = useState("");

  // Modals & Drawers
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelTopic, setNewChannelTopic] = useState("");
  const [channelError, setChannelError] = useState("");

  const [showNewDm, setShowNewDm] = useState(false);
  const [workspaceUsers, setWorkspaceUsers] = useState<WorkspaceUser[]>([]);

  const [showTaskPicker, setShowTaskPicker] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskOption | null>(null);
  const [tasksList, setTasksList] = useState<TaskOption[]>([]);

  const [showCasePicker, setShowCasePicker] = useState(false);
  const [selectedCase, setSelectedCase] = useState<CaseOption | null>(null);
  const [casesList, setCasesList] = useState<CaseOption[]>([]);

  const [showPinnedOnly, setShowPinnedOnly] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 1. Load Channels List
  const loadChannels = useCallback(async () => {
    try {
      const data = await requestApi<ChatChannelItem[]>("/chat/channels");
      setChannels(data);
      if (!activeChannelId && data.length > 0) {
        // Default to #general or first channel
        const general = data.find((c) => c.name === "general") || data[0];
        if (general) {
          setActiveChannelId(general.id);
        }
      }
    } catch (err) {
      console.error("Failed to load chat channels:", err);
    }
  }, [activeChannelId]);

  useEffect(() => {
    void loadChannels();
    // Poll channels every 15 seconds to update unread counts
    const interval = setInterval(() => {
      void loadChannels();
    }, 15000);
    return () => clearInterval(interval);
  }, [loadChannels]);

  // 2. Load Messages for Active Channel
  const loadMessages = useCallback(
    async (channelId: string, isSilent = false) => {
      if (!channelId) return;
      if (!isSilent) setLoadingMessages(true);
      try {
        const response = await requestApi<{
          channel: { id: string; name: string; topic: string | null; isDirect: boolean };
          messages: ChatMessageItem[];
        }>(`/chat/channels/${channelId}/messages`);
        setMessages(response.messages);

        // Optimistically update channel unread count to 0 in local state
        setChannels((prev) =>
          prev.map((c) => (c.id === channelId ? { ...c, unreadCount: 0 } : c))
        );
      } catch (err) {
        console.error("Failed to load channel messages:", err);
      } finally {
        if (!isSilent) setLoadingMessages(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeChannelId) {
      void loadMessages(activeChannelId);
      // Poll active channel messages every 3 seconds for near real-time feel
      const interval = setInterval(() => {
        void loadMessages(activeChannelId, true);
      }, 3500);
      return () => clearInterval(interval);
    }
  }, [activeChannelId, loadMessages]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (!loadingMessages && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [loadingMessages, messages.length]);

  // Load Workspace Users for DM Picker
  useEffect(() => {
    async function loadUsers() {
      try {
        const users = await requestApi<WorkspaceUser[]>("/chat/users");
        setWorkspaceUsers(users);
      } catch {
        // Ignore
      }
    }
    void loadUsers();
  }, []);

  // Load Tasks and Cases for linkers
  async function openTaskPicker() {
    setShowTaskPicker(true);
    try {
      const tasks = await requestApi<TaskOption[]>("/tasks");
      setTasksList(tasks);
    } catch {
      // Ignore
    }
  }

  async function openCasePicker() {
    setShowCasePicker(true);
    try {
      const cases = await requestApi<CaseOption[]>("/cases");
      setCasesList(cases);
    } catch {
      // Ignore
    }
  }

  // 3. Send Message
  async function handleSendMessage(e?: FormEvent) {
    if (e) e.preventDefault();
    const content = messageInput.trim();
    if (!content && !selectedTask && !selectedCase) return;
    if (!activeChannelId) return;

    setSending(true);
    try {
      const newMsg = await requestApi<ChatMessageItem>(`/chat/channels/${activeChannelId}/messages`, {
        method: "POST",
        body: JSON.stringify({
          content: content || (selectedTask ? `Shared task: ${selectedTask.title}` : `Shared case: ${selectedCase?.fullName}`),
          linkedTaskId: selectedTask?.id,
          linkedCaseId: selectedCase?.id,
        }),
      });

      setMessages((prev) => [...prev, newMsg]);
      setMessageInput("");
      setSelectedTask(null);
      setSelectedCase(null);
      void loadChannels();
      inputRef.current?.focus();
    } catch (err) {
      console.error("Failed to send message:", err);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  }

  // 4. Reactions
  async function handleToggleReaction(messageId: string, emoji: string) {
    try {
      const updated = await requestApi<ChatMessageItem>(`/chat/messages/${messageId}/reactions`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
      setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
    } catch (err) {
      console.error("Failed to toggle reaction:", err);
    }
  }

  // 5. Pin / Unpin
  async function handleTogglePin(messageId: string) {
    try {
      const updated = await requestApi<ChatMessageItem>(`/chat/messages/${messageId}/pin`, {
        method: "POST",
      });
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, pinned: updated.pinned } : m)));
    } catch (err) {
      console.error("Failed to toggle pin:", err);
    }
  }

  // 6. Create Channel
  async function handleCreateChannel(e: FormEvent) {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    setChannelError("");
    try {
      const channel = await requestApi<ChatChannelItem>("/chat/channels", {
        method: "POST",
        body: JSON.stringify({
          name: newChannelName.trim(),
          topic: newChannelTopic.trim() || undefined,
        }),
      });
      setShowNewChannel(false);
      setNewChannelName("");
      setNewChannelTopic("");
      await loadChannels();
      setActiveChannelId(channel.id);
    } catch (err) {
      setChannelError(err instanceof Error ? err.message : "Failed to create channel.");
    }
  }

  // 7. Start Direct Message
  async function handleStartDm(recipientId: string) {
    try {
      const channel = await requestApi<{ id: string }>("/chat/direct-messages", {
        method: "POST",
        body: JSON.stringify({ recipientId }),
      });
      setShowNewDm(false);
      await loadChannels();
      setActiveChannelId(channel.id);
    } catch (err) {
      console.error("Failed to start direct message:", err);
    }
  }

  // Filter channels into Public Channels vs Direct Messages
  const publicChannels = useMemo(() => channels.filter((c) => !c.isDirect), [channels]);
  const directChannels = useMemo(() => channels.filter((c) => c.isDirect), [channels]);

  // Filter messages by search or pinned
  const displayedMessages = useMemo(() => {
    let result = messages;
    if (showPinnedOnly) {
      result = result.filter((m) => m.pinned);
    }
    if (searchFilter.trim()) {
      const term = searchFilter.trim().toLowerCase();
      result = result.filter(
        (m) =>
          m.content.toLowerCase().includes(term) ||
          m.sender.displayName.toLowerCase().includes(term) ||
          (m.linkedTask && m.linkedTask.title.toLowerCase().includes(term)) ||
          (m.linkedCase && m.linkedCase.fullName.toLowerCase().includes(term))
      );
    }
    return result;
  }, [messages, searchFilter, showPinnedOnly]);

  const activeChannel = channels.find((c) => c.id === activeChannelId);

  return (
    <section className="-mx-4 -mt-1 flex h-[calc(100vh-68px)] overflow-hidden bg-white sm:-mx-6 lg:-mx-8">
      {/* LEFT SIDEBAR: Channels & Direct Messages */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-[#fbfaf8]">
        {/* Sidebar Header */}
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
          <div className="flex items-center gap-2">
            <MessageSquare size={18} className="text-[#6722a2]" />
            <h2 className="text-sm font-bold text-slate-900">Team Chat</h2>
          </div>
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-[#6722a2]">
            Scrum & DMs
          </span>
        </div>

        {/* Channels & DMs List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-6">
          {/* CHANNELS SECTION */}
          <div>
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Channels
              </span>
              <button
                type="button"
                onClick={() => setShowNewChannel(true)}
                className="grid size-5 place-items-center rounded hover:bg-slate-200 text-slate-500"
                title="Create a new channel"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="space-y-0.5">
              {publicChannels.map((c) => {
                const isActive = c.id === activeChannelId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveChannelId(c.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                      isActive
                        ? "bg-[#6722a2] font-semibold text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Hash size={15} className={isActive ? "text-white/80" : "text-slate-400"} />
                      <span className="truncate">{c.name}</span>
                    </div>
                    {c.unreadCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive ? "bg-white text-[#6722a2]" : "bg-rose-500 text-white"
                        }`}
                      >
                        {c.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* DIRECT MESSAGES SECTION */}
          <div>
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Direct Messages
              </span>
              <button
                type="button"
                onClick={() => setShowNewDm(true)}
                className="grid size-5 place-items-center rounded hover:bg-slate-200 text-slate-500"
                title="Start a direct message"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="space-y-0.5">
              {directChannels.map((c) => {
                const isActive = c.id === activeChannelId;
                const displayName = c.displayName;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveChannelId(c.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                      isActive
                        ? "bg-[#6722a2] font-semibold text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full text-[9px] font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-[#efe6f5] text-[#6722a2]"
                        }`}
                      >
                        {initials(displayName)}
                      </span>
                      <span className="truncate">{displayName}</span>
                    </div>
                    {c.unreadCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive ? "bg-white text-[#6722a2]" : "bg-rose-500 text-white"
                        }`}
                      >
                        {c.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
              {directChannels.length === 0 && (
                <p className="px-2 py-2 text-[11px] text-slate-400 italic">No direct chats yet</p>
              )}
            </div>
          </div>
        </div>

        {/* User Card at bottom of sidebar */}
        <div className="border-t border-slate-200 bg-white p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-[#6722a2] text-xs font-bold text-white">
              {initials(user?.displayName || "BTF")}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-800">{user?.displayName}</p>
              <span className="flex items-center gap-1 text-[10px] text-emerald-600 font-medium">
                <span className="size-1.5 rounded-full bg-emerald-500" /> Online
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CHAT AREA */}
      <main className="flex flex-1 flex-col overflow-hidden bg-white">
        {/* Channel Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-6 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            {activeChannel?.isDirect ? (
              <div className="grid size-8 place-items-center rounded-full bg-[#efe6f5] text-xs font-bold text-[#6722a2]">
                {initials(activeChannel.displayName)}
              </div>
            ) : (
              <div className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600">
                <Hash size={18} />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-bold text-slate-900">
                  {activeChannel?.isDirect ? activeChannel.displayName : `#${activeChannel?.name || "chat"}`}
                </h3>
                {activeChannel?.isDirect && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 uppercase">
                    {activeChannel.directUser?.role || "Staff"}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-400">
                {activeChannel?.topic || (activeChannel?.isDirect ? "Direct message conversation" : "Team channel")}
              </p>
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            {/* Search Filter */}
            <div className="relative hidden sm:block">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search messages..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="h-8 w-36 sm:w-48 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs outline-none focus:border-[#6722a2] focus:bg-white"
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Pinned Messages Toggle */}
            <button
              type="button"
              onClick={() => setShowPinnedOnly((prev) => !prev)}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                showPinnedOnly
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
              title="Show pinned messages only"
            >
              <Pin size={13} className={showPinnedOnly ? "fill-amber-600 text-amber-600" : ""} />
              <span className="hidden sm:inline">Pinned</span>
            </button>
          </div>
        </header>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {loadingMessages && (
            <div className="py-12 text-center text-xs text-slate-400">Loading conversation…</div>
          )}

          {!loadingMessages && displayedMessages.length === 0 && (
            <div className="py-16 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-full bg-violet-50 text-[#6722a2]">
                <MessageSquare size={22} />
              </div>
              <h4 className="mt-3 text-sm font-bold text-slate-800">
                {showPinnedOnly ? "No pinned messages" : "Welcome to the conversation!"}
              </h4>
              <p className="mt-1 text-xs text-slate-400 max-w-sm mx-auto">
                {showPinnedOnly
                  ? "Hover over any message and click the pin icon to save key decisions or links."
                  : "Send a message, share morning standup updates, or link a task/case below to get the discussion going."}
              </p>
            </div>
          )}

          {displayedMessages.map((msg) => {
            const isMe = msg.sender.id === user?.id;
            const reactions = msg.reactions || [];

            return (
              <div
                key={msg.id}
                className={`group relative flex items-start gap-3 rounded-xl p-2 transition hover:bg-slate-50/80 ${
                  msg.pinned ? "border-l-2 border-amber-400 bg-amber-50/30" : ""
                }`}
              >
                {/* Avatar */}
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#efe6f5] text-xs font-bold text-[#6722a2]">
                  {initials(msg.sender.displayName)}
                </span>

                {/* Message Body */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{isMe ? "You" : msg.sender.displayName}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[9px] font-medium text-slate-600 uppercase">
                      {msg.sender.role}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatMessageTime(msg.createdAt)}</span>
                    {msg.pinned && (
                      <span className="flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                        <Pin size={10} className="fill-amber-600 text-amber-600" /> Pinned
                      </span>
                    )}
                  </div>

                  {/* Text Content */}
                  <div className="mt-1 whitespace-pre-wrap text-xs text-slate-800 leading-relaxed break-words">
                    {msg.content}
                  </div>

                  {/* Linked Task Card */}
                  {msg.linkedTask && (
                    <div className="mt-2 inline-flex max-w-md items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-2.5 transition hover:border-violet-300">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckSquare size={16} className="shrink-0 text-[#6722a2]" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {msg.linkedTask.title}
                          </p>
                          <span className="text-[10px] text-slate-500">
                            {msg.linkedTask.project.name} · {msg.linkedTask.status}
                          </span>
                        </div>
                      </div>
                      <Link
                        to={`/admin/tasks/${msg.linkedTask.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-[#6722a2] shadow-sm hover:bg-violet-50"
                      >
                        View <ExternalLink size={10} />
                      </Link>
                    </div>
                  )}

                  {/* Linked Case Card */}
                  {msg.linkedCase && (
                    <div className="mt-2 inline-flex max-w-md items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/60 p-2.5 transition hover:border-sky-300">
                      <div className="flex items-center gap-2 min-w-0">
                        <GraduationCap size={16} className="shrink-0 text-sky-700" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {msg.linkedCase.fullName}
                          </p>
                          <span className="text-[10px] text-slate-500">
                            Stage: {msg.linkedCase.stage} · {msg.linkedCase.serviceType.replace(/_/g, " ")}
                          </span>
                        </div>
                      </div>
                      <Link
                        to={`/admin/cases/${msg.linkedCase.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-sky-700 shadow-sm hover:bg-sky-50"
                      >
                        View <ExternalLink size={10} />
                      </Link>
                    </div>
                  )}

                  {/* Reactions Pill Display */}
                  {reactions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {reactions.map((r) => {
                        const hasReacted = user && r.userIds.includes(user.id);
                        return (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => void handleToggleReaction(msg.id, r.emoji)}
                            className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ${
                              hasReacted
                                ? "border-violet-300 bg-violet-50 font-bold text-[#6722a2]"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                            title={`Reacted by: ${r.userNames.join(", ")}`}
                          >
                            <span>{r.emoji}</span>
                            <span className="text-[10px] font-medium">{r.userIds.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Floating Action Menu on Hover */}
                <div className="absolute right-3 top-2 hidden items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm group-hover:flex">
                  {COMMON_EMOJIS.slice(0, 4).map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => void handleToggleReaction(msg.id, emoji)}
                      className="grid size-6 place-items-center rounded hover:bg-slate-100 text-xs"
                      title={`React ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleTogglePin(msg.id)}
                    className="grid size-6 place-items-center rounded hover:bg-slate-100 text-slate-400 hover:text-amber-600"
                    title={msg.pinned ? "Unpin message" : "Pin message"}
                  >
                    <Pin size={12} className={msg.pinned ? "fill-amber-600 text-amber-600" : ""} />
                  </button>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Active Attachment Previews in Input */}
        {(selectedTask || selectedCase) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-2">
            {selectedTask && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-100/70 px-2.5 py-1 text-xs font-semibold text-violet-800">
                <CheckSquare size={13} />
                Linked Task: {selectedTask.title}
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="hover:text-violet-950"
                >
                  <X size={12} />
                </button>
              </span>
            )}
            {selectedCase && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-100/70 px-2.5 py-1 text-xs font-semibold text-sky-800">
                <GraduationCap size={13} />
                Linked Case: {selectedCase.fullName}
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  className="hover:text-sky-950"
                >
                  <X size={12} />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Chat Input Bar */}
        <div className="border-t border-slate-200 bg-white p-4">
          <form onSubmit={handleSendMessage} className="relative rounded-2xl border border-slate-200 bg-slate-50/60 p-2 focus-within:border-[#6722a2] focus-within:bg-white focus-within:ring-1 focus-within:ring-[#6722a2]">
            <textarea
              ref={inputRef}
              rows={2}
              placeholder={
                activeChannel?.isDirect
                  ? `Message ${activeChannel.displayName}… (Enter to send)`
                  : `Message #${activeChannel?.name || "chat"}… (Enter to send)`
              }
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full resize-none bg-transparent px-2 text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
            <div className="flex items-center justify-between pt-1 border-t border-slate-100 mt-1">
              <div className="flex items-center gap-1">
                {/* Link Task */}
                <button
                  type="button"
                  onClick={openTaskPicker}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                  title="Link a task from Activity to this message"
                >
                  <CheckSquare size={13} className="text-violet-600" />
                  Link Task
                </button>

                {/* Link Case */}
                <button
                  type="button"
                  onClick={openCasePicker}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                  title="Link a student case to this message"
                >
                  <GraduationCap size={13} className="text-sky-600" />
                  Link Case
                </button>
              </div>

              {/* Send Button */}
              <button
                type="submit"
                disabled={sending || (!messageInput.trim() && !selectedTask && !selectedCase)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6722a2] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#531b83] disabled:opacity-40"
              >
                <Send size={13} />
                Send
              </button>
            </div>
          </form>
        </div>
      </main>

      {/* MODAL: CREATE CHANNEL */}
      {showNewChannel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Hash size={18} className="text-[#6722a2]" />
                <h3 className="text-sm font-bold text-slate-900">Create New Channel</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewChannel(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateChannel} className="mt-4 space-y-4">
              {channelError && (
                <div className="rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{channelError}</div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700">Channel Name</label>
                <div className="mt-1 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <span className="text-xs text-slate-400">#</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. visa-updates or team-scrum"
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    className="h-9 w-full bg-transparent px-1 text-xs outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Topic / Purpose (Optional)</label>
                <input
                  type="text"
                  placeholder="What is this channel about?"
                  value={newChannelTopic}
                  onChange={(e) => setNewChannelTopic(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#6722a2]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewChannel(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#6722a2] px-4 py-2 text-xs font-bold text-white hover:bg-[#531b83]"
                >
                  Create Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DIRECT MESSAGE PICKER */}
      {showNewDm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Direct Message</h3>
              <button
                type="button"
                onClick={() => setShowNewDm(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">Pick a workspace member to chat with 1-on-1:</p>
            <div className="mt-4 max-h-60 overflow-y-auto divide-y divide-slate-100">
              {workspaceUsers
                .filter((u) => u.id !== user?.id)
                .map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => void handleStartDm(u.id)}
                    className="flex w-full items-center justify-between p-2.5 text-left text-xs transition hover:bg-slate-50 rounded-lg"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-7 place-items-center rounded-full bg-[#efe6f5] text-[10px] font-bold text-[#6722a2]">
                        {initials(u.displayName)}
                      </span>
                      <div>
                        <p className="font-semibold text-slate-900">{u.displayName}</p>
                        <p className="text-[10px] text-slate-400">{u.email}</p>
                      </div>
                    </div>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
                      {u.role}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TASK LINKER PICKER */}
      {showTaskPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CheckSquare size={16} className="text-[#6722a2]" />
                <h3 className="text-sm font-bold text-slate-900">Select Task to Link</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTaskPicker(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 max-h-64 overflow-y-auto divide-y divide-slate-100">
              {tasksList.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTask(t);
                    setShowTaskPicker(false);
                  }}
                  className="flex w-full items-center justify-between p-2.5 text-left text-xs transition hover:bg-slate-50 rounded-lg"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 truncate">{t.title}</p>
                    <p className="text-[10px] text-slate-400">{t.project?.name || "BTF Project"}</p>
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                    {t.status}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CASE LINKER PICKER */}
      {showCasePicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <GraduationCap size={16} className="text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">Select Student Case to Link</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCasePicker(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 max-h-64 overflow-y-auto divide-y divide-slate-100">
              {casesList.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCase(c);
                    setShowCasePicker(false);
                  }}
                  className="flex w-full items-center justify-between p-2.5 text-left text-xs transition hover:bg-slate-50 rounded-lg"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 truncate">{c.fullName}</p>
                    <p className="text-[10px] text-slate-400">{c.serviceType.replace(/_/g, " ")}</p>
                  </div>
                  <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-[#6722a2]">
                    {c.stage}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
