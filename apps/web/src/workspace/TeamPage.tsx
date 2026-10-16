import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, ShieldCheck, UserCheck, UserX, Users, X } from "lucide-react";
import { requestApi } from "../lib/api.js";

type TeamMember = { id: string; email: string; displayName: string; role: "STAFF"; isActive: boolean; createdAt: string };

export function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [workingId, setWorkingId] = useState("");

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

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Workspace access</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Team</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Create staff sign-ins and manage who can access shared BTF work.</p></div>
        <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]" onClick={() => setShowCreate(true)}><Plus size={17} /> Add team member</button>
      </header>

      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#efebe7] bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Team accounts</p><p className="mt-2 text-3xl font-bold">{loading ? "—" : members.length}</p><p className="mt-1 text-xs text-slate-500">{members.filter((member) => member.isActive).length} active</p></div>
        <div className="flex items-center gap-3 rounded-2xl border border-[#efebe7] bg-white p-5"><span className="grid size-10 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><ShieldCheck size={18} /></span><div><p className="text-sm font-semibold">Workspace roles</p><p className="mt-1 text-xs leading-5 text-slate-500">Admins manage Connect and team access. Staff can view assigned tasks and update their status.</p></div></div>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4"><span className="grid size-9 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><Users size={17} /></span><div><h2 className="font-bold">Members</h2><p className="text-xs text-slate-500">Accounts that can sign in to the workspace.</p></div></header>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading team…</p> : members.length === 0 ? <div className="grid min-h-48 place-items-center px-5 py-8 text-center"><div><Users className="mx-auto text-[#6722a2]" size={26} /><h3 className="mt-3 font-semibold">Your team starts here</h3><p className="mt-1 text-sm text-slate-500">Add the first staff account when you’re ready to assign shared work.</p></div></div> : (
          <ul className="divide-y divide-slate-100">{members.map((member) => <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold ${member.isActive ? "bg-[#f2e8fb] text-[#6722a2]" : "bg-slate-100 text-slate-400"}`}>{member.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span><div className="min-w-0"><p className="truncate text-sm font-semibold">{member.displayName}</p><p className="truncate text-xs text-slate-500">{member.email}</p></div></div>
            <div className="flex items-center gap-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${member.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{member.isActive ? "Active" : "Deactivated"}</span><button disabled={workingId === member.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50" onClick={() => void toggleMember(member)}>{member.isActive ? <><UserX size={14} /> Deactivate</> : <><UserCheck size={14} /> Reactivate</>}</button></div>
          </li>)}</ul>
        )}
      </section>
      {showCreate && <CreateMemberDialog onClose={() => setShowCreate(false)} onCreated={async () => { setShowCreate(false); await loadMembers(); }} />}
    </section>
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
