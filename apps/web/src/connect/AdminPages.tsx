import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import { BadgePlus, Copy, LogOut, Plus, Radio, ShieldCheck, UserRound, X } from "lucide-react";

const apiBase = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3010/api/v1";

type AdminUser = { id: string; email: string; displayName: string; role: "ADMIN" | "STAFF" };
type AdminCardLink = { id: string; source: "NFC" | "QR"; isActive: boolean; url: string };
type AdminCard = {
  id: string;
  serialNumber: string | null;
  status: "ACTIVE" | "DISABLED" | "LOST" | "REPLACED";
  trackingLinks: AdminCardLink[];
};
type AdminStaff = {
  id: string;
  fullName: string;
  jobTitle: string;
  bio: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  isActive: boolean;
  cards: AdminCard[];
};

async function requestApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
    throw Object.assign(new Error(message ?? `Request failed (${response.status}).`), { status: response.status });
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function useAdminSession() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    requestApi<{ user: AdminUser }>("/auth/me")
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch(() => {
        if (active) navigate("/admin/login", { replace: true });
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  return { user, checking };
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const values = new FormData(event.currentTarget);
    try {
      await requestApi<{ user: AdminUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: values.get("email"), password: values.get("password") }),
      });
      navigate("/admin/staff", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f3f8] px-5 py-10 text-slate-900">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-[0_18px_60px_rgba(42,20,61,0.10)] sm:p-9">
        <BrandMark />
        <div className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8a42c4]">BTF Connect admin</p>
          <h1 className="mt-2 text-2xl font-bold">Sign in to manage staff cards</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Use the admin account created for this BTF workspace.</p>
        </div>
        <form className="mt-6 space-y-4" onSubmit={signIn}>
          <label className="block text-sm font-medium">
            Email
            <input className="form-input" name="email" type="email" autoComplete="username" required />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input className="form-input" name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && <p className="text-sm font-medium text-red-700" role="alert">{error}</p>}
          <button className="min-h-12 w-full rounded-xl bg-[#6722a2] px-4 text-sm font-bold text-white transition hover:bg-[#541985] disabled:opacity-60" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={15} /> Admin-only access. Sessions expire after seven days.</p>
      </section>
    </main>
  );
}

export function AdminStaffPage() {
  const navigate = useNavigate();
  const { user, checking } = useAdminSession();
  const [staff, setStaff] = useState<AdminStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);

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
    if (user) void loadStaff();
  }, [user, loadStaff]);

  async function signOut() {
    await requestApi<void>("/auth/logout", { method: "POST" }).catch(() => undefined);
    navigate("/admin/login", { replace: true });
  }

  if (checking || !user) return <AdminStatus message="Checking admin access…" />;

  return (
    <div className="min-h-screen bg-[#f5f3f7] text-slate-900 md:flex">
      <aside className="flex w-full shrink-0 flex-col bg-[#201b25] p-5 text-white md:min-h-screen md:w-64 md:p-6">
        <BrandMark dark />
        <p className="mt-9 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">Workspace</p>
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#6722a2] px-3 py-3 text-sm font-semibold">
          <UserRound size={17} /> Staff &amp; Cards
        </div>
        <div className="mt-auto hidden border-t border-white/10 pt-5 md:block">
          <p className="truncate text-sm font-semibold">{user.displayName}</p>
          <p className="truncate text-xs text-white/55">{user.email}</p>
        </div>
        <button className="mt-4 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white md:mt-2" onClick={signOut}>
          <LogOut size={16} /> Sign out
        </button>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-7 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Connect setup</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">Staff &amp; cards</h1>
              <p className="mt-2 max-w-xl text-sm text-slate-500">Manage public staff profiles and issue unique NFC and QR links.</p>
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
              {staff.map((person) => (
                <StaffCard key={person.id} person={person} onRefresh={loadStaff} />
              ))}
            </div>
          )}
        </div>
      </main>

      {showCreate && (
        <CreateStaffDialog
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            setShowCreate(false);
            await loadStaff();
          }}
        />
      )}
    </div>
  );
}

