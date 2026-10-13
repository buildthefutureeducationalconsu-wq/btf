import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Download,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Radio,
  Send,
} from "lucide-react";
import { z } from "zod";
import { BtfLogo } from "../components/BtfLogo.js";

const apiBase = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3010/api/v1";
const scheduleUrl = "https://www.btfeducationalconsult.com/schedule";

const leadSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your name.").max(160),
    email: z.string().trim().email("Enter a valid email.").max(320).or(z.literal("")),
    phone: z.string().trim().max(40),
    interest: z.enum([
      "STUDY_ABROAD",
      "TEACHER_TRAINING",
      "SCHOOL_CONSULTING",
      "EDTECH",
      "CAREER_GUIDANCE",
      "OTHER",
    ]),
    message: z.string().trim().max(1000),
    consent: z.literal(true, { error: "Please agree to be contacted by BTF." }),
  })
  .refine((value) => value.email || value.phone, {
    message: "Add an email address or phone number so BTF can reach you.",
    path: ["phone"],
  });

type LeadForm = z.infer<typeof leadSchema>;
type InteractionType =
  | "PROFILE_VIEW"
  | "CONTACT_DOWNLOAD"
  | "WHATSAPP_CLICK"
  | "CALL_CLICK"
  | "EMAIL_CLICK"
  | "BOOKING_CLICK";

type PublicProfile = {
  slug: string;
  fullName: string;
  jobTitle: string;
  bio: string | null;
  photoUrl: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
};

type PublicLink = {
  source: "NFC" | "QR" | "BANNER_QR" | "HANDOUT_QR" | "OTHER";
  event: { id: string; name: string; startsAt: string; location: string | null } | null;
  profile: PublicProfile | null;
};

const linkRequests = new Map<string, Promise<PublicLink>>();

function loadLink(token: string): Promise<PublicLink> {
  const existing = linkRequests.get(token);
  if (existing) return existing;

  const request = fetch(`${apiBase}/connect/links/${encodeURIComponent(token)}`).then(async (response) => {
    if (!response.ok) throw new Error(response.status === 404 ? "This card link is unavailable." : "Could not load this profile.");
    return (await response.json()) as PublicLink;
  });
  linkRequests.set(token, request);
  return request;
}

