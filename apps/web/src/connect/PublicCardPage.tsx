import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import {
  ArrowUpRight,
  ArrowDown,
  BadgeCheck,
  CalendarDays,
  Download,
  Mail,
  Phone,
  Radio,  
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
      "VISA SUPPORT",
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

function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path d="M20.52 3.48A11.8 11.8 0 0 0 12.13 0C5.6 0 .28 5.3.28 11.84c0 2.08.55 4.1 1.6 5.88L.2 24l6.45-1.69a11.8 11.8 0 0 0 5.48 1.35h.01c6.53 0 11.85-5.31 11.85-11.84 0-3.16-1.23-6.13-3.47-8.34ZM12.14 21.65a9.8 9.8 0 0 1-4.99-1.36l-.36-.21-3.83 1 1.02-3.73-.24-.38a9.77 9.77 0 0 1-1.5-5.13c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 6.99c0 5.45-4.44 9.88-9.89 9.88Z" fill="currentColor" />
      <path d="M17.56 14.3c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.18.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.5-.9-.8-1.5-1.78-1.68-2.08-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.02-.53-.08-.15-.67-1.62-.92-2.22-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.08-.8.38-.27.3-1.04 1.02-1.04 2.48 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.2 5.09 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z" fill="currentColor" />
    </svg>
  );
}

const btfFocusAreas: {
  id: string;
  image: string;
  imageAlt: string;
  title: string;
  category: string;
  description: string;
  interest: LeadForm["interest"];
}[] = [
  {
    id: "schools",
    image: "/connect/btf-education.jpg",
    imageAlt: "The reception area at BTF Educational Consult in Ghana",
    title: "Stronger schools",
    category: "For schools & institutions",
    description: "Practical guidance for school leaders: strategy, school improvement, curriculum and the systems that help learners thrive.",
    interest: "SCHOOL_CONSULTING",
  },
  {
    id: "learning",
    image: "/connect/btf-community.jpg",
    imageAlt: "A view inside the BTF Educational Consult workspace",
    title: "Learning for what’s next",
    category: "For educators & learners",
    description: "Teacher development, thoughtful use of EdTech and future-ready learning shaped around the people in the classroom.",
    interest: "TEACHER_TRAINING",
  },
  {
    id: "impact",
    image: "/connect/btf-mission.jpg",
    imageAlt: "The BTF Educational Consult team workspace",
    title: "Opportunity with care",
    category: "BTF Cares",
    description: "Education reaches further when communities are included. Ask us about BTF Cares and our community-focused education work.",
    interest: "OTHER",
  },
];