function StaffCard({ person, onRefresh }: { person: AdminStaff; onRefresh: () => Promise<void> }) {
  const [issuing, setIssuing] = useState(false);
  const [message, setMessage] = useState("");

  async function issueCard() {
    setIssuing(true);
    setMessage("");
    try {
      await requestApi(`/connect/admin/staff/${person.id}/cards`, { method: "POST", body: JSON.stringify({}) });
      await onRefresh();
      setMessage("Card issued. Program the NFC link and print the QR link shown below.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not issue card.");
    } finally {
      setIssuing(false);
    }
  }

  async function toggleProfile() {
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
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">Physical cards</h3>
            <p className="text-xs text-slate-500">Each card gets separate NFC and QR tracking links.</p>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-lg border border-[#d8c3e9] px-3 py-2 text-xs font-bold text-[#6722a2] hover:bg-[#fbf8fd] disabled:opacity-50"
            disabled={!person.isActive || issuing}
            onClick={issueCard}
          >
            <Plus size={14} /> {issuing ? "Issuing…" : "Issue card"}
          </button>
        </div>
        {person.cards.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">No card issued yet.</p>
        ) : (
          <div className="space-y-4">
            {person.cards.map((card) => (
              <div className="rounded-xl border border-slate-100 p-4" key={card.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">{card.serialNumber ? `Card ${card.serialNumber}` : `Card ${card.id.slice(0, 8)}`}</p>
                  <button
                    className={`rounded-md px-2 py-1 text-xs font-semibold ${card.status === "ACTIVE" ? "text-red-700 hover:bg-red-50" : "text-emerald-700 hover:bg-emerald-50"}`}
                    onClick={async () => {
                      await requestApi(`/connect/admin/cards/${card.id}/status`, {
                        method: "PATCH",
                        body: JSON.stringify({ status: card.status === "ACTIVE" ? "DISABLED" : "ACTIVE" }),
                      }).then(onRefresh).catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Could not update card."));
                    }}
                  >
                    {card.status === "ACTIVE" ? "Deactivate card" : "Reactivate card"}
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {card.trackingLinks.map((item) => (
                    <div className="flex items-center gap-3 rounded-lg bg-[#faf8fc] p-3" key={item.id}>
                      <QRCodeSVG value={item.url} size={72} level="M" includeMargin />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-[#6722a2]">
                          {item.source === "NFC" ? <Radio size={14} /> : <span className="grid size-3 place-items-center text-[10px]">▦</span>}
                          {item.source} {item.isActive && card.status === "ACTIVE" ? "· Active" : "· Inactive"}
                        </p>
                        <a className="mt-1 block truncate text-xs text-slate-500 underline decoration-slate-300 underline-offset-2" href={item.url} target="_blank" rel="noreferrer">{item.url}</a>
                        <button className="mt-2 inline-flex items-center gap-1 text-xs font-semibold" onClick={() => void navigator.clipboard.writeText(item.url)}>
                          <Copy size={12} /> Copy link
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function CreateStaffDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => Promise<void> }) {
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
      await requestApi("/connect/admin/staff", { method: "POST", body: JSON.stringify(body) });
      await onCreated();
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
          <label className="block text-sm font-medium">Phone<input className="form-input" name="phone" type="tel" maxLength={40} /></label>
          <label className="block text-sm font-medium">WhatsApp<input className="form-input" name="whatsapp" type="tel" maxLength={40} /></label>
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

function BrandMark({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${dark ? "text-white" : "text-slate-900"}`}>
      <span className="grid size-11 place-items-center rounded-2xl bg-[#6722a2] text-xs font-black text-white">BTF</span>
      <span>
        <span className="block text-sm font-bold">BTF Connect</span>
        <span className={`block text-xs ${dark ? "text-white/55" : "text-slate-500"}`}>Staff &amp; cards</span>
      </span>
    </div>
  );
}

function AdminStatus({ message }: { message: string }) {
  return <main className="grid min-h-screen place-items-center bg-[#f6f3f8] text-sm text-slate-500">{message}</main>;
}
