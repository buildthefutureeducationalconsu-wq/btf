import { useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Activity, BookOpen, BriefcaseBusiness, ChevronDown, CircleHelp, FolderKanban, Home, LogOut, Menu, MessageSquare, Search, Settings, Users, X, BookMarked, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { BtfLogo } from "../components/BtfLogo.js";
import { useAdminSession } from "../auth/useAdminSession.js";
import { hasPermission } from "../auth/permissions.js";
import { requestApi } from "../lib/api.js";
import { NotificationCenter } from "./NotificationCenter.js";

const tabs = [
  { label: "Overview", to: "/admin/connect/overview" },
  { label: "Staff", to: "/admin/connect/staff" },
  { label: "Cards", to: "/admin/connect/cards" },
  { label: "Events", to: "/admin/connect/events" },
  { label: "Leads", to: "/admin/connect/leads" },
  { label: "Analytics", to: "/admin/connect/analytics" },
];

export function ConnectLayout() {
  const { user, checking } = useAdminSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState(new URLSearchParams(location.search).get("q") ?? "");
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const showConnectTabs = location.pathname.startsWith("/admin/connect");

  const requiredModule = location.pathname.startsWith("/admin/connect") ? "CONNECT"
    : location.pathname.startsWith("/admin/projects") ? "PROJECTS"
    : location.pathname.startsWith("/admin/research") ? "RESEARCH"
    : location.pathname.startsWith("/admin/cases") ? "CASES"
    : location.pathname.startsWith("/admin/chat") ? "CHAT"
    : location.pathname.startsWith("/admin/tasks") || location.pathname.startsWith("/admin/activity") ? "TASKS"
    : location.pathname.startsWith("/admin/home") ? "HOME" : null;
  const hasPageAccess = user && (!requiredModule || hasPermission(user, requiredModule)) &&
    (!location.pathname.startsWith("/admin/team") || user.role === "ADMIN");
  const fallbackPath = user && hasPermission(user, "HOME") ? "/admin/home"
    : user && hasPermission(user, "TASKS") ? "/admin/activity"
    : user && hasPermission(user, "RESEARCH") ? "/admin/research"
    : user && hasPermission(user, "CASES") ? "/admin/cases"
    : user && hasPermission(user, "CONNECT") ? "/admin/connect/overview"
    : "/admin/settings";

  async function signOut() {
    await requestApi<void>("/auth/logout", { method: "POST" }).catch(() => undefined);
    navigate("/admin/login", { replace: true });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/admin/connect/staff?q=${encodeURIComponent(query)}` : "/admin/connect/staff");
  }

  if (checking || !user) {
    return <main className="grid min-h-screen place-items-center bg-[#f8f7f5] text-sm text-slate-500">Checking admin access…</main>;
  }

  if (!hasPageAccess) {
    return <main className="grid min-h-screen place-items-center bg-[#faf9f6] px-6 text-center"><div className="max-w-md"><div className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2e8fb] text-[#6722a2]"><Settings size={22} /></div><h1 className="mt-4 text-xl font-bold">You don’t have access to this section</h1><p className="mt-2 text-sm leading-6 text-slate-500">Ask a workspace administrator to grant the required permission.</p><Link className="mt-5 inline-flex rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" to={fallbackPath}>Return to workspace</Link></div></main>;
  }

  const initials = user.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "B";

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#211e24] md:flex">
      <aside className={`${mobileOpen ? "flex" : "hidden"} fixed inset-y-0 left-0 z-40 ${sidebarCollapsed ? "md:w-[76px] md:px-3" : "md:w-[250px] md:px-4"} w-[270px] flex-col bg-[#19171c] px-4 py-5 text-white transition-[width,padding] duration-200 md:sticky md:top-0 md:flex md:h-screen md:shrink-0`}>
        <div className="flex shrink-0 items-center justify-between px-1">
          <Link to="/admin/home" aria-label="BTF workspace home" className={`${sidebarCollapsed ? "hidden" : ""} rounded-lg bg-white px-2 py-1`}>
            <BtfLogo className="h-10 w-[160px]" />
          </Link>
          {sidebarCollapsed && <Link to="/admin/home" aria-label="BTF workspace home" className="mx-auto grid size-10 place-items-center rounded-full bg-[#6722a2] text-sm font-bold">B</Link>}
          <button className="rounded-lg p-2 text-white/70 hover:bg-white/10 md:hidden" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <div className={`${sidebarCollapsed ? "" : "mt-9"} min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(255,255,255,0.2)_transparent] [scrollbar-width:thin]`}>
        {!sidebarCollapsed && <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">Workspace</p>}
        <nav aria-label="Main navigation" className={`space-y-1 rounded-md ${sidebarCollapsed ? "md:[&_a]:justify-center md:[&_a]:px-0 md:[&_a]:text-[0px] md:[&_button]:justify-center md:[&_button]:px-0 md:[&_button]:text-[0px]" : ""}`}>
          {hasPermission(user, "HOME") && <NavLink to="/admin/home" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/home") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><Home size={17} /> Home</NavLink>}
          {hasPermission(user, "TASKS") && <NavLink to="/admin/activity" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/activity") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><Activity size={17} /> Activity</NavLink>}
          {hasPermission(user, "CONNECT") && <NavLink to="/admin/connect/overview" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/connect") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}>
            <Users size={17} /> Connect 
          </NavLink>}
          {hasPermission(user, "PROJECTS") && <NavLink to="/admin/projects" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/projects") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><FolderKanban size={17} /> Projects</NavLink>}
          {hasPermission(user, "RESEARCH") && <NavLink to="/admin/research" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/research") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><BookMarked size={17} /> Research</NavLink>}
          {hasPermission(user, "CASES") && <NavLink to="/admin/cases" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/cases") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><BriefcaseBusiness size={17} /> Cases</NavLink>}
          {hasPermission(user, "TASKS") && <NavLink to="/admin/tasks" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/tasks") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><BookOpen size={17} /> Tasks</NavLink>}
          {hasPermission(user, "CHAT") && <NavLink to="/admin/chat" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/chat") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><MessageSquare size={17} /> Chat</NavLink>}
          {user.role === "ADMIN" && <NavLink to="/admin/team" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/team") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><Users size={17} /> Team</NavLink>}
          <NavLink to="/admin/settings" onClick={() => setMobileOpen(false)} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${location.pathname.startsWith("/admin/settings") ? "bg-[#6722a2] text-white" : "text-white/75 hover:bg-white/10"}`}><Settings size={17} /> Settings</NavLink>
        </nav>
        </div>

        <div className={`mt-3 shrink-0 rounded-2xl border border-white/10 bg-white/[0.04] ${sidebarCollapsed ? "p-2" : "p-3"}`}>
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#6722a2] text-xs font-bold text-white">{initials}</span>
            <span className={`min-w-0 flex-1 ${sidebarCollapsed ? "hidden" : ""}`}>
              <span className="block truncate text-sm font-semibold">{user.displayName}</span>
              <span className="block truncate text-xs text-white/50">{user.role === "ADMIN" ? "Workspace admin" : "Staff member"}</span>
            </span>
            <button aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-white/65 hover:bg-red hover:text-red" onClick={() => void signOut()}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      {mobileOpen && <button className="fixed inset-0 z-30 bg-black/40 md:hidden" aria-label="Close navigation overlay" onClick={() => setMobileOpen(false)} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b border-[#eeeae6] bg-[#faf9f6]/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-black/5 md:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <button className="hidden rounded-lg p-2 text-slate-500 hover:bg-black/5 md:block" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setSidebarCollapsed((value) => !value)}>{sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
          {!location.pathname.startsWith("/admin/activity") && hasPermission(user, "CONNECT") && <form className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-[380px]" onSubmit={submitSearch} role="search">
            <Search size={17} className="shrink-0 text-slate-400" />
            <input aria-label="Search staff and cards" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" placeholder="Search staff and cards…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </form>}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-[#eeeae6] bg-white px-3 py-1.5 text-xs text-slate-600 sm:inline-flex"><span className="size-2 rounded-full bg-emerald-500" /> Workspace session active</span>
            <NotificationCenter />
            <a className="rounded-full p-2 text-slate-500 hover:bg-black/5" href="https://www.btfeducationalconsult.com/" target="_blank" rel="noreferrer" aria-label="BTF website and support"><CircleHelp size={18} /></a>
            <div className="relative">
              <button className="flex items-center gap-1 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6722a2]" aria-label="Open account menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}>
                <span className="grid size-9 place-items-center rounded-full bg-[#6722a2] text-xs font-bold text-white">{initials}</span><ChevronDown size={14} className="hidden text-slate-500 sm:block" />
              </button>
              {profileOpen && <div className="absolute right-0 top-12 z-30 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                <p className="truncate text-sm font-semibold">{user.displayName}</p><p className="truncate text-xs text-slate-500">{user.email}</p>
                <Link
                  to="/admin/settings"
                  onClick={() => setProfileOpen(false)}
                  className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Settings size={15} /> Workspace Settings
                </Link>
                <button className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-50" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button>
              </div>}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-none px-4 pb-10 sm:px-6 lg:px-8">
          {showConnectTabs && <nav aria-label="Connect sections" className="-mx-4 flex h-[52px] overflow-x-auto border-b border-[#eeeae6] px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            {tabs.map((tab) => <NavLink key={tab.to} to={tab.to} onClick={() => { setMobileOpen(false); setProfileOpen(false); }} className={({ isActive }) => `flex h-full shrink-0 items-center border-b-2 px-3 text-sm transition ${isActive ? "border-[#6722a2] font-semibold text-[#6722a2]" : "border-transparent text-slate-500 hover:text-slate-900"}`}>{tab.label}</NavLink>)}
          </nav>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
