import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BadgePlus, Check, Copy, CreditCard, Plus, Radio, X } from "lucide-react";
import { useSearchParams } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import { requestApi } from "../lib/api.js";
import type { AdminCard, AdminStaff } from "./types.js";
export function ConnectStaffPage() {
  const [searchParams] = useSearchParams();
  const [staff, setStaff] = useState<AdminStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [issuedCard, setIssuedCard] = useState<{ staffName: string; card: AdminCard } | null>(null);

  const loadStaff = useCallback(async () => {
    setError("");
    try {
      setStaff(await requestApi<AdminStaff[]>("/connect/admin/staff"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load staff profiles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const query = searchParams.get("q")?.trim().toLocaleLowerCase() ?? "";
  const filteredStaff = staff.filter((person) => !query || [person.fullName, person.jobTitle, person.email, person.phone].some((value) => value?.toLocaleLowerCase().includes(query)));

  return (
    <section className="py-7 text-slate-900">
      <div className="mx-auto max-w-6xl">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Connect workspace</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">Staff</h1>
              <p className="mt-2 max-w-xl text-sm text-slate-500">Manage team profiles. Issue and manage their NFC and QR cards from the Cards tab.</p>
            </div>
            <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]" onClick={() => setShowCreate(true)}>
              <Plus size={17} /> Add staff
            </button>
          </header>

          {error && <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
          {loading ? (
            <div className="mt-8 rounded-2xl bg-white p-7 text-sm text-slate-500">Loading staff…</div>
          ) : staff.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-[#cbb9d9] bg-white p-10 text-center">
              <BadgePlus className="mx-auto text-[#6722a2]" size={30} />
              <h2 className="mt-3 font-bold">Add the first staff profile</h2>
              <p className="mt-1 text-sm text-slate-500">You can create the public profile now and issue an NFC/QR card after.</p>
            </div>
          ) : (
            <div className="mt-8 space-y-5">
              {filteredStaff.length === 0 && query ? <p className="rounded-xl bg-white p-5 text-sm text-slate-500">No staff match “{searchParams.get("q")}”.</p> : filteredStaff.map((person) => (
                <StaffCard key={person.id} person={person} onRefresh={loadStaff} />
              ))}
            </div>
          )}
      </div>

      {showCreate && (
        <CreateStaffDialog
          onClose={() => setShowCreate(false)}
          onCreated={async (createdStaff) => {
            setShowCreate(false);
            const firstCard = createdStaff.cards[0];
            if (firstCard) setIssuedCard({ staffName: createdStaff.fullName, card: firstCard });
            await loadStaff();
          }}
        />
      )}
      {issuedCard && <CardReadyDialog staffName={issuedCard.staffName} card={issuedCard.card} onClose={() => setIssuedCard(null)} />}
    </section>
  );
}

function StaffCard({ person, onRefresh }: { person: AdminStaff; onRefresh: () => Promise<void> }) {
  const [message, setMessage] = useState("");

  async function toggleProfile() {
    setMessage("");
    try {
      await requestApi(`/connect/admin/staff/${person.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !person.isActive }),
      });
      await onRefresh();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not update the profile.");
    }
  }

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-full bg-[#f0e7f8] text-sm font-bold text-[#6722a2]">
            {person.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}
          </div>
          <div>
            <h2 className="font-bold">{person.fullName}</h2>
            <p className="text-sm text-slate-500">{person.jobTitle}</p>
            <p className="mt-1 text-xs text-slate-400">{person.email || person.phone || "No contact details"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${person.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
            {person.isActive ? "Active" : "Inactive"}
          </span>
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50" onClick={toggleProfile}>
            {person.isActive ? "Deactivate" : "Reactivate"}
          </button>
        </div>
      </div>

      {message && <p className="mt-4 text-xs text-[#6722a2]" role="status">{message}</p>}
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="inline-flex items-center gap-2 text-sm text-slate-500"><CreditCard size={16} /> {person.cards.length} card{person.cards.length === 1 ? "" : "s"} issued</span>
        <a href="/admin/connect/cards" className="text-sm font-semibold text-[#6722a2] hover:underline">Manage cards</a>
      </div>
    </article>
  );
}

function CreateStaffDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (staff: AdminStaff) => Promise<void> }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const values = new FormData(event.currentTarget);
    const body = Object.fromEntries(values.entries());
    for (const key of ["bio", "email", "phone", "whatsapp", "photoUrl"]) {
      if (!body[key]) delete body[key];
    }
    try {
      const createdStaff = await requestApi<AdminStaff>("/connect/admin/staff", { method: "POST", body: JSON.stringify(body) });
      await onCreated(createdStaff);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create staff profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="create-staff-title">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold" id="create-staff-title">Add staff profile</h2>
            <p className="mt-1 text-sm text-slate-500">This information will be visible on the public card page.</p>
          </div>
          <button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button>
        </header>
        <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
          <label className="block text-sm font-medium">Full name<input className="form-input" name="fullName" required maxLength={160} /></label>
          <label className="block text-sm font-medium">Job title<input className="form-input" name="jobTitle" required maxLength={160} /></label>
          <label className="block text-sm font-medium">Email<input className="form-input" name="email" type="email" maxLength={320} /></label>
          <label className="block text-sm font-medium">Phone<input className="form-input" name="phone" type="tel" maxLength={40} placeholder="Work or mobile number" /></label>
          <label className="block text-sm font-medium">WhatsApp number<input className="form-input" name="whatsapp" type="tel" maxLength={40} placeholder="Can be different from phone" /></label>
          <label className="block text-sm font-medium">Photo URL<input className="form-input" name="photoUrl" type="url" maxLength={1000} /></label>
          <label className="block text-sm font-medium sm:col-span-2">Short bio<textarea className="form-input min-h-24 resize-y" name="bio" maxLength={800} /></label>
          {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
          <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
            <button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button>
            <button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving…" : "Create profile"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CardReadyDialog({ staffName, card, onClose }: { staffName: string; card: AdminCard; onClose: () => void }) {
  const [copied, setCopied] = useState<"NFC" | "QR" | null>(null);

  async function copyLink(source: "NFC" | "QR", url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(source);
      window.setTimeout(() => setCopied((current) => current === source ? null : current), 1800);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="card-ready-title">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700"><Check size={14} /> Profile and card ready</p>
            <h2 className="mt-2 text-xl font-bold" id="card-ready-title">{staffName}’s card links</h2>
            <p className="mt-1 text-sm text-slate-500">Each link is unique and attributed to this staff member. Write the NFC link to the chip and use the QR image for the back of the card.</p>
          </div>
          <button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button>
        </header>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {card.trackingLinks.map((link) => (
            <article key={link.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-100 bg-[#faf8fc] p-3">
              <QRCodeSVG value={link.url} size={88} level="M" includeMargin />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#6722a2]"><Radio size={14} /> {link.source} link</p>
                <p className="mt-1 break-all text-xs text-slate-600">{link.url}</p>
                <button className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#6722a2]" onClick={() => void copyLink(link.source, link.url)} type="button">
                  {copied === link.source ? <Check size={13} /> : <Copy size={13} />}{copied === link.source ? "Copied" : "Copy link"}
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-5 flex justify-end">
          <button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white" onClick={onClose} type="button">Done</button>
        </div>
      </section>
    </div>
  );
}