function track(token: string, type: InteractionType): void {
  void fetch(`${apiBase}/connect/links/${encodeURIComponent(token)}/interactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type }),
    keepalive: true,
  }).catch(() => undefined);
}

function escapeVCard(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,");
}

function whatsappDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 && digits.startsWith("0") ? `233${digits.slice(1)}` : digits;
}

function saveContact(profile: PublicProfile): void {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVCard(profile.fullName)}`,
    `ORG:${escapeVCard("Build the Future Educational Consult")}`,
    `TITLE:${escapeVCard(profile.jobTitle)}`,
    ...(profile.phone ? [`TEL;TYPE=WORK,VOICE:${profile.phone}`] : []),
    ...(profile.email ? [`EMAIL;TYPE=WORK:${profile.email}`] : []),
    ...(profile.whatsapp ? [`URL:https://wa.me/${whatsappDigits(profile.whatsapp)}`] : []),
    "URL:https://www.btfeducationalconsult.com/",
    "END:VCARD",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/vcard;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${profile.slug}.vcf`;
  link.click();
  URL.revokeObjectURL(url);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function PublicCardPage() {
  const { token = "" } = useParams<{ token: string }>();
  const [link, setLink] = useState<PublicLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const viewTracked = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    loadLink(token)
      .then((data) => {
        if (!active) return;
        setLink(data);
        if (!viewTracked.current) {
          viewTracked.current = true;
          track(token, "PROFILE_VIEW");
        }
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Could not load this profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!link) return;
    setFormError("");
    const formData = new FormData(event.currentTarget);
    const parsed = leadSchema.safeParse({
      fullName: formData.get("fullName"),
      email: formData.get("email") || "",
      phone: formData.get("phone") || "",
      interest: formData.get("interest"),
      message: formData.get("message") || "",
      consent: formData.get("consent") === "on",
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${apiBase}/connect/links/${encodeURIComponent(token)}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data satisfies LeadForm),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
        const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
        throw new Error(message ?? "We couldn't send your request. Please try again.");
      }
      setSubmitted(true);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "We couldn't send your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <StatusScreen title="Loading BTF Connect…" />;
  if (loadError || !link) return <StatusScreen title={loadError || "This card link is unavailable."} />;

  const profile = link.profile;
  const whatsappNumber = profile?.whatsapp ? whatsappDigits(profile.whatsapp) : undefined;
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hello ${profile?.fullName}, I connected with you through BTF.`)}`
    : null;

  return (
    <main className="public-card-page min-h-screen px-5 pb-24 pt-5 text-[#211c24] sm:px-8 sm:pt-7 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex items-center justify-between border-b border-[#e8e2dc] pb-4">
          <a className="flex items-center gap-3" href="https://www.btfeducationalconsult.com/" aria-label="Build the Future Educational Consult home">
            <BtfLogo className="h-10 w-[138px] object-contain" />
            <span className="hidden border-l border-[#ded6cf] pl-3 text-[11px] leading-4 text-[#716b73] sm:block">
              <span className="block font-semibold uppercase tracking-[0.12em] text-[#29232b]">Build the Future</span>
              Educational Consult
            </span>
          </a>
          <div className="flex items-center gap-3 text-xs text-[#716b73]">
            {link.event && <span className="hidden items-center gap-1.5 sm:inline-flex"><CalendarDays size={14} /> {link.event.name}</span>}
            <span className="inline-flex items-center gap-1.5"><BadgeCheck size={15} className="text-[#6722a2]" /> BTF staff</span>
          </div>
        </header>

        <section className="public-card-grid mt-7 overflow-hidden rounded-[1.6rem] border border-[#e9e3dd] bg-[#fffefa]">
          <div className="public-profile-side relative flex flex-col justify-between bg-[#f1ede7]">
            <div className="public-portrait relative overflow-hidden bg-[#ded6cf]">
              <div className="absolute inset-0 grid place-items-center bg-[#e8e0ea] text-[#6722a2]">
                <span className="font-heading text-7xl font-medium tracking-[-0.08em]">{profile ? initials(profile.fullName) : "BTF"}</span>
              </div>
              {profile?.photoUrl && <img className="absolute inset-0 size-full object-cover" src={profile.photoUrl} alt={profile.fullName} onError={(event) => event.currentTarget.classList.add("hidden")} />}
              <div className="absolute inset-0 bg-gradient-to-t from-[#161119]/55 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white sm:bottom-7 sm:left-7 sm:right-7">
                <div>
                  <span className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.19em] text-white/80">
                    <span className="size-1.5 rounded-full bg-[#f1a000]" /> BTF Connect
                  </span>
                  <p className="font-heading text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">{profile?.fullName ?? "Meet the BTF team"}</p>
                  {profile?.jobTitle && <p className="mt-1.5 text-sm text-white/85">{profile.jobTitle}</p>}
                </div>
                {profile && <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-[#fffefa] bg-[#6722a2] text-sm font-semibold text-white shadow-lg">
                  {initials(profile.fullName)}
                  {profile.photoUrl && <img className="absolute inset-0 size-full object-cover" src={profile.photoUrl} alt="" onError={(event) => event.currentTarget.classList.add("hidden")} />}
                </div>}
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6722a2]">A person to start with</p>
              <p className="mt-3 max-w-md text-sm leading-6 text-[#625b63]">{profile?.bio || "BTF works with schools, educators and learners to create stronger, more future-ready education."}</p>
              {link.event?.location && <p className="mt-4 inline-flex items-center gap-2 text-xs text-[#716b73]"><MapPin size={14} /> {link.event.location}</p>}

              {profile && <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 border-t border-[#ded7d0] pt-5">
                {profile.phone && <a className="inline-flex items-center gap-2 text-sm font-medium text-[#342d36] hover:text-[#6722a2]" href={`tel:${profile.phone}`} onClick={() => track(token, "CALL_CLICK")}><Phone size={16} /> Call {profile.phone}</a>}
                {profile.email && <a className="inline-flex items-center gap-2 text-sm font-medium text-[#342d36] hover:text-[#6722a2]" href={`mailto:${profile.email}`} onClick={() => track(token, "EMAIL_CLICK")}><Mail size={16} /> Email</a>}
                <button className="inline-flex items-center gap-2 text-sm font-medium text-[#342d36] hover:text-[#6722a2]" onClick={() => { track(token, "CONTACT_DOWNLOAD"); saveContact(profile); }} type="button"><Download size={16} /> Save contact</button>
              </div>}

              <div className="btf-initiatives mt-7 flex items-center gap-3 border-t border-[#ded7d0] pt-5" aria-label="BTF initiatives">
                <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#857d85]">Part of</span>
                <span className="btf-initiative-name text-xs font-semibold text-[#3b333c]">BTF Consult</span>
                <span className="size-1 rounded-full bg-[#e09a00]" />
                <span className="btf-initiative-name btf-initiative-delay text-xs font-semibold text-[#3b333c]">BTF Cares</span>
              </div>
            </div>
          </div>

          <div className="public-form-side px-6 py-7 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
            <div className="max-w-xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.19em] text-[#6722a2]">{link.event ? `Following up · ${link.event.name}` : "Get in touch"}</p>
              <h1 className="mt-3 max-w-lg font-heading text-4xl font-medium leading-[1.06] tracking-[-0.055em] text-[#221c24] sm:text-5xl">What would you like to work on?</h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-[#716b73]">Tell us a little about what you need. We’ll make sure the right person at BTF gets back to you.</p>
              <a className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#6722a2] hover:text-[#4d197c]" href={scheduleUrl} onClick={() => track(token, "BOOKING_CLICK")} rel="noreferrer" target="_blank">Prefer to talk? Book a consultation <ArrowUpRight size={15} /></a>

              <div className="my-7 border-t border-[#e8e2dc]" />
              {submitted ? (
                <div className="border-l-2 border-[#248362] bg-[#f1f7f3] px-5 py-5" role="status">
                  <BadgeCheck className="text-[#248362]" size={24} />
                  <h2 className="mt-3 font-heading text-2xl font-semibold tracking-tight">Thank you. We have it.</h2>
                  <p className="mt-2 text-sm leading-6 text-[#5f6962]">Your request is with the BTF team. We’ll follow up using the contact details you shared.</p>
                </div>
              ) : (
                <form className="space-y-4" onSubmit={submitLead}>
                  <label className="block text-sm font-medium text-[#3e3740]">
                    Your name
                    <input className="form-input public-form-input" name="fullName" autoComplete="name" maxLength={160} placeholder="e.g. Ama Mensah" required />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-[#3e3740]">
                      Phone or WhatsApp
                      <input className="form-input public-form-input" name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+233 …" />
                    </label>
                    <label className="block text-sm font-medium text-[#3e3740]">
                      Email <span className="font-normal text-[#948d95]">(optional)</span>
                      <input className="form-input public-form-input" name="email" type="email" autoComplete="email" maxLength={320} placeholder="you@example.com" />
                    </label>
                  </div>
                  <label className="block text-sm font-medium text-[#3e3740]">
                    I’m looking for help with
                    <select className="form-input public-form-input" name="interest" defaultValue="STUDY_ABROAD">
                      <option value="STUDY_ABROAD">Study abroad</option>
                      <option value="TEACHER_TRAINING">Teacher training</option>
                      <option value="SCHOOL_CONSULTING">School consulting</option>
                      <option value="EDTECH">EdTech</option>
                      <option value="CAREER_GUIDANCE">Career guidance</option>
                      <option value="OTHER">Something else</option>
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-[#3e3740]">
                    A little more about it <span className="font-normal text-[#948d95]">(optional)</span>
                    <textarea className="form-input public-form-input min-h-28 resize-y" name="message" maxLength={1000} placeholder="Share any details that will help us prepare…" />
                  </label>
                  <label className="flex items-start gap-2.5 text-xs leading-5 text-[#716b73]">
                    <input className="mt-1 accent-[#6722a2]" name="consent" type="checkbox" required />
                    BTF may use these details to respond to my request. I can ask BTF to remove them.
                  </label>
                  {formError && <p className="text-sm font-medium text-red-700" role="alert">{formError}</p>}
                  <button className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#6722a2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#541985] disabled:cursor-wait disabled:opacity-60 sm:w-auto" disabled={submitting} type="submit">
                    {submitting ? "Sending…" : "Send an enquiry"} <Send size={15} />
                  </button>
                  <p className="text-[11px] leading-5 text-[#948d95]">Your information is only used to respond to this enquiry.</p>
                </form>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-[#817a82]">
          <span className="inline-flex items-center gap-2"><Radio size={13} /> Shared by NFC or QR</span>
          <a className="inline-flex items-center gap-1 hover:text-[#6722a2]" href="https://www.btfeducationalconsult.com/">BTF Educational Consult <ArrowUpRight size={12} /></a>
        </footer>
      </div>

      {whatsappUrl && <a className="public-whatsapp-float" href={whatsappUrl} aria-label={`Message ${profile?.fullName} on WhatsApp`} onClick={() => track(token, "WHATSAPP_CLICK")} target="_blank" rel="noreferrer"><MessageCircle size={21} /><span>WhatsApp</span></a>}
    </main>
  );
}

function StatusScreen({ title }: { title: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f3f8] px-6 text-center text-slate-700">
      <div>
        <BtfLogo className="mx-auto h-20 w-[260px]" />
        <h1 className="mt-4 text-xl font-semibold">{title}</h1>
        <a className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#6722a2]" href="https://www.btfeducationalconsult.com/">
          Visit BTF <ArrowUpRight size={15} />
        </a>
      </div>
    </main>
  );
}
