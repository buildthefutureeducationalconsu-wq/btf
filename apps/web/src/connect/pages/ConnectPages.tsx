import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { BadgeCheck, ContactRound, CreditCard, Plus, Radio, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { requestApi } from "../../lib/api.js";
import type { AdminCard, AdminStaff } from "../types.js";

type ConnectAnalytics = {
  totalInteractions: number;
  totalLeads: number;
  scansAndTaps: number;
  nfcTaps: number;
  qrScans: number;
  profileViews: number;
  byType: Record<string, number>;
  recentActivity: Array<{
    id: string;
    type: string;
    occurredAt: string;
    staffProfile: { fullName: string; jobTitle: string } | null;
    event: { name: string } | null;
    trackingLink: { source: string; card: { serialNumber: string | null } | null } | null;
  }>;
};

export function ConnectOverviewPage() {
  const [staff, setStaff] = useState<AdminStaff[]>([]);
  const [analytics, setAnalytics] = useState<ConnectAnalytics | null>(null);
  const [eventSummary, setEventSummary] = useState<{ total: number; qrLinks: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      requestApi<AdminStaff[]>("/connect/admin/staff"),
      requestApi<Array<{ campaignLinks: Array<{ id: string }> }>>("/connect/admin/events"),
      requestApi<ConnectAnalytics>("/connect/admin/analytics"),
    ])
      .then(([staffResult, eventResult, analyticsResult]) => {
        setStaff(staffResult);
        setAnalytics(analyticsResult);
        setEventSummary({ total: eventResult.length, qrLinks: eventResult.reduce((total, event) => total + event.campaignLinks.length, 0) });
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load workspace summary."))
      .finally(() => setLoading(false));
  }, []);

  const activeStaff = staff.filter((member) => member.isActive).length;
  const allCards = staff.flatMap((member) => member.cards);
  const activeCards = allCards.filter((card) => card.status === "ACTIVE").length;

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex rounded-full bg-[#f2e8fb] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#6722a2]">Global identity &amp; intake</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Connect</h1>
          <p className="mt-1 text-sm text-slate-500">Staff identity, NFC credentials, networking events, and advisory intake.</p>
        </div>
        <div className="flex gap-2">
          <Link className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold hover:bg-slate-50" to="/admin/connect/staff"><Users size={16} /> Manage staff</Link>
          <Link className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#f0a000] px-3.5 text-sm font-bold text-slate-950 hover:bg-[#e59300]" to="/admin/connect/cards"><Plus size={16} /> Manage cards</Link>
        </div>
      </header>

      {error && <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={<Users size={18} />} label="Active staff" value={loading ? "—" : String(activeStaff)} note={`${staff.length} total profiles`} />
        <MetricCard icon={<CreditCard size={18} />} label="Active cards" value={loading ? "—" : String(activeCards)} note={`${allCards.length} cards issued`} />
        <MetricCard icon={<Radio size={18} />} label="Card opens" value={analytics ? String(analytics.scansAndTaps) : "—"} note={analytics ? `${analytics.nfcTaps} NFC taps · ${analytics.qrScans} QR scans` : "Loading card activity"} />
        <MetricCard icon={<ContactRound size={18} />} label="Leads captured" value={analytics ? String(analytics.totalLeads) : "—"} note="Submitted through staff cards" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-[#efebe7] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-base font-bold">Workspace setup</h2><p className="mt-1 text-sm text-slate-500">The core Connect records currently in this workspace.</p></div>
            <span className="rounded-lg bg-[#f4eef9] p-2 text-[#6722a2]"><BadgeCheck size={18} /></span>
          </div>
          <div className="mt-5 space-y-3">
            <SetupRow label="Staff profiles" value={loading ? "Loading…" : `${staff.length} created`} complete={staff.length > 0} href="/admin/connect/staff" />
            <SetupRow label="NFC and QR cards" value={loading ? "Loading…" : `${allCards.length} issued`} complete={allCards.length > 0} href="/admin/connect/cards" />
            <SetupRow label="Events and campaigns" value={eventSummary ? `${eventSummary.total} events · ${eventSummary.qrLinks} QR links` : "Loading…"} complete={Boolean(eventSummary?.total)} href="/admin/connect/events" />
            <SetupRow label="Lead follow-up" value={analytics ? `${analytics.totalLeads} submissions` : "Loading…"} complete={Boolean(analytics?.totalLeads)} href="/admin/connect/leads" />
          </div>
        </section>
        <section className="rounded-2xl border border-[#efebe7] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-bold">Recent activity</h2><p className="mt-1 text-sm text-slate-500">Latest scans, views, contact actions, and lead submissions.</p></div><Link to="/admin/connect/analytics" className="text-xs font-semibold text-[#6722a2] hover:underline">Full analytics</Link></div>
          {analytics?.recentActivity.length ? <ul className="mt-4 divide-y divide-slate-100">{analytics.recentActivity.slice(0, 6).map((activity) => <li key={activity.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{activityLabel(activity.type, activity.trackingLink?.source)}</p><p className="mt-0.5 truncate text-xs text-slate-500">{activity.staffProfile?.fullName ?? "BTF Connect"}{activity.event ? ` · ${activity.event.name}` : ""}{activity.trackingLink?.source ? ` · ${activity.trackingLink.source}` : ""}</p></div><time className="shrink-0 text-[11px] text-slate-400">{formatActivityTime(activity.occurredAt)}</time></li>)}</ul> : <div className="mt-5 grid min-h-40 place-items-center rounded-xl bg-[#faf8fc] px-5 text-center"><div><span className="mx-auto grid size-10 place-items-center rounded-xl bg-[#f1e7fa] text-[#6722a2]"><Radio size={18} /></span><p className="mt-3 text-sm font-semibold text-slate-700">{loading ? "Loading activity…" : "No card activity yet"}</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">When someone taps or scans a BTF card, the interaction will appear here.</p></div></div>}
        </section>
      </div>
    </section>
  );
}

export function ConnectCardsPage() {
  const [staff, setStaff] = useState<AdminStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState("");

  async function loadCards() {
    setError("");
    try {
      setStaff(await requestApi<AdminStaff[]>("/connect/admin/staff"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load cards.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadCards(); }, []);

  async function issueCard(member: AdminStaff) {
    setWorkingId(member.id);
    setError("");
    try {
      await requestApi(`/connect/admin/staff/${member.id}/cards`, { method: "POST", body: JSON.stringify({}) });
      await loadCards();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not issue card.");
    } finally {
      setWorkingId("");
    }
  }

  async function toggleCard(card: AdminCard) {
    setWorkingId(card.id);
    setError("");
    try {
      await requestApi(`/connect/admin/cards/${card.id}/status`, { method: "PATCH", body: JSON.stringify({ status: card.status === "ACTIVE" ? "DISABLED" : "ACTIVE" }) });
      await loadCards();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update card.");
    } finally {
      setWorkingId("");
    }
  }

  const cardCount = staff.reduce((total, member) => total + member.cards.length, 0);

  return (
    <section className="py-7">
      <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Connect workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Cards</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Issue physical credentials and manage each card’s separate NFC and QR tracking links.</p></header>
      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      {loading ? <div className="mt-6 rounded-2xl bg-white p-6 text-sm text-slate-500">Loading cards…</div> : staff.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#d8c3e9] bg-white p-10 text-center"><CreditCard className="mx-auto text-[#6722a2]" size={28} /><h2 className="mt-3 font-bold">Add a staff profile to issue a card</h2><p className="mt-1 text-sm text-slate-500">Cards belong to a staff profile. Create the profile, then issue its NFC and QR credentials here.</p><Link className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" to="/admin/connect/staff"><Users size={15} /> Add staff profile</Link></div>
      ) : <>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9e0ef] bg-[#fbf8fd] px-4 py-3"><p className="text-sm text-slate-600"><strong className="text-slate-900">{cardCount}</strong> card{cardCount === 1 ? "" : "s"} issued across <strong className="text-slate-900">{staff.length}</strong> staff profile{staff.length === 1 ? "" : "s"}. Choose a staff member to issue a card.</p><Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6722a2] hover:underline" to="/admin/connect/staff"><Plus size={15} /> Add staff</Link></div>
        <div className="mt-5 space-y-5">{staff.map((member) => (
        <section key={member.id} className="rounded-2xl border border-[#efebe7] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{member.fullName}</h2><p className="text-sm text-slate-500">{member.jobTitle} · {member.cards.length} card{member.cards.length === 1 ? "" : "s"}{!member.isActive ? " · Profile inactive" : ""}</p></div>
            <button disabled={!member.isActive || workingId === member.id} onClick={() => void issueCard(member)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#d8c3e9] px-3.5 text-sm font-semibold text-[#6722a2] hover:bg-[#fbf8fd] disabled:opacity-50"><Plus size={15} /> {workingId === member.id ? "Issuing…" : member.cards.length ? "Issue another card" : "Issue card"}</button>
          </div>
          {member.cards.length > 0 && <div className="mt-4 space-y-4">{member.cards.map((card) => <div key={card.id} className="rounded-xl border border-slate-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{card.serialNumber ? `Card ${card.serialNumber}` : `Card ${card.id.slice(0, 8)}`}</p><div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${card.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{card.status}</span><button disabled={workingId === card.id} onClick={() => void toggleCard(card)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50">{card.status === "ACTIVE" ? "Deactivate" : "Reactivate"}</button></div></div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">{card.trackingLinks.map((link) => <div key={link.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-[#faf8fc] p-3"><QRCodeSVG value={link.url} size={76} level="M" includeMargin /><div className="min-w-0"><p className="flex items-center gap-1.5 text-xs font-bold text-[#6722a2]"><Radio size={14} /> {link.source} · {link.isActive && card.status === "ACTIVE" ? "Active" : "Inactive"}</p><a className="mt-1 block truncate text-xs text-slate-500 underline" href={link.url} target="_blank" rel="noreferrer">{link.url}</a><button className="mt-2 text-xs font-semibold text-slate-700 hover:text-[#6722a2]" onClick={() => void navigator.clipboard.writeText(link.url)}>Copy tracking link</button></div></div>)}</div>
          </div>)}</div>}
        </section>
      ))}</div></>}
    </section>
  );
}

export function ConnectPlaceholderPage({ title }: { title: "Analytics" }) {
  const [analytics, setAnalytics] = useState<ConnectAnalytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    requestApi<ConnectAnalytics>("/connect/admin/analytics")
      .then(setAnalytics)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load analytics."))
      .finally(() => setLoadingAnalytics(false));
  }, []);
  const actionCount = analytics ? ["CONTACT_DOWNLOAD", "WHATSAPP_CLICK", "CALL_CLICK", "EMAIL_CLICK", "BOOKING_CLICK"].reduce((sum, type) => sum + (analytics.byType[type] ?? 0), 0) : 0;
  return <section className="py-7">
    <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Connect workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Card opens, profile views, contact actions, and lead submissions recorded by BTF Connect.</p></header>
    {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard icon={<Radio size={18} />} label="NFC taps" value={analytics ? String(analytics.nfcTaps) : "—"} note="Card link opened via NFC" />
      <MetricCard icon={<Radio size={18} />} label="QR scans" value={analytics ? String(analytics.qrScans) : "—"} note="Card or campaign QR opened" />
      <MetricCard icon={<ContactRound size={18} />} label="Profile views" value={analytics ? String(analytics.profileViews) : "—"} note="Profile page loaded" />
      <MetricCard icon={<ContactRound size={18} />} label="Leads captured" value={analytics ? String(analytics.totalLeads) : "—"} note={`${actionCount} contact actions`} />
    </div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
      <section className="rounded-2xl border border-[#efebe7] bg-white p-5 sm:p-6"><h2 className="font-bold">Interaction breakdown</h2><p className="mt-1 text-sm text-slate-500">Recorded actions across all active and past cards.</p>
        <ul className="mt-4 divide-y divide-slate-100">{Object.entries(analytics?.byType ?? {}).sort((a, b) => b[1] - a[1]).map(([type, count]) => <li key={type} className="flex items-center justify-between gap-3 py-3"><span className="text-sm text-slate-700">{activityLabel(type)}</span><span className="rounded-full bg-[#f5effa] px-2.5 py-1 text-xs font-bold text-[#6722a2]">{count}</span></li>)}{loadingAnalytics && <li className="py-8 text-center text-sm text-slate-500">Loading interaction data…</li>}{analytics && Object.keys(analytics.byType).length === 0 && <li className="py-8 text-center text-sm text-slate-500">No card interactions recorded yet.</li>}</ul>
      </section>
      <section className="rounded-2xl border border-[#efebe7] bg-white p-5 sm:p-6"><h2 className="font-bold">Recent activity</h2><p className="mt-1 text-sm text-slate-500">The latest 12 tracked interactions.</p>
        <ul className="mt-4 divide-y divide-slate-100">{(analytics?.recentActivity ?? []).map((activity) => <li key={activity.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{activityLabel(activity.type, activity.trackingLink?.source)}</p><p className="mt-0.5 truncate text-xs text-slate-500">{activity.staffProfile?.fullName ?? "BTF Connect"}{activity.event ? ` · ${activity.event.name}` : ""}{activity.trackingLink?.source ? ` · ${activity.trackingLink.source}` : ""}</p></div><time className="shrink-0 text-[11px] text-slate-400">{formatActivityTime(activity.occurredAt)}</time></li>)}{loadingAnalytics && <li className="py-8 text-center text-sm text-slate-500">Loading recent activity…</li>}{analytics && analytics.recentActivity.length === 0 && <li className="py-8 text-center text-sm text-slate-500">No card activity recorded yet.</li>}</ul>
      </section>
    </div>
    {analytics && <p className="mt-4 text-xs text-slate-500">{analytics.totalInteractions} total tracked interactions. An NFC/QR open and a profile view are counted as separate steps.</p>}
  </section>;
}

function MetricCard({ icon, label, value, note, muted = false }: { icon: ReactNode; label: string; value: string; note: string; muted?: boolean }) {
  return <article className="rounded-2xl border border-[#efebe7] bg-white p-5"><div className="flex items-start justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><span className={`rounded-xl p-2 ${muted ? "bg-slate-100 text-slate-400" : "bg-[#f2e8fb] text-[#6722a2]"}`}>{icon}</span></div><p className={`mt-4 text-3xl font-bold ${muted ? "text-slate-400" : "text-slate-900"}`}>{value}</p><p className="mt-1 text-xs text-slate-500">{note}</p></article>;
}

function SetupRow({ label, value, complete, href }: { label: string; value: string; complete: boolean; href: string }) {
  return <Link to={href} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf8fc] px-4 py-3 hover:bg-[#f5effa]"><span className="flex items-center gap-3"><span className={`size-2 rounded-full ${complete ? "bg-emerald-500" : "bg-slate-300"}`} /><span className="text-sm font-semibold">{label}</span></span><span className="text-xs text-slate-500">{value}</span></Link>;
}

function activityLabel(type: string, source?: string): string {
  if (type === "LINK_OPEN") return source === "NFC" ? "NFC card tapped" : source === "QR" ? "QR code scanned" : "Tracking link opened";
  const labels: Record<string, string> = {
    PROFILE_VIEW: "Staff profile viewed",
    CONTACT_DOWNLOAD: "Contact saved",
    WHATSAPP_CLICK: "WhatsApp opened",
    CALL_CLICK: "Call button selected",
    EMAIL_CLICK: "Email button selected",
    BOOKING_CLICK: "Consultation booking opened",
    LEAD_SUBMITTED: "New lead captured",
  };
  return labels[type] ?? "Connect activity";
}

function formatActivityTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}
