import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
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
  UserRound,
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

function saveContact(profile: PublicProfile): void {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVCard(profile.fullName)}`,
    `ORG:${escapeVCard("Build the Future Educational Consult")}`,
    `TITLE:${escapeVCard(profile.jobTitle)}`,
    ...(profile.phone ? [`TEL;TYPE=WORK,VOICE:${profile.phone}`] : []),
    ...(profile.email ? [`EMAIL;TYPE=WORK:${profile.email}`] : []),
    ...(profile.whatsapp ? [`URL:https://wa.me/${profile.whatsapp.replace(/\D/g, "")}`] : []),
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
  const whatsappNumber = profile?.whatsapp?.replace(/\D/g, "");
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hello ${profile?.fullName}, I connected with you through BTF.`)}`
    : null;

  return (
    <main className="min-h-screen bg-[#f6f3f8] px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto max-w-lg">
        <header className="mb-6 flex items-center justify-between">
          <a className="flex items-center gap-3" href="https://www.btfeducationalconsult.com/">
            <BtfLogo className="h-11 w-[150px]" />
            <span>
              <span className="block text-sm font-bold">Build the Future</span>
              <span className="block text-xs text-slate-500">Educational Consult</span>
            </span>
          </a>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#6722a2] shadow-sm">
            <BadgeCheck size={14} /> Verified profile
          </span>
        </header>

        <section className="overflow-hidden rounded-3xl bg-white shadow-[0_18px_60px_rgba(42,20,61,0.10)]">
          <div className="h-2 bg-gradient-to-r from-[#6722a2] via-[#8a42c4] to-[#f0a000]" />
          <div className="px-6 pb-7 pt-8 text-center sm:px-9">
            {link.event && (
              <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full bg-[#f6effc] px-3 py-1.5 text-xs font-semibold text-[#6722a2]">
                <CalendarDays size={14} /> {link.event.name}
              </div>
            )}
            <div className="mx-auto mb-4 grid size-28 place-items-center overflow-hidden rounded-full border-4 border-[#f5eefb] bg-[#efe5f8] text-3xl font-semibold text-[#6722a2]">
              {profile?.photoUrl ? (
                <img className="size-full object-cover" src={profile.photoUrl} alt={profile.fullName} />
              ) : profile ? (
                initials(profile.fullName)
              ) : (
                <UserRound size={42} />
              )}
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8a42c4]">
              {profile ? "BTF team member" : "Connect with BTF"}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              {profile?.fullName ?? "Let’s talk about your next step"}
            </h1>
            {profile?.jobTitle && <p className="mt-1 text-base font-medium text-slate-600">{profile.jobTitle}</p>}
            {profile?.bio && <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-slate-600">{profile.bio}</p>}
            {link.event?.location && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
                <MapPin size={13} /> {link.event.location}
              </p>
            )}

            {profile && (
              <div className="mt-6 grid grid-cols-2 gap-3">
                {whatsappUrl && (
                  <ActionLink
                    href={whatsappUrl}
                    label="WhatsApp"
                    icon={<MessageCircle size={18} />}
                    primary
                    onClick={() => track(token, "WHATSAPP_CLICK")}
                  />
                )}
                {profile.phone && (
                  <ActionLink href={`tel:${profile.phone}`} label="Call" icon={<Phone size={18} />} onClick={() => track(token, "CALL_CLICK")} />
                )}
                {profile.email && (
                  <ActionLink href={`mailto:${profile.email}`} label="Email" icon={<Mail size={18} />} onClick={() => track(token, "EMAIL_CLICK")} />
                )}
                <button
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold transition hover:border-[#d8c3e9] hover:bg-[#fbf8fd]"
                  onClick={() => {
                    track(token, "CONTACT_DOWNLOAD");
                    saveContact(profile);
                  }}
                  type="button"
                >
                  <Download size={17} /> Save contact
                </button>
              </div>
            )}

            <a
              className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 transition hover:bg-[#e59300]"
              href={scheduleUrl}
              onClick={() => track(token, "BOOKING_CLICK")}
              rel="noreferrer"
              target="_blank"
            >
              Book a consultation <ArrowUpRight size={17} />
            </a>

            <div className="mt-6 border-t border-slate-100 pt-6 text-left">
              {submitted ? (
                <div className="rounded-2xl bg-emerald-50 p-5 text-center">
                  <BadgeCheck className="mx-auto text-emerald-600" size={26} />
                  <h2 className="mt-2 font-bold">Thanks for reaching out.</h2>
                  <p className="mt-1 text-sm text-slate-600">The BTF team has received your request.</p>
                </div>
              ) : (
                <>
                  <div className="mb-4">
                    <h2 className="text-lg font-bold">Want BTF to follow up?</h2>
                    <p className="mt-1 text-sm text-slate-500">Share a contact and what you’re interested in.</p>
                  </div>
                  <form className="space-y-3" onSubmit={submitLead}>
                    <label className="block text-sm font-medium">
                      Your name
                      <input className="form-input" name="fullName" autoComplete="name" maxLength={160} required />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-medium">
                        Phone / WhatsApp
                        <input className="form-input" name="phone" type="tel" autoComplete="tel" maxLength={40} />
                      </label>
                      <label className="block text-sm font-medium">
                        Email
                        <input className="form-input" name="email" type="email" autoComplete="email" maxLength={320} />
                      </label>
                    </div>
                    <label className="block text-sm font-medium">
                      I’m interested in
                      <select className="form-input" name="interest" defaultValue="STUDY_ABROAD">
                        <option value="STUDY_ABROAD">Study abroad</option>
                        <option value="TEACHER_TRAINING">Teacher training</option>
                        <option value="SCHOOL_CONSULTING">School consulting</option>
                        <option value="EDTECH">EdTech</option>
                        <option value="CAREER_GUIDANCE">Career guidance</option>
                        <option value="OTHER">Something else</option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium">
                      Anything you’d like us to know <span className="font-normal text-slate-400">(optional)</span>
                      <textarea className="form-input min-h-20 resize-y" name="message" maxLength={1000} />
                    </label>
                    <label className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
                      <input className="mt-1 accent-[#6722a2]" name="consent" type="checkbox" required />
                      I agree that BTF may use the contact details I provide to respond to this request. I can contact BTF to ask about or remove my details.
                    </label>
                    {formError && <p className="text-sm font-medium text-red-700" role="alert">{formError}</p>}
                    <button
                      className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#6722a2] px-4 text-sm font-bold text-white transition hover:bg-[#541985] disabled:cursor-wait disabled:opacity-60"
                      disabled={submitting}
                      type="submit"
                    >
                      {submitting ? "Sending…" : "Send my request"}
                    </button>
                  </form>
                </>
              )}
            </div>

            <div className="mt-8 border-t border-slate-100 pt-6 text-left">
              <div className="mb-3.5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                    <MapPin className="size-5 text-[#6722a2]" />
                    Visit our office
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    BTF Educational Consult · Accra, Ghana
                  </p>
                </div>
                <a
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#6722a2] transition hover:bg-slate-100 hover:text-[#521b82]"
                  href="https://www.google.com/maps/dir/?api=1&destination=5.671624,-0.194964"
                  rel="noreferrer"
                  target="_blank"
                >
                  Get directions <ArrowUpRight size={13} />
                </a>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200/90 shadow-sm">
                <iframe
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3970.2867086883202!2d-0.19496402596154294!3d5.671624094309884!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xfdf9d004681d5ef%3A0x4019182df50f8d02!2sBTF%20EDUCATIONAL%20CONSULT!5e0!3m2!1sen!2sgh!4v1791814579395!5m2!1sen!2sgh"
                  width="100%"
                  height="260"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  title="BTF Educational Consult Office Location"
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </section>

        <footer className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Radio size={14} /> Tap with NFC or scan QR to connect
        </footer>
      </div>
    </main>
  );
}

function ActionLink({
  href,
  label,
  icon,
  primary = false,
  onClick,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <a
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
        primary ? "bg-[#6722a2] text-white hover:bg-[#541985]" : "border border-slate-200 bg-white hover:border-[#d8c3e9] hover:bg-[#fbf8fd]"
      }`}
      href={href}
      onClick={onClick}
      rel={href.startsWith("https://") ? "noreferrer" : undefined}
      target={href.startsWith("https://") ? "_blank" : undefined}
    >
      {icon} {label}
    </a>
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
