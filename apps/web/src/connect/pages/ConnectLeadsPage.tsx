import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Mail, MessageSquareText, Phone, Search, X } from "lucide-react";
import { requestApi } from "../../lib/api.js";

type LeadStatus = "NEW" | "CONTACTED" | "BOOKED" | "CONVERTED" | "CLOSED";
type LeadInterest = "STUDY_ABROAD" | "TEACHER_TRAINING" | "SCHOOL_CONSULTING" | "EDTECH" | "CAREER_GUIDANCE" | "OTHER";
type Lead = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  interest: LeadInterest;
  message: string | null;
  status: LeadStatus;
  consentAt: string;
  privacyNoticeVersion: string;
  createdAt: string;
  staffProfile: { id: string; fullName: string; jobTitle: string } | null;
  event: { id: string; name: string; startsAt: string } | null;
  trackingLink: { id: string; source: string; card: { id: string; serialNumber: string | null } | null } | null;
};
type LeadResponse = { data: Lead[]; total: number; page: number; limit: number; pageCount: number };

const statuses: LeadStatus[] = ["NEW", "CONTACTED", "BOOKED", "CONVERTED", "CLOSED"];
const statusLabel: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  BOOKED: "Booked",
  CONVERTED: "Converted",
  CLOSED: "Closed",
};
const interestLabel: Record<LeadInterest, string> = {
  STUDY_ABROAD: "Study abroad",
  TEACHER_TRAINING: "Teacher training",
  SCHOOL_CONSULTING: "School consulting",
  EDTECH: "EdTech",
  CAREER_GUIDANCE: "Career guidance",
  OTHER: "Other inquiry",
};

