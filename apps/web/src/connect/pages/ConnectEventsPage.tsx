import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Copy, MapPin, Plus, QrCode, Users, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { requestApi } from "../../lib/api.js";
import type { AdminStaff } from "../types.js";

type EventStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
type EventStaff = Pick<AdminStaff, "id" | "fullName" | "jobTitle" | "isActive">;
type CampaignLink = { id: string; isActive: boolean; url: string; staffProfile: Pick<AdminStaff, "id" | "fullName" | "jobTitle" | "isActive"> | null };
type ConnectEvent = {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  status: EventStatus;
  staff: EventStaff[];
  campaignLinks: CampaignLink[];
  _count: { interactions: number; leads: number };
};

const statuses: EventStatus[] = ["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"];
const statusNames: Record<EventStatus, string> = { PLANNED: "Planned", ACTIVE: "Active", COMPLETED: "Completed", CANCELLED: "Cancelled" };

export function ConnectEventsPage() {
  const [events, setEvents] = useState<ConnectEvent[]>([]);
  const [staff, setStaff] = useState<EventStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ConnectEvent | null | "new">(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setError("");
    try {
      const [eventResult, staffResult] = await Promise.all([
        requestApi<ConnectEvent[]>("/connect/admin/events"),
        requestApi<AdminStaff[]>("/connect/admin/staff"),
      ]);
      setEvents(eventResult);
      setStaff(staffResult.map(({ id, fullName, jobTitle, isActive }) => ({ id, fullName, jobTitle, isActive })));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load Connect events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function saveEvent(payload: EventFormPayload) {
    setSaving(true);
    setError("");
    try {
      if (editing === "new") {
        await requestApi("/connect/admin/events", { method: "POST", body: JSON.stringify(payload) });
      } else if (editing) {
        await requestApi(`/connect/admin/events/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      }
      setEditing(null);
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save event.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(event: ConnectEvent, status: EventStatus) {
    setError("");
    try {
      await requestApi(`/connect/admin/events/${event.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update event status.");
    }
  }

  const upcoming = events.filter((event) => event.status === "ACTIVE" || (event.status === "PLANNED" && new Date(event.startsAt).getTime() >= Date.now())).length;

  return (
    <section className="py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Connect workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Events</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Create seminars and fairs, assign staff, and give each staff member a separate event QR campaign link.</p></div>
        <div className="flex items-center gap-2"><span className="rounded-xl border border-[#eeeae6] bg-white px-3.5 py-2 text-xs text-slate-600">{loading ? "—" : `${upcoming} upcoming`}</span><button onClick={() => setEditing("new")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#f0a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]"><Plus size={16} /> Create event</button></div>
      </header>

      {error && !editing && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
      {loading ? <div className="mt-6 rounded-2xl border border-[#efebe7] bg-white p-7 text-sm text-slate-500">Loading events…</div> : events.length === 0 ? (
        <div className="mt-6 grid min-h-64 place-items-center rounded-2xl border border-dashed border-[#d8c3e9] bg-white px-6 text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]"><CalendarDays size={20} /></span><h2 className="mt-3 font-semibold">No events created yet</h2><p className="mt-1 max-w-md text-sm leading-5 text-slate-500">Create the seminar or fair, choose the staff attending, and Connect will create trackable QR links for each person.</p><button onClick={() => setEditing("new")} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white"><Plus size={15} /> Create your first event</button></div></div>
      ) : <div className="mt-6 space-y-4">{events.map((event) => <EventCard key={event.id} event={event} onEdit={() => setEditing(event)} onStatus={(status) => void changeStatus(event, status)} />)}</div>}

      {editing && <EventDialog event={editing === "new" ? null : editing} staff={staff} saving={saving} error={error} onClose={() => { setEditing(null); setError(""); }} onSave={(payload) => void saveEvent(payload)} />}
    </section>
  );
}

type EventFormPayload = { name: string; description?: string | null; location?: string | null; startsAt: string; endsAt?: string | null; staffProfileIds: string[] };

function EventDialog({ event, staff, saving, error, onClose, onSave }: { event: ConnectEvent | null; staff: EventStaff[]; saving: boolean; error: string; onClose: () => void; onSave: (payload: EventFormPayload) => void }) {
  const [selectedStaff, setSelectedStaff] = useState<string[]>(event?.staff.map((member) => member.id) ?? []);

  function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const values = new FormData(formEvent.currentTarget);
    const startsAt = String(values.get("startsAt") ?? "");
    const endsAt = String(values.get("endsAt") ?? "");
    onSave({
      name: String(values.get("name") ?? "").trim(),
      description: String(values.get("description") ?? "").trim() || (event ? null : undefined),
      location: String(values.get("location") ?? "").trim() || (event ? null : undefined),
      startsAt: new Date(startsAt).toISOString(),
      ...(endsAt ? { endsAt: new Date(endsAt).toISOString() } : event ? { endsAt: null } : {}),
      staffProfileIds: selectedStaff,
    });
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
    <section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="event-dialog-title">
      <header className="flex items-start justify-between gap-4"><div><h2 id="event-dialog-title" className="text-xl font-bold">{event ? "Edit event" : "Create event"}</h2><p className="mt-1 text-sm text-slate-500">Assigned staff receive individual QR links tied to this event.</p></div><button aria-label="Close dialog" disabled={saving} className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <label className="text-sm font-medium sm:col-span-2">Event name<input className="form-input" name="name" defaultValue={event?.name ?? ""} required minLength={2} maxLength={200} placeholder="BTF Education Seminar" /></label>
        <label className="text-sm font-medium">Starts<input className="form-input" name="startsAt" type="datetime-local" defaultValue={event ? toLocalDateTime(event.startsAt) : ""} required /></label>
        <label className="text-sm font-medium">Ends (optional)<input className="form-input" name="endsAt" type="datetime-local" defaultValue={event?.endsAt ? toLocalDateTime(event.endsAt) : ""} /></label>
        <label className="text-sm font-medium sm:col-span-2">Location<input className="form-input" name="location" defaultValue={event?.location ?? ""} maxLength={300} placeholder="Accra City Hall & Online" /></label>
        <label className="text-sm font-medium sm:col-span-2">Description<textarea className="form-input min-h-20 resize-y" name="description" defaultValue={event?.description ?? ""} maxLength={1000} /></label>
        <fieldset className="sm:col-span-2"><legend className="text-sm font-semibold">Assign active staff</legend><p className="mt-1 text-xs text-slate-500">Each selected person gets their own event QR. Their regular card links stay unchanged.</p><div className="mt-3 grid max-h-48 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
          {staff.filter((member) => member.isActive || selectedStaff.includes(member.id)).length === 0 ? <p className="p-2 text-sm text-slate-500">Create active staff profiles before assigning event QR links.</p> : staff.filter((member) => member.isActive || selectedStaff.includes(member.id)).map((member) => <label key={member.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50"><input type="checkbox" className="size-4 accent-[#6722a2]" checked={selectedStaff.includes(member.id)} onChange={(changeEvent) => setSelectedStaff((current) => changeEvent.target.checked ? [...current, member.id] : current.filter((id) => id !== member.id))} /><span><span className="block text-sm font-medium">{member.fullName}{!member.isActive && <span className="ml-2 text-xs font-normal text-slate-400">Inactive</span>}</span><span className="block text-xs text-slate-500">{member.jobTitle}</span></span></label>)}
        </div></fieldset>
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold">Cancel</button><button disabled={saving} className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving…" : event ? "Save changes" : "Create event"}</button></div>
      </form>
    </section>
  </div>;
}

function EventCard({ event, onEdit, onStatus }: { event: ConnectEvent; onEdit: () => void; onStatus: (status: EventStatus) => void }) {
  const effectiveLinks = event.campaignLinks.filter((link) => link.isActive && link.staffProfile?.isActive !== false && event.status !== "CANCELLED");
  return <article className="rounded-2xl border border-[#efebe7] bg-white p-5 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-start gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#f3e9fb] text-[#6722a2]"><CalendarDays size={20} /></span><div className="min-w-0"><h2 className="text-lg font-bold">{event.name}</h2><p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500"><span>{formatDate(event.startsAt)}{event.endsAt ? ` – ${formatDate(event.endsAt)}` : ""}</span>{event.location && <span className="inline-flex items-center gap-1"><MapPin size={13} />{event.location}</span>}</p>{event.description && <p className="mt-2 max-w-3xl text-sm leading-5 text-slate-600">{event.description}</p>}</div></div>
      <div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${event.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : event.status === "CANCELLED" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{statusNames[event.status]}</span><button className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50" onClick={onEdit}>Edit</button></div>
    </header>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><div className="flex flex-wrap gap-4 text-xs text-slate-500"><span className="inline-flex items-center gap-1.5"><Users size={14} /> {event.staff.length} assigned</span><span>{event._count.interactions} interactions</span><span>{event._count.leads} leads</span><span className="inline-flex items-center gap-1.5"><QrCode size={14} /> {effectiveLinks.length} active event QR{effectiveLinks.length === 1 ? "" : "s"}</span></div><label className="flex items-center gap-2 text-xs text-slate-500">Status<select className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800" value={event.status} onChange={(changeEvent) => onStatus(changeEvent.target.value as EventStatus)}>{statuses.map((status) => <option key={status} value={status}>{statusNames[status]}</option>)}</select></label></div>
    {event.campaignLinks.length > 0 && <div className="mt-4 grid gap-3 md:grid-cols-2">{event.campaignLinks.map((link) => { const active = link.isActive && link.staffProfile?.isActive !== false && event.status !== "CANCELLED"; return <div key={link.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-[#faf8fc] p-3"><QRCodeSVG value={link.url} size={76} level="M" includeMargin /><div className="min-w-0"><p className="truncate text-sm font-semibold">{link.staffProfile?.fullName ?? "Event QR"}</p><p className="text-xs text-slate-500">{active ? "Event QR active" : "Inactive"}</p><a className="mt-1 block truncate text-xs text-[#6722a2] underline" href={link.url} target="_blank" rel="noreferrer">{link.url}</a><button className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#6722a2]" onClick={() => void navigator.clipboard.writeText(link.url)}><Copy size={12} /> Copy link</button></div></div>; })}</div>}
    {event.staff.length > 0 && <p className="mt-4 text-xs text-slate-500">Assigned: {event.staff.map((member) => member.fullName).join(", ")}</p>}
  </article>;
}

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
