import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Clipboard, KeyRound, Plus, Settings2, ShieldCheck, UserCheck, UserX, Users, X } from "lucide-react";
import { requestApi } from "../lib/api.js";

type TeamMember = { id: string; email: string; displayName: string; role: "STAFF"; permissions: string[]; isActive: boolean; createdAt: string };
const accessModules = [
  { key: "HOME", label: "Home dashboard", description: "Workspace summaries for the areas this member can access." },
  { key: "TASKS", label: "Tasks & activity", description: "Task boards, details, comments, and time entries." },
  { key: "PROJECTS", label: "Projects", description: "Project pages and project settings." },
  { key: "RESEARCH", label: "Research library", description: "School, program, and service research." },
  { key: "CASES", label: "Student cases", description: "Student applications, programs, and milestones." },
  { key: "CONNECT", label: "Connect", description: "Staff cards, events, leads, and analytics." },
  { key: "CHAT", label: "Team chat", description: "Channels and direct messages." },
] as const;
const validPermissions = new Set(accessModules.flatMap(({ key }) => key === "HOME" ? [`${key}_VIEW`] : [`${key}_VIEW`, `${key}_MANAGE`]));

export function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [workingId, setWorkingId] = useState("");
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<{ name: string; password: string } | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const loadMembers = useCallback(async () => {
    setError("");
    try {
      setMembers(await requestApi<TeamMember[]>("/team/members"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load team members.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  async function toggleMember(member: TeamMember) {
    setWorkingId(member.id);
    setError("");
    try {
      await requestApi(`/team/members/${member.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !member.isActive }) });
      await loadMembers();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this account.");
    } finally {
      setWorkingId("");
    }
  }

  async function resetMemberPassword(member: TeamMember) {
    if (!window.confirm(`Reset the password for ${member.displayName}? Their current sessions will be signed out.`)) return;
    setWorkingId(member.id);
    setError("");
    try {
      const result = await requestApi<{ temporaryPassword: string }>(`/team/members/${member.id}/reset-password`, { method: "POST" });
      setCopiedPassword(false);
      setTemporaryPassword({ name: member.displayName, password: result.temporaryPassword });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reset this password.");
    } finally {
      setWorkingId("");
    }
  }

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Workspace access</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Team</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Create staff sign-ins and manage who can access shared BTF work.</p></div>
        <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]" onClick={() => setShowCreate(true)}><Plus size={17} /> Add team member</button>
      </header>

      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#efebe7] bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Team accounts</p><p className="mt-2 text-3xl font-bold">{loading ? "—" : members.length}</p><p className="mt-1 text-xs text-slate-500">{members.filter((member) => member.isActive).length} active</p></div>
        <div className="flex items-center gap-3 rounded-2xl border border-[#efebe7] bg-white p-5"><span className="grid size-10 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><ShieldCheck size={18} /></span><div><p className="text-sm font-semibold">Roles & permissions</p><p className="mt-1 text-xs leading-5 text-slate-500">Admins have full access. Grant each staff account view or manage access by workspace area.</p></div></div>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4"><span className="grid size-9 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><Users size={17} /></span><div><h2 className="font-bold">Members</h2><p className="text-xs text-slate-500">Accounts that can sign in to the workspace.</p></div></header>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading team…</p> : members.length === 0 ? <div className="grid min-h-48 place-items-center px-5 py-8 text-center"><div><Users className="mx-auto text-[#6722a2]" size={26} /><h3 className="mt-3 font-semibold">Your team starts here</h3><p className="mt-1 text-sm text-slate-500">Add the first staff account when you’re ready to assign shared work.</p></div></div> : (
          <ul className="divide-y divide-slate-100">{members.map((member) => <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold ${member.isActive ? "bg-[#f2e8fb] text-[#6722a2]" : "bg-slate-100 text-slate-400"}`}>{member.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span><div className="min-w-0"><p className="truncate text-sm font-semibold">{member.displayName} <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Staff</span></p><p className="truncate text-xs text-slate-500">{member.email} · {new Set(member.permissions.filter((permission) => validPermissions.has(permission)).map((permission) => permission.replace(/_(VIEW|MANAGE)$/, ""))).size} areas</p></div></div>
            <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${member.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{member.isActive ? "Active" : "Deactivated"}</span><button disabled={workingId === member.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50" onClick={() => void resetMemberPassword(member)}><KeyRound size={14} /> Reset password</button><button className="inline-flex items-center gap-1.5 rounded-lg border border-[#e7d9f2] px-3 py-2 text-xs font-semibold text-[#6722a2] hover:bg-[#faf6fd]" onClick={() => setEditingMember(member)}><Settings2 size={14} /> Permissions</button><button disabled={workingId === member.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50" onClick={() => void toggleMember(member)}>{member.isActive ? <><UserX size={14} /> Deactivate</> : <><UserCheck size={14} /> Reactivate</>}</button></div>
          </li>)}</ul>
        )}
      </section>
      {showCreate && <CreateMemberDialog onClose={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); await loadMembers(); }} />}
      {editingMember && <MemberPermissionsDialog member={editingMember} onClose={() => setEditingMember(null)} onSaved={async () => { setEditingMember(null); await loadMembers(); }} />}
      {temporaryPassword && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4"><section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="temporary-password-title"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><KeyRound size={18} /></span><div><h2 className="text-lg font-bold" id="temporary-password-title">Temporary password created</h2><p className="mt-1 text-sm text-slate-500">Share this securely with {temporaryPassword.name}. Their existing sessions have been signed out. They should change this password in Settings after signing in.</p></div></div><code className="mt-5 block break-all rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold">{temporaryPassword.password}</code><div className="mt-5 flex justify-end gap-2"><button className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={() => { void navigator.clipboard.writeText(temporaryPassword.password).then(() => setCopiedPassword(true)); }}>{copiedPassword ? <Check size={16} /> : <Clipboard size={16} />}{copiedPassword ? "Copied" : "Copy password"}</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" onClick={() => setTemporaryPassword(null)}>Done</button></div></section></div>}
    </section>
  );
}

function MemberPermissionsDialog({ member, onClose, onSaved }: { member: TeamMember; onClose: () => void; onSaved: () => Promise<void> }) {
  // Ignore legacy/unknown values returned by older accounts so they cannot
  // make an otherwise valid permissions update fail server-side validation.
  const [permissions, setPermissions] = useState(() => new Set(member.permissions.filter((permission) => validPermissions.has(permission))));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function setModuleAccess(module: string, level: "VIEW" | "MANAGE", checked: boolean) {
    setPermissions((current) => {
      const next = new Set(current);
      const view = `${module}_VIEW`;
      const manage = `${module}_MANAGE`;
      if (level === "MANAGE") {
        if (checked) { next.add(view); next.add(manage); }
        else next.delete(manage);
      } else if (checked) next.add(view);
      else { next.delete(view); next.delete(manage); }
      return next;
    });
  }

  async function save() {
    setSaving(true); setError("");
    try {
      await requestApi(`/team/members/${member.id}`, { method: "PATCH", body: JSON.stringify({ permissions: [...permissions].filter((permission) => validPermissions.has(permission)) }) });
      await onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save permissions.");
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="member-permissions-title">
        <header className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#8a42c4]">Staff access</p><h2 className="mt-1 text-xl font-bold" id="member-permissions-title">Permissions for {member.displayName}</h2><p className="mt-1 text-sm text-slate-500">Admins always have full access. Staff permissions apply to both the pages and their API actions.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
        <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200">{accessModules.map((item) => <div key={item.key} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"><div><p className="text-sm font-semibold">{item.label}</p><p className="mt-0.5 text-xs text-slate-500">{item.description}</p></div><div className="flex items-center gap-4 text-xs font-medium"><label className="flex items-center gap-1.5"><input type="checkbox" checked={permissions.has(`${item.key}_VIEW`) || permissions.has(`${item.key}_MANAGE`)} onChange={(event) => setModuleAccess(item.key, "VIEW", event.target.checked)} /> View</label>{item.key !== "HOME" && <label className="flex items-center gap-1.5"><input type="checkbox" checked={permissions.has(`${item.key}_MANAGE`)} onChange={(event) => setModuleAccess(item.key, "MANAGE", event.target.checked)} /> Manage</label>}</div></div>)}</div>
        <p className="mt-3 text-xs leading-5 text-slate-500">Manage includes view access. Home and personal profile settings remain available to all staff; team administration and workspace-wide settings remain admin-only.</p>
        {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose}>Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save permissions"}</button></div>
      </section>
    </div>
  );
}

function CreateMemberDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const values = new FormData(event.currentTarget);
    try {
      await requestApi("/team/members", { method: "POST", body: JSON.stringify({ displayName: values.get("displayName"), email: values.get("email"), password: values.get("password") }) });
      await onCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create team account.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="create-member-title">
        <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold" id="create-member-title">Add team member</h2><p className="mt-1 text-sm text-slate-500">Create a staff login. Share the initial password with them securely.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
        <form className="mt-5 grid gap-3" onSubmit={submit}>
          <label className="block text-sm font-medium">Full name<input className="form-input" name="displayName" required minLength={2} maxLength={160} autoComplete="name" /></label>
          <label className="block text-sm font-medium">Work email<input className="form-input" name="email" type="email" required maxLength={320} autoComplete="email" /></label>
          <label className="block text-sm font-medium">Initial password<input className="form-input" name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password" /><span className="mt-1 block text-xs font-normal text-slate-500">Use at least 12 characters. The member can use this to sign in.</span></label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <div className="mt-2 flex justify-end gap-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Creating…" : "Create account"}</button></div>
        </form>
      </section>
    </div>
  );
}