export function ConnectLeadsPage() {
  const [status, setStatus] = useState<LeadStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<LeadResponse>({ data: [], total: 0, page: 1, limit: 25, pageCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState("");

  const loadLeads = useCallback(async () => {
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (status !== "ALL") params.set("status", status);
    if (search.trim()) params.set("search", search.trim());
    try {
      setResult(await requestApi<LeadResponse>(`/connect/admin/leads?${params.toString()}`));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load leads.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadLeads(), search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadLeads, search]);

  const selectedLead = useMemo(() => result.data.find((lead) => lead.id === selectedId) ?? null, [result.data, selectedId]);

  async function updateStatus(lead: Lead, nextStatus: LeadStatus) {
    if (lead.status === nextStatus) return;
    setSavingId(lead.id);
    setError("");
    try {
      await requestApi(`/connect/admin/leads/${lead.id}/status`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      await loadLeads();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update lead status.");
    } finally {
      setSavingId("");
    }
  }

  const startCount = result.total === 0 ? 0 : (result.page - 1) * result.limit + 1;
  const endCount = Math.min(result.page * result.limit, result.total);

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Connect workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Lead inbox</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Review enquiries submitted through staff profiles, NFC cards, and QR codes.</p></div>
        <div className="rounded-xl border border-[#eeeae6] bg-white px-4 py-2.5"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Matching leads</p><p className="text-xl font-bold">{loading ? "—" : result.total}</p></div>
      </header>

      <div className="mt-6 flex flex-wrap gap-3 rounded-2xl border border-[#efebe7] bg-white p-4">
        <label className="flex min-h-10 min-w-[230px] flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3"><Search size={16} className="text-slate-400" /><span className="sr-only">Search leads</span><input className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" placeholder="Search name, email, phone, or message" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">Status<select className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none focus:border-[#8a42c4]" value={status} onChange={(event) => { setStatus(event.target.value as LeadStatus | "ALL"); setPage(1); }}><option value="ALL">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{statusLabel[value]}</option>)}</select></label>
      </div>

      {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
        {loading ? <div className="p-8 text-sm text-slate-500">Loading leads…</div> : result.data.length === 0 ? (
          <div className="grid min-h-64 place-items-center px-6 text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><MessageSquareText size={20} /></span><h2 className="mt-3 font-semibold">No leads found</h2><p className="mt-1 text-sm text-slate-500">New card enquiries will appear here when someone submits the contact form.</p></div></div>
        ) : <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-[#fcfbfa] text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Lead</th><th className="px-4 py-3 font-semibold">Interest</th><th className="px-4 py-3 font-semibold">Source</th><th className="px-4 py-3 font-semibold">Received</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3" /></tr></thead>
              <tbody className="divide-y divide-slate-100">{result.data.map((lead) => <tr key={lead.id} className="hover:bg-[#fdfcfd]">
                <td className="px-5 py-4"><button className="text-left" onClick={() => setSelectedId(lead.id)}><span className="block font-semibold text-slate-900 hover:text-[#6722a2]">{lead.fullName}</span><span className="mt-1 block text-xs text-slate-500">{lead.email || lead.phone || "No contact method"}</span></button></td>
                <td className="px-4 py-4"><span className="rounded-full bg-[#f5effa] px-2.5 py-1 text-xs font-semibold text-[#6722a2]">{interestLabel[lead.interest]}</span></td>
                <td className="px-4 py-4"><span className="block text-xs font-medium text-slate-700">{sourceName(lead)}</span><span className="mt-1 block text-xs text-slate-500">{lead.staffProfile?.fullName ?? "Unattributed"}</span></td>
                <td className="px-4 py-4 text-xs text-slate-600">{formatDate(lead.createdAt)}</td>
                <td className="px-4 py-4"><StatusPill status={lead.status} /></td>
                <td className="px-4 py-4"><button className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#6722a2] hover:bg-[#f5effa]" onClick={() => setSelectedId(lead.id)}>View</button></td>
              </tr>)}</tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500"><span>Showing {startCount}–{endCount} of {result.total}</span><div className="flex items-center gap-2"><button aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"><ChevronLeft size={16} /></button><span>Page {result.page} of {Math.max(result.pageCount, 1)}</span><button aria-label="Next page" disabled={page >= result.pageCount || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"><ChevronRight size={16} /></button></div></footer>
        </>}
      </div>

      {selectedLead && <LeadDetails lead={selectedLead} saving={savingId === selectedLead.id} onClose={() => setSelectedId(null)} onStatusChange={(nextStatus) => void updateStatus(selectedLead, nextStatus)} />}
    </section>
  );
}

function LeadDetails({ lead, saving, onClose, onStatusChange }: { lead: Lead; saving: boolean; onClose: () => void; onStatusChange: (status: LeadStatus) => void }) {
  return <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="lead-details-title">
      <header className="flex items-start justify-between border-b border-slate-100 px-5 py-5 sm:px-7"><div><p className="text-xs font-bold uppercase tracking-wide text-[#8a42c4]">Lead details</p><h2 id="lead-details-title" className="mt-1 text-xl font-bold">{lead.fullName}</h2><p className="mt-1 text-xs text-slate-500">Received {formatDate(lead.createdAt)}</p></div><button aria-label="Close lead details" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
      <div className="space-y-6 px-5 py-6 sm:px-7">
        <label className="block text-xs font-semibold text-slate-500">Follow-up status<select className="form-input" value={lead.status} disabled={saving} onChange={(event) => onStatusChange(event.target.value as LeadStatus)}>{statuses.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}</select></label>
        <section><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Contact</h3><div className="mt-3 space-y-2">{lead.email && <a className="flex items-center gap-2 text-sm text-[#6722a2] hover:underline" href={`mailto:${lead.email}`}><Mail size={15} />{lead.email}</a>}{lead.phone && <a className="flex items-center gap-2 text-sm text-[#6722a2] hover:underline" href={`tel:${lead.phone}`}><Phone size={15} />{lead.phone}</a>}{!lead.email && !lead.phone && <p className="text-sm text-slate-500">No contact details provided.</p>}</div></section>
        {lead.message && <section><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Message</h3><p className="mt-2 whitespace-pre-wrap rounded-xl bg-[#faf8fc] p-4 text-sm leading-6 text-slate-700">{lead.message}</p></section>}
        <section><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Attribution</h3><dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-3 text-sm"><dt className="text-slate-500">Interest</dt><dd className="font-medium">{interestLabel[lead.interest]}</dd><dt className="text-slate-500">Staff member</dt><dd className="font-medium">{lead.staffProfile ? `${lead.staffProfile.fullName} · ${lead.staffProfile.jobTitle}` : "Not attributed"}</dd><dt className="text-slate-500">Event</dt><dd className="font-medium">{lead.event?.name ?? "No event"}</dd><dt className="text-slate-500">Card source</dt><dd className="font-medium">{sourceName(lead)}{lead.trackingLink?.card?.serialNumber ? ` · ${lead.trackingLink.card.serialNumber}` : ""}</dd></dl></section>
        <section className="border-t border-slate-100 pt-4"><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Consent record</h3><p className="mt-2 text-xs leading-5 text-slate-600">Consent recorded {formatDate(lead.consentAt)} under notice {lead.privacyNoticeVersion}.</p></section>
      </div>
    </section>
  </div>;
}

function StatusPill({ status }: { status: LeadStatus }) {
  const colors: Record<LeadStatus, string> = { NEW: "bg-amber-50 text-amber-700", CONTACTED: "bg-blue-50 text-blue-700", BOOKED: "bg-violet-50 text-violet-700", CONVERTED: "bg-emerald-50 text-emerald-700", CLOSED: "bg-slate-100 text-slate-600" };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${colors[status]}`}>{statusLabel[status]}</span>;
}

function sourceName(lead: Lead): string {
  if (lead.trackingLink?.source) return lead.trackingLink.source.replaceAll("_", " ");
  return "Direct inquiry";
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