export function PublicCardPage() {
  const { token = "" } = useParams<{ token: string }>();
  const [link, setLink] = useState<PublicLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [selectedInterest, setSelectedInterest] = useState<LeadForm["interest"] | "">("");
  const [activeFocusArea, setActiveFocusArea] = useState<string | null>(null);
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
    const interest = formData.get("interest");
    if (!interest) {
      setFormError("Choose the area you’d like help with.");
      return;
    }
    const parsed = leadSchema.safeParse({
      fullName: formData.get("fullName"),
      email: formData.get("email") || "",
      phone: formData.get("phone") || "",
      interest,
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
          {link.event && <span className="inline-flex max-w-[45%] items-center gap-1.5 text-right text-xs text-[#716b73]"><CalendarDays className="shrink-0" size={14} /> {link.event.name}</span>}
        </header>

        <section className="public-intro" aria-labelledby="btf-about-title">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6722a2]">BTF · Ghana & beyond</p>
            <h1 id="btf-about-title" className="mt-3 max-w-5xl font-heading text-5xl font-medium leading-[0.95] tracking-[-0.065em] text-[#211c24] sm:text-6xl lg:text-7xl">A stronger future<br className="hidden sm:block" /> for education.</h1>
            <a className="public-enquiry-cta" href="#enquiry">
              Start a conversation <ArrowDown size={16} />
            </a>
          </div>
          <p className="max-w-md text-sm leading-6 text-[#716b73] sm:text-base sm:leading-7">Build the Future works with schools, educators and learners through educational consultancy, teacher development, EdTech and community care.</p>
        </section>

        <section className="mt-10" aria-labelledby="btf-focus-title">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8a42c4]">Get to know our work</p>
              <h2 id="btf-focus-title" className="mt-1 font-heading text-xl font-semibold tracking-[-0.035em] text-[#28222b]">Three ways we help move education forward</h2>
            </div>
            {link.event && <p className="text-xs text-[#817a82]">Thanks for connecting with BTF at {link.event.name}.</p>}
          </div>

          <div className="btf-focus-grid">
            {btfFocusAreas.map((area, index) => {
              const isOpen = activeFocusArea === area.id;
              return (
                <article key={area.id} className={`btf-focus-card btf-focus-card-${index + 1}${isOpen ? " is-open" : ""}`}>
                  <img className="btf-focus-image" src={area.image} alt={area.imageAlt} />
                  <button
                    aria-expanded={isOpen}
                    aria-label={`${isOpen ? "Hide" : "Show"} more about ${area.category}`}
                    className="btf-focus-toggle"
                    onClick={() => setActiveFocusArea(isOpen ? null : area.id)}
                    type="button"
                  />
                  <div className="btf-focus-caption">
                    <span>{area.category}</span>
                    <h3>{area.title}</h3>
                  </div>
                  <div className="btf-focus-overlay">
                    <p className="btf-focus-category">{area.category}</p>
                    <h3>{area.title}</h3>
                    <p className="btf-focus-description">{area.description}</p>
                    <a
                      className="btf-focus-link"
                      href="#enquiry"
                      onClick={() => { setSelectedInterest(area.interest); setActiveFocusArea(null); }}
                    >
                      Tell us about it <ArrowUpRight size={16} />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
          <a className="btf-study-abroad-link" href="#enquiry" onClick={() => setSelectedInterest("STUDY_ABROAD")}>Looking for study abroad guidance? Start here <ArrowUpRight size={14} /></a>
        </section>

        <section id="enquiry" className="public-enquiry-section scroll-mt-8" aria-labelledby="enquiry-title">
          <div className="public-enquiry-heading">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.19em] text-[#6722a2]">Start a conversation</p>
              <h2 id="enquiry-title" className="mt-2 font-heading text-3xl font-medium tracking-[-0.05em] text-[#221c24] sm:text-4xl">Where can we help?</h2>
            </div>
            <div className="max-w-sm">
              <p className="text-sm leading-6 text-[#716b73]">Share a few details and our team will connect you with the right person.</p>
              <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#6722a2] hover:text-[#4d197c]" href={scheduleUrl} onClick={() => track(token, "BOOKING_CLICK")} rel="noreferrer" target="_blank">Prefer to book directly? <ArrowUpRight size={13} /></a>
            </div>
          </div>

          {submitted ? (
            <div className="public-success" role="status">
              <BadgeCheck className="text-[#248362]" size={24} />
              <div><h3 className="font-heading text-xl font-semibold">Thank you. We have it.</h3><p className="mt-1 text-sm leading-6 text-[#5f6962]">Your request is with the BTF team. We’ll follow up using the contact details you shared.</p></div>
            </div>
          ) : (
            <form className="public-enquiry-form" onSubmit={submitLead}>
              <label className="block text-sm font-medium text-[#3e3740]">
                Your name
                <input className="form-input public-form-input" name="fullName" autoComplete="name" maxLength={160} placeholder="e.g. Ama Mensah" required />
              </label>
              <label className="block text-sm font-medium text-[#3e3740]">
                I’m interested in
                <select className="form-input public-form-input" name="interest" value={selectedInterest} onChange={(event) => setSelectedInterest(event.target.value as LeadForm["interest"] | "")} required>
                  <option value="">Choose an area</option>
                  <option value="SCHOOL_CONSULTING">School and institution support</option>
                  <option value="TEACHER_TRAINING">Teacher training</option>
                  <option value="EDTECH">EdTech</option>
                  <option value="CAREER_GUIDANCE">Career guidance</option>
                  <option value="STUDY_ABROAD">Study abroad</option>
                  <option value="OTHER">BTF Cares or something else</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-[#3e3740]">
                Phone or WhatsApp
                <input className="form-input public-form-input" name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="+233 …" />
              </label>
              <label className="block text-sm font-medium text-[#3e3740]">
                Email <span className="font-normal text-[#948d95]">(optional)</span>
                <input className="form-input public-form-input" name="email" type="email" autoComplete="email" maxLength={320} placeholder="you@example.com" />
              </label>
              <label className="block text-sm font-medium text-[#3e3740] public-message-field">
                A little more about it <span className="font-normal text-[#948d95]">(optional)</span>
                <textarea className="form-input public-form-input min-h-28 resize-y" name="message" maxLength={1000} placeholder="Share anything that will help us prepare…" />
              </label>
              <label className="flex items-start gap-2.5 text-xs leading-5 text-[#716b73] public-consent-field">
                <input className="mt-1 accent-[#6722a2]" name="consent" type="checkbox" required />
                BTF may use these details to respond to my request. I can ask BTF to remove them.
              </label>
              {formError && <p className="text-sm font-medium text-red-700 public-form-error" role="alert">{formError}</p>}
              <div className="public-submit-wrap">
                <button className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#6722a2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#541985] disabled:cursor-wait disabled:opacity-60 sm:w-auto" disabled={submitting} type="submit">
                  {submitting ? "Sending…" : "Send an enquiry"} <ArrowUpRight size={16} />
                </button>
                <p className="text-[11px] leading-5 text-[#948d95]">Your information is only used to respond to this enquiry.</p>
              </div>
            </form>
          )}
        </section>

        {profile && <section className="public-staff-band" aria-label="Staff contact">
          <div className="public-staff-person">
            <div className="public-staff-avatar">
              {initials(profile.fullName)}
              {profile.photoUrl && <img src={profile.photoUrl} alt="" onError={(event) => event.currentTarget.classList.add("hidden")} />}
            </div>
            <div><p className="public-staff-label">You connected with</p><h2>{profile.fullName}</h2><p className="public-staff-role">{profile.jobTitle}</p></div>
          </div>
          <div className="public-staff-contacts">
            {profile.phone && <a href={`tel:${profile.phone}`} onClick={() => track(token, "CALL_CLICK")}><Phone size={15} /> <span><small>Phone</small>{profile.phone}</span></a>}
            {profile.whatsapp && whatsappUrl && <a href={whatsappUrl} onClick={() => track(token, "WHATSAPP_CLICK")} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} /> <span><small>WhatsApp</small>{profile.whatsapp}</span></a>}
            {profile.email && <a href={`mailto:${profile.email}`} onClick={() => track(token, "EMAIL_CLICK")}><Mail size={15} /> <span><small>Email</small>{profile.email}</span></a>}
            <button onClick={() => { track(token, "CONTACT_DOWNLOAD"); saveContact(profile); }} type="button"><Download size={15} /> Save contact</button>
          </div>
        </section>}

        <section className="public-map-section" aria-labelledby="public-map-title">
          <div className="public-map-heading">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.19em] text-[#6722a2]">Find us</p>
              <h2 id="public-map-title" className="mt-2 font-heading text-2xl font-medium tracking-[-0.05em] text-[#221c24] sm:text-3xl">Visit BTF</h2>
            </div>
            <a className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6722a2] hover:text-[#4d197c]" href="https://www.google.com/maps/search/?api=1&query=BTF+EDUCATIONAL+CONSULT%2C+Accra%2C+Ghana" target="_blank" rel="noreferrer">
              Get directions <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="public-map-frame">
            <iframe
              title="Map showing the BTF Educational Consult office in Accra"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3970.2867086883202!2d-0.19496402596154294!3d5.671624094309884!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xfdf9d004681d5ef%3A0x4019182df50f8d02!2sBTF%20EDUCATIONAL%20CONSULT!5e0!3m2!1sen!2sgh!4v1791920123627!5m2!1sen!2sgh"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </section>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-[#817a82]">
          <span className="inline-flex items-center gap-2"><Radio size={13} /> Shared by NFC or QR</span>
          <a className="inline-flex items-center gap-1 hover:text-[#6722a2]" href="https://www.btfeducationalconsult.com/">BTF Educational Consult <ArrowUpRight size={12} /></a>
        </footer>
      </div>

      {whatsappUrl && <a className="public-whatsapp-float" href={whatsappUrl} aria-label={`Message ${profile?.fullName} on WhatsApp`} onClick={() => track(token, "WHATSAPP_CLICK")} target="_blank" rel="noreferrer"><WhatsAppIcon size={23} /><span>WhatsApp</span></a>}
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
