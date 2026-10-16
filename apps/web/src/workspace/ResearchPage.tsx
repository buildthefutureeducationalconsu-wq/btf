import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { ReactNode } from "react";
import { BookMarked, CheckCircle2, CircleAlert, Download, ExternalLink, FileUp, Filter, GraduationCap, Plus, Search, ShieldCheck, Upload, X } from "lucide-react";
import { requestApi } from "../lib/api.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.js";

type ServiceType = "EDUCATIONAL_CONSULTANCY" | "EDTECH" | "TEACHER_TRAINING" | "CURRICULUM_SUPPORT" | "STUDENT_SUPPORT" | "STUDY_ABROAD" | "OTHER";
type ResearchStatus = "TO_VERIFY" | "VERIFIED" | "NEEDS_UPDATE" | "ARCHIVED";
type Member = { id: string; displayName: string };
type FundingType = "SCHOLARSHIP" | "APPLICATION_FEE_WAIVER" | "TUITION_WAIVER" | "OTHER";
type FundingOption = { name: string; type: FundingType; amount: string | number | null; currency: string | null; eligibility: string | null; deadline: string | null; sourceUrl: string | null };
type FundingOptionForm = { name: string; type: FundingType; amount: string; currency: string; eligibility: string; deadline: string; sourceUrl: string };
type ImportRow = {
  serviceType: ServiceType; title: string; institutionName?: string; countryCode?: string; subjectArea?: string; degreeLevel?: string; intake?: string;
  tuitionAmount?: number | null; tuitionCurrency?: string; applicationFeeAmount?: number | null; applicationFeeCurrency?: string;
  admissionRequirements?: string; fundingNotes?: string; notes?: string; sourceUrl?: string; status?: ResearchStatus; verifiedAt?: string | null;
  fundingOptions?: Array<{ name: string; type: FundingType; amount?: number | null; currency?: string; eligibility?: string; deadline?: string | null; sourceUrl?: string }>;
};
type ImportSummary = { total: number; imported: number; skipped: number; failed: number; rows: Array<{ row: number; status: "IMPORTED" | "SKIPPED" | "ERROR"; message?: string }> };
type ResearchEntry = {
  id: string; serviceType: ServiceType; title: string; institutionName: string | null; countryCode: string | null;
  organization: { id: string; name: string; countryCode: string; website: string | null } | null;
  subjectArea: string | null; degreeLevel: string | null; intake: string | null; tuitionAmount: string | number | null;
  tuitionCurrency: string | null; applicationFeeAmount: string | number | null; applicationFeeCurrency: string | null;
  admissionRequirements: string | null; fundingNotes: string | null; notes: string | null; sourceUrl: string | null;
  status: ResearchStatus; verifiedAt: string | null; updatedAt: string; owner: Member | null; createdBy: Member;
  fundingOptions: FundingOption[];
};
type Options = { members: Member[]; countries: string[] };
type FormState = {
  serviceType: ServiceType; title: string; institutionName: string; countryCode: string; subjectArea: string;
  degreeLevel: string; intake: string; tuitionAmount: string; tuitionCurrency: string; applicationFeeAmount: string;
  applicationFeeCurrency: string; admissionRequirements: string; fundingNotes: string; notes: string; sourceUrl: string;
  status: ResearchStatus; verifiedAt: string; ownerId: string; fundingOptions: FundingOptionForm[];
};

const serviceLabels: Record<ServiceType, string> = {
  STUDY_ABROAD: "Study abroad", EDUCATIONAL_CONSULTANCY: "Educational consultancy", EDTECH: "EdTech",
  TEACHER_TRAINING: "Teacher training", CURRICULUM_SUPPORT: "Curriculum support", STUDENT_SUPPORT: "Student support", OTHER: "Other",
};
const statuses: ResearchStatus[] = ["TO_VERIFY", "VERIFIED", "NEEDS_UPDATE", "ARCHIVED"];
const statusLabels: Record<ResearchStatus, string> = { TO_VERIFY: "To verify", VERIFIED: "Verified", NEEDS_UPDATE: "Needs update", ARCHIVED: "Archived" };
const fundingTypes: Array<{ value: FundingType; label: string }> = [{ value: "SCHOLARSHIP", label: "Scholarship" }, { value: "APPLICATION_FEE_WAIVER", label: "Application fee waiver" }, { value: "TUITION_WAIVER", label: "Tuition waiver" }, { value: "OTHER", label: "Other funding" }];
const blankForm: FormState = {
  serviceType: "STUDY_ABROAD", title: "", institutionName: "", countryCode: "", subjectArea: "", degreeLevel: "", intake: "",
  tuitionAmount: "", tuitionCurrency: "USD", applicationFeeAmount: "", applicationFeeCurrency: "USD", admissionRequirements: "",
  fundingNotes: "", notes: "", sourceUrl: "", status: "TO_VERIFY", verifiedAt: "", ownerId: "", fundingOptions: [],
};
const templateMainRow = {
  "Service area": "Study abroad", "Program / research": "BSc Nursing", "School / provider": "Example University",
  "Destination country": "CA", "Subject area": "Health sciences", "Degree / level": "Undergraduate", "Intake / period": "Fall 2027",
  "Tuition amount": "", "Tuition currency": "CAD", "Application fee amount": "", "Application fee currency": "CAD",
  "Admission requirements": "", "Other funding context": "", "Notes": "", "Official source URL": "https://example.edu/program",
  "Verification status": "To verify", "Last verified": "",
};
const templateFundingRow = {
  "Program / research": "BSc Nursing", "School / provider": "Example University", "Destination country": "CA",
  "Opportunity name": "International Student Scholarship", "Type": "Scholarship", "Award amount": "", "Currency": "CAD",
  "Eligibility": "", "Deadline": "", "Funding source URL": "https://example.edu/scholarships",
};

function normalizeHeader(value: string) { return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
function cell(row: Record<string, unknown>, ...aliases: string[]) {
  const keys = new Map(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]));
  for (const alias of aliases) { const value = keys.get(normalizeHeader(alias)); if (value !== undefined && String(value).trim() !== "") return value; }
  return "";
}
function parseAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const normalized = String(value ?? "").replace(/,/g, "").replace(/[^\d.-]/g, "");
  if (!normalized || normalized === "." || normalized === "-") return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}
function normalizeDate(value: unknown): string | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}
function countryValue(value: unknown): string | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  if (/^[a-z]{2}$/i.test(raw)) return raw.toUpperCase();
  const known: Record<string, string> = {
    "united kingdom": "GB", uk: "GB", britain: "GB", "united states": "US", usa: "US", america: "US", canada: "CA", australia: "AU", "new zealand": "NZ", ireland: "IE", germany: "DE", france: "FR", finland: "FI", sweden: "SE", norway: "NO", denmark: "DK", netherlands: "NL", italy: "IT", spain: "ES", poland: "PL", switzerland: "CH", china: "CN", india: "IN", japan: "JP", "south africa": "ZA", "united arab emirates": "AE", uae: "AE", nigeria: "NG", ghana: "GH", malaysia: "MY", singapore: "SG", turkey: "TR", cyprus: "CY", portugal: "PT", belgium: "BE", austria: "AT", czechia: "CZ", "czech republic": "CZ",
  };
  const mapped = known[normalizeHeader(raw)];
  if (!mapped) throw new Error(`Country “${raw}” needs a 2-letter country code. Use codes like CA, GB, or US.`);
  return mapped;
}
function mapImportRow(row: Record<string, unknown>): ImportRow {
  const title = String(cell(row, "program research", "program course", "program name", "course name", "research topic", "title", "course", "program")).trim();
  if (!title) throw new Error("A research row is missing its program, course, or research title.");
  const serviceText = normalizeHeader(String(cell(row, "service area", "service type", "service")));
  const serviceMap: Record<string, ServiceType> = {
    "study abroad": "STUDY_ABROAD", "educational consultancy": "EDUCATIONAL_CONSULTANCY", "teacher training": "TEACHER_TRAINING",
    edtech: "EDTECH", "curriculum support": "CURRICULUM_SUPPORT", "student support": "STUDENT_SUPPORT", other: "OTHER",
  };
  const serviceType = serviceMap[serviceText] ?? (Object.keys(serviceLabels).includes(String(cell(row, "serviceType" )).toUpperCase()) ? String(cell(row, "serviceType")).toUpperCase() as ServiceType : "STUDY_ABROAD");
  const statusText = normalizeHeader(String(cell(row, "verification status", "status")));
  const statusMap: Record<string, ResearchStatus> = { verified: "VERIFIED", "needs update": "NEEDS_UPDATE", archived: "ARCHIVED", "to verify": "TO_VERIFY", "unverified": "TO_VERIFY" };
  const currency = String(cell(row, "currency", "cost currency", "tuition currency") || "USD").trim().toUpperCase();
  return {
    serviceType, title,
    institutionName: String(cell(row, "school provider", "institution name", "school name", "university", "school", "provider")).trim() || undefined,
    countryCode: countryValue(cell(row, "destination country", "country code", "country", "destination")),
    subjectArea: String(cell(row, "subject area", "field of study", "health program", "subject", "discipline")).trim() || undefined,
    degreeLevel: String(cell(row, "degree level", "degree", "program level", "qualification", "level")).trim() || undefined,
    intake: String(cell(row, "intake period", "intake", "start date", "application term")).trim() || undefined,
    tuitionAmount: parseAmount(cell(row, "tuition amount", "tuition fee", "annual tuition", "tuition")), tuitionCurrency: currency,
    applicationFeeAmount: parseAmount(cell(row, "application fee amount", "application fee", "application cost")), applicationFeeCurrency: String(cell(row, "application fee currency") || currency).trim().toUpperCase(),
    admissionRequirements: String(cell(row, "admission requirements", "entry requirements", "requirements", "admission criteria")).trim() || undefined,
    fundingNotes: String(cell(row, "other funding context", "scholarship waiver notes", "scholarships and waivers", "funding notes", "scholarship", "waiver", "funding")).trim() || undefined,
    notes: String(cell(row, "notes", "comments", "additional notes")).trim() || undefined,
    sourceUrl: String(cell(row, "official source url", "source url", "source link", "url", "website")).trim() || undefined,
    status: statusMap[statusText] ?? "TO_VERIFY", verifiedAt: normalizeDate(cell(row, "last verified", "verified at", "verified date")),
  };
}

function recordToForm(entry: ResearchEntry): FormState {
  return {
    serviceType: entry.serviceType, title: entry.title, institutionName: entry.institutionName ?? "", countryCode: entry.countryCode ?? "",
    subjectArea: entry.subjectArea ?? "", degreeLevel: entry.degreeLevel ?? "", intake: entry.intake ?? "",
    tuitionAmount: entry.tuitionAmount == null ? "" : String(entry.tuitionAmount), tuitionCurrency: entry.tuitionCurrency ?? "USD",
    applicationFeeAmount: entry.applicationFeeAmount == null ? "" : String(entry.applicationFeeAmount), applicationFeeCurrency: entry.applicationFeeCurrency ?? "USD",
    admissionRequirements: entry.admissionRequirements ?? "", fundingNotes: entry.fundingNotes ?? "", notes: entry.notes ?? "", sourceUrl: entry.sourceUrl ?? "",
    status: entry.status, verifiedAt: entry.verifiedAt?.slice(0, 10) ?? "", ownerId: entry.owner?.id ?? "",
    fundingOptions: (entry.fundingOptions ?? []).map((option) => ({ name: option.name, type: option.type, amount: option.amount == null ? "" : String(option.amount), currency: option.currency ?? "USD", eligibility: option.eligibility ?? "", deadline: option.deadline?.slice(0, 10) ?? "", sourceUrl: option.sourceUrl ?? "" })),
  };
}

function dateLabel(value: string | null) {
  return value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Not verified";
}
function money(amount: string | number | null, currency: string | null) {
  if (amount === null) return "Not recorded";
  return `${currency ?? ""} ${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim();
}

export function ResearchPage() {
  const [entries, setEntries] = useState<ResearchEntry[]>([]);
  const [options, setOptions] = useState<Options>({ members: [], countries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editing, setEditing] = useState<ResearchEntry | null | "new">(null);
  const [importRows, setImportRows] = useState<ImportRow[] | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (serviceFilter !== "ALL") params.set("service", serviceFilter);
      if (countryFilter !== "ALL") params.set("country", countryFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const [records, optionData] = await Promise.all([
        requestApi<ResearchEntry[]>(`/research${params.size ? `?${params.toString()}` : ""}`),
        requestApi<Options>("/research/options"),
      ]);
      setEntries(records); setOptions(optionData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load the research library.");
    } finally { setLoading(false); }
  }, [query, serviceFilter, countryFilter, statusFilter]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 180); return () => window.clearTimeout(timer); }, [load]);

  const verifiedCount = useMemo(() => entries.filter((entry) => entry.status === "VERIFIED").length, [entries]);
  const needsReviewCount = useMemo(() => entries.filter((entry) => entry.status === "NEEDS_UPDATE" || entry.status === "TO_VERIFY").length, [entries]);

  async function exportWorkbook() {
    const XLSX = await import("xlsx");
    const book = XLSX.utils.book_new();
    const mainRows = entries.map((entry) => ({
      "Service area": serviceLabels[entry.serviceType], "Program / research": entry.title, "School / provider": entry.institutionName ?? "",
      "Destination country": entry.countryCode ?? "", "Subject area": entry.subjectArea ?? "", "Degree / level": entry.degreeLevel ?? "",
      "Intake / period": entry.intake ?? "", "Tuition amount": entry.tuitionAmount ?? "", "Tuition currency": entry.tuitionCurrency ?? "",
      "Application fee amount": entry.applicationFeeAmount ?? "", "Application fee currency": entry.applicationFeeCurrency ?? "",
      "Admission requirements": entry.admissionRequirements ?? "", "Other funding context": entry.fundingNotes ?? "", "Notes": entry.notes ?? "",
      "Official source URL": entry.sourceUrl ?? "", "Verification status": statusLabels[entry.status], "Last verified": entry.verifiedAt?.slice(0, 10) ?? "",
      "Research owner": entry.owner?.displayName ?? "", "Record ID": entry.id,
    }));
    const fundingRows = entries.flatMap((entry) => (entry.fundingOptions ?? []).map((option) => ({
      "Program / research": entry.title, "School / provider": entry.institutionName ?? "", "Destination country": entry.countryCode ?? "",
      "Opportunity name": option.name, "Type": fundingTypes.find((type) => type.value === option.type)?.label ?? option.type,
      "Award amount": option.amount ?? "", "Currency": option.currency ?? "", "Eligibility": option.eligibility ?? "",
      "Deadline": option.deadline?.slice(0, 10) ?? "", "Funding source URL": option.sourceUrl ?? "",
    })));
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(mainRows.length ? mainRows : [templateMainRow]), "Research");
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(fundingRows.length ? fundingRows : [templateFundingRow]), "Funding");
    XLSX.writeFileXLSX(book, `btf-research-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function downloadTemplate() {
    const XLSX = await import("xlsx");
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([templateMainRow]), "Research");
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([templateFundingRow]), "Funding");
    XLSX.writeFileXLSX(book, "btf-research-import-template.xlsx");
  }

  async function chooseImport(file?: File) {
    if (!file) return;
    setImportError(""); setImportSummary(null); setImportRows(null); setImportName(file.name);
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const researchSheet = workbook.Sheets.Research ?? workbook.Sheets[workbook.SheetNames[0]];
      if (!researchSheet) throw new Error("This workbook has no worksheet to import.");
      const sourceRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(researchSheet, { defval: "", raw: false });
      if (!sourceRows.length) throw new Error("The first sheet has no research rows.");
      if (sourceRows.length > 500) throw new Error("Import up to 500 research rows at a time.");
      const fundingSheet = workbook.Sheets.Funding;
      const sourceFunding = fundingSheet ? XLSX.utils.sheet_to_json<Record<string, unknown>>(fundingSheet, { defval: "", raw: false }) : [];
      const mapped = sourceRows.map(mapImportRow);
      const fundingByKey = new Map<string, NonNullable<ImportRow["fundingOptions"]>>();
      for (const row of sourceFunding) {
        const key = `${normalizeHeader(String(cell(row, "program research", "title", "course", "program")))}|${normalizeHeader(String(cell(row, "school provider", "institution", "school")))}|${normalizeHeader(String(cell(row, "destination country", "country")))}`;
        const name = String(cell(row, "opportunity name", "scholarship name", "funding name")).trim();
        if (!name) continue;
        const typeLabel = normalizeHeader(String(cell(row, "type", "funding type")));
        const type = typeLabel.includes("application") ? "APPLICATION_FEE_WAIVER" : typeLabel.includes("tuition") ? "TUITION_WAIVER" : typeLabel.includes("other") ? "OTHER" : "SCHOLARSHIP";
        const amount = parseAmount(cell(row, "award amount", "amount"));
        fundingByKey.set(key, [...(fundingByKey.get(key) ?? []), {
          name, type, amount, currency: String(cell(row, "currency", "award currency") || "USD").trim().toUpperCase(),
          eligibility: String(cell(row, "eligibility", "eligibility criteria") || "").trim(),
          deadline: normalizeDate(cell(row, "deadline")), sourceUrl: String(cell(row, "funding source url", "source url", "url") || "").trim(),
        }]);
      }
      for (const row of mapped) {
        const key = `${normalizeHeader(row.title)}|${normalizeHeader(row.institutionName ?? "")}|${normalizeHeader(row.countryCode ?? "")}`;
        row.fundingOptions = fundingByKey.get(key) ?? [];
      }
      setImportRows(mapped);
    } catch (reason) { setImportError(reason instanceof Error ? reason.message : "Could not read this workbook."); }
  }

  async function confirmImport() {
    if (!importRows?.length) return;
    setImporting(true); setImportError("");
    try {
      const summary = await requestApi<ImportSummary>("/research/import", { method: "POST", body: JSON.stringify({ entries: importRows }) });
      setImportSummary(summary); setImportRows(null); await load();
    } catch (reason) { setImportError(reason instanceof Error ? reason.message : "Could not import this workbook."); }
    finally { setImporting(false); }
  }

  return <section className="py-7">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Shared knowledge base</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Research</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Keep school, program, admissions, fee, and funding research together—with its source and last verification.</p></div>
      <div className="flex flex-wrap gap-2"><button onClick={() => void exportWorkbook()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={16} /> Export Excel</button><button onClick={() => { setImportOpen(true); setImportRows(null); setImportSummary(null); setImportError(""); setImportName(""); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><FileUp size={16} /> Import Excel</button><input id="research-import-file" type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(event) => { void chooseImport(event.target.files?.[0]); event.currentTarget.value = ""; }} /><button onClick={() => setEditing("new")} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#f1a000] px-4 text-sm font-bold text-slate-950 hover:bg-[#e59300]"><Plus size={17} /> Add research</button></div>
    </header>

    {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      <Metric icon={<BookMarked size={17} />} label="Research records" value={loading ? "—" : String(entries.length)} detail="Across all BTF services" />
      <Metric icon={<ShieldCheck size={17} />} label="Verified" value={loading ? "—" : String(verifiedCount)} detail="Backed by a checked source" />
      <Metric icon={<CircleAlert size={17} />} label="Needs attention" value={loading ? "—" : String(needsReviewCount)} detail="Verify or revisit these records" />
    </div>

    <section className="mt-6 overflow-hidden rounded-2xl border border-[#efebe7] bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div><h2 className="font-bold">Research library</h2><p className="mt-0.5 text-xs text-slate-500">Study abroad is the main collection. Use service type for other BTF work.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-slate-400 focus-within:border-[#8a42c4] focus-within:ring-2 focus-within:ring-[#8a42c4]/15"><Search size={15} /><span className="sr-only">Search research</span><input className="w-36 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 sm:w-48" placeholder="School, course, subject…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <div className="w-44">
            <Select value={serviceFilter} onValueChange={setServiceFilter}>
              <SelectTrigger aria-label="Service type" className="h-10 text-xs text-slate-700">
                <div className="flex items-center gap-1.5 truncate">
                  <Filter size={13} className="shrink-0 text-slate-400" />
                  <SelectValue placeholder="All services" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All services</SelectItem>
                {Object.entries(serviceLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-36">
            <Select value={countryFilter} onValueChange={setCountryFilter}>
              <SelectTrigger aria-label="Filter by destination" className="h-10 text-xs text-slate-700">
                <SelectValue placeholder="All countries" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All countries</SelectItem>
                {options.countries.map((country) => (
                  <SelectItem key={country} value={country}>
                    {country}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-36">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger aria-label="Filter by verification status" className="h-10 text-xs text-slate-700">
                <SelectValue placeholder="All status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All status</SelectItem>
                {statuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {statusLabels[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </header>
      {loading ? <p className="p-6 text-sm text-slate-500">Loading research…</p> : entries.length === 0 ? (
        <div className="grid min-h-64 place-items-center px-5 py-9 text-center"><div><GraduationCap className="mx-auto text-[#6722a2]" size={30} /><h3 className="mt-3 font-semibold">{query || serviceFilter !== "ALL" || countryFilter !== "ALL" || statusFilter !== "ALL" ? "No matching research" : "Start your shared research library"}</h3><p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-slate-500">{query || serviceFilter !== "ALL" || countryFilter !== "ALL" || statusFilter !== "ALL" ? "Try different search terms or filters." : "Save a school and program with its requirements, separate fee amounts, scholarship details, and source link so the team can find and verify it later."}</p>{!entries.length && !query && serviceFilter === "ALL" && countryFilter === "ALL" && statusFilter === "ALL" && <button onClick={() => setEditing("new")} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white"><Plus size={15} /> Add first record</button>}</div></div>
      ) : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left"><thead className="bg-[#fbfaf8] text-[10px] font-bold uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Program / research</th><th className="px-4 py-3">School / provider</th><th className="px-4 py-3">Destination</th><th className="px-4 py-3">Fees</th><th className="px-4 py-3">Funding</th><th className="px-4 py-3">Research health</th><th className="px-5 py-3">Owner</th></tr></thead><tbody className="divide-y divide-slate-100">{entries.map((entry) => <tr key={entry.id} onClick={() => setEditing(entry)} className="cursor-pointer transition hover:bg-[#fcfafc]">
        <td className="px-5 py-4"><p className="font-semibold text-slate-900">{entry.title}</p><p className="mt-1 text-xs text-slate-500">{serviceLabels[entry.serviceType]}{entry.subjectArea ? ` · ${entry.subjectArea}` : ""}{entry.degreeLevel ? ` · ${entry.degreeLevel}` : ""}</p></td>
        <td className="px-4 py-4 text-sm text-slate-700">{entry.institutionName || entry.organization?.name || "—"}</td>
        <td className="px-4 py-4 text-sm text-slate-700">{entry.countryCode || "—"}{entry.intake && <span className="mt-1 block text-xs text-slate-400">{entry.intake}</span>}</td>
        <td className="px-4 py-4 text-xs text-slate-600"><span className="block">Tuition: {money(entry.tuitionAmount, entry.tuitionCurrency)}</span><span className="mt-1 block">Application: {money(entry.applicationFeeAmount, entry.applicationFeeCurrency)}</span></td>
        <td className="max-w-48 px-4 py-4 text-xs text-slate-600"><span className="line-clamp-2">{entry.fundingOptions?.length ? entry.fundingOptions.map((option) => `${option.name} · ${fundingTypes.find((item) => item.value === option.type)?.label ?? "Funding"}`).join("; ") : entry.fundingNotes || "No funding options"}</span></td>
        <td className="px-4 py-4"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${entry.status === "VERIFIED" ? "bg-emerald-50 text-emerald-700" : entry.status === "ARCHIVED" ? "bg-slate-100 text-slate-500" : entry.status === "NEEDS_UPDATE" ? "bg-amber-50 text-amber-800" : "bg-violet-50 text-violet-700"}`}>{entry.status === "VERIFIED" && <CheckCircle2 size={12} />}{statusLabels[entry.status]}</span><span className="mt-1 block text-[10px] text-slate-400">{dateLabel(entry.verifiedAt)}</span></td>
        <td className="px-5 py-4 text-xs text-slate-600">{entry.owner?.displayName ?? "Unassigned"}</td>
      </tr>)}</tbody></table></div>}
    </section>
    {editing !== null && <ResearchDialog entry={editing === "new" ? null : editing} members={options.members} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setLoading(true); await load(); }} />}
    {importOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-3 sm:p-6"><section role="dialog" aria-modal="true" aria-labelledby="import-dialog-title" className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"><header className="flex items-start justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a42c4]">Excel transfer</p><h2 id="import-dialog-title" className="mt-1 text-xl font-bold">{importSummary ? "Import complete" : importRows ? "Review import" : "Import previous research"}</h2><p className="mt-1 text-sm text-slate-500">{importName || "Excel workbook or CSV file"}</p></div><button onClick={() => { setImportOpen(false); setImportRows(null); setImportSummary(null); setImportError(""); }} aria-label="Close import dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
      <div className="space-y-4 p-5">{importError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{importError}</p>}
        {importSummary ? <><div className="grid grid-cols-3 gap-2 text-center"><div className="rounded-lg bg-emerald-50 p-3"><p className="text-xl font-bold text-emerald-700">{importSummary.imported}</p><p className="text-xs text-emerald-700">Imported</p></div><div className="rounded-lg bg-slate-100 p-3"><p className="text-xl font-bold text-slate-700">{importSummary.skipped}</p><p className="text-xs text-slate-600">Duplicates skipped</p></div><div className="rounded-lg bg-red-50 p-3"><p className="text-xl font-bold text-red-700">{importSummary.failed}</p><p className="text-xs text-red-700">Could not import</p></div></div>{importSummary.rows.some((row) => row.status === "ERROR") && <div className="max-h-40 overflow-auto rounded-lg border border-slate-100 p-3 text-xs">{importSummary.rows.filter((row) => row.status === "ERROR").map((row) => <p key={row.row} className="py-1 text-red-700">Row {row.row}: {row.message}</p>)}</div>}<button onClick={() => { setImportOpen(false); setImportRows(null); setImportSummary(null); setImportError(""); }} className="w-full rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white">Done</button></> : <>
          {importRows ? <><div className="rounded-xl border border-violet-100 bg-violet-50 p-3 text-sm text-violet-950">Found <strong>{importRows.length}</strong> research rows. Funding rows from a separate <strong>Funding</strong> sheet will attach to matching program rows. Existing exact matches will be skipped.</div><div className="max-h-64 overflow-auto rounded-xl border border-slate-100"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-2.5">Program</th><th className="p-2.5">School</th><th className="p-2.5">Country</th><th className="p-2.5">Funding options</th></tr></thead><tbody className="divide-y divide-slate-100">{importRows.slice(0, 12).map((row, index) => <tr key={index}><td className="p-2.5 font-medium">{row.title}</td><td className="p-2.5">{row.institutionName || "—"}</td><td className="p-2.5">{row.countryCode || "—"}</td><td className="p-2.5">{row.fundingOptions?.length ?? 0}</td></tr>)}</tbody></table>{importRows.length > 12 && <p className="px-3 py-2 text-xs text-slate-500">Showing 12 of {importRows.length} rows.</p>}</div><p className="text-xs text-slate-500">For best results, use the template. Import recognizes common school, course, fee, requirement, scholarship, and waiver column names.</p><button disabled={importing} onClick={() => void confirmImport()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><Upload size={15} />{importing ? "Importing…" : `Import ${importRows.length} rows`}</button></> : <div><p className="text-sm text-slate-600">Select an Excel or CSV file. You can also download the two-sheet template to organize existing work first.</p><div className="mt-3 flex flex-wrap gap-2"><button onClick={() => document.getElementById("research-import-file")?.click()} className="inline-flex items-center gap-2 rounded-lg bg-[#6722a2] px-3 py-2 text-xs font-semibold text-white"><FileUp size={14} /> Choose file</button><button onClick={() => void downloadTemplate()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#6722a2]"><Download size={14} /> Download template</button></div></div>}
          <button onClick={() => { setImportOpen(false); setImportRows(null); setImportSummary(null); setImportError(""); }} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Close</button>
        </>}
      </div></section></div>}
  </section>;
}

function Metric({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-[#efebe7] bg-white p-4"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-500">{label}</p><span className="grid size-8 place-items-center rounded-lg bg-[#f3eafa] text-[#6722a2]">{icon}</span></div><p className="mt-3 text-2xl font-bold tracking-tight">{value}</p><p className="mt-1 text-xs text-slate-400">{detail}</p></div>;
}

function ResearchDialog({ entry, members, onClose, onSaved }: { entry: ResearchEntry | null; members: Member[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<FormState>(entry ? recordToForm(entry) : blankForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const updateFunding = <K extends keyof FundingOptionForm>(index: number, key: K, value: FundingOptionForm[K]) => set("fundingOptions", form.fundingOptions.map((option, itemIndex) => itemIndex === index ? { ...option, [key]: value } : option));
  const studyAbroad = form.serviceType === "STUDY_ABROAD";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const payload = {
      ...form,
      institutionName: form.institutionName || undefined,
      countryCode: form.countryCode.toUpperCase() || undefined,
      subjectArea: form.subjectArea || undefined, degreeLevel: form.degreeLevel || undefined, intake: form.intake || undefined,
      tuitionAmount: form.tuitionAmount ? Number(form.tuitionAmount) : null,
      tuitionCurrency: form.tuitionAmount ? form.tuitionCurrency : undefined,
      applicationFeeAmount: form.applicationFeeAmount ? Number(form.applicationFeeAmount) : null,
      applicationFeeCurrency: form.applicationFeeAmount ? form.applicationFeeCurrency : undefined,
      admissionRequirements: form.admissionRequirements || undefined, fundingNotes: form.fundingNotes || undefined, notes: form.notes || undefined,
      sourceUrl: form.sourceUrl || undefined, verifiedAt: form.verifiedAt ? new Date(`${form.verifiedAt}T12:00:00`).toISOString() : null,
      ownerId: form.ownerId || null,
      fundingOptions: form.fundingOptions.filter((option) => option.name.trim()).map((option) => ({
        ...option, amount: option.amount ? Number(option.amount) : null, currency: option.amount ? option.currency : undefined,
        eligibility: option.eligibility || undefined, deadline: option.deadline || null, sourceUrl: option.sourceUrl || undefined,
      })),
    };
    try {
      await requestApi(entry ? `/research/${entry.id}` : "/research", { method: entry ? "PATCH" : "POST", body: JSON.stringify(payload) });
      onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save this research."); }
    finally { setSaving(false); }
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="research-dialog-title" className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a42c4]">{entry ? "Update knowledge" : "Add to the library"}</p><h2 id="research-dialog-title" className="mt-1 text-xl font-bold">{entry ? "Edit research" : "New research record"}</h2><p className="mt-1 text-sm text-slate-500">Keep a source link with researched facts so the team can verify them.</p></div><button onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header>
      <form onSubmit={(event) => void submit(event)} className="min-h-0 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Service area">
            <Select value={form.serviceType} onValueChange={(value) => set("serviceType", value as ServiceType)}>
              <SelectTrigger className="h-10 w-full text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(serviceLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={studyAbroad ? "Program / course" : "Research topic"} required><input className="research-input" required minLength={2} maxLength={240} value={form.title} onChange={(event) => set("title", event.target.value)} placeholder={studyAbroad ? "e.g. BSc Nursing" : "e.g. Teacher certification requirements"} /></Field>
          <Field label={studyAbroad ? "School / institution" : "Provider / institution"}><input className="research-input" maxLength={200} value={form.institutionName} onChange={(event) => set("institutionName", event.target.value)} placeholder="Name of school or organization" /></Field>
          <Field label="Destination country"><input className="research-input uppercase" maxLength={2} minLength={2} value={form.countryCode} onChange={(event) => set("countryCode", event.target.value.replace(/[^a-z]/gi, "").slice(0, 2))} placeholder="e.g. CA, GB, US" /></Field>
          <Field label={studyAbroad ? "Subject area" : "Topic / specialization"}><input className="research-input" maxLength={160} value={form.subjectArea} onChange={(event) => set("subjectArea", event.target.value)} placeholder={studyAbroad ? "Health sciences, nursing…" : "Area of interest"} /></Field>
          <Field label={studyAbroad ? "Degree / level" : "Level / audience"}><input className="research-input" maxLength={100} value={form.degreeLevel} onChange={(event) => set("degreeLevel", event.target.value)} placeholder="Undergraduate, postgraduate…" /></Field>
          <Field label="Intake / period"><input className="research-input" maxLength={120} value={form.intake} onChange={(event) => set("intake", event.target.value)} placeholder="e.g. Fall 2027" /></Field>
          <Field label="Research owner">
            <Select value={form.ownerId || "UNASSIGNED"} onValueChange={(value) => set("ownerId", value === "UNASSIGNED" ? "" : value)}>
              <SelectTrigger className="h-10 w-full text-sm">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="rounded-xl border border-slate-100 p-4"><p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Costs</p><div className="grid gap-4 sm:grid-cols-2">
          <MoneyField label="Tuition / service cost" amount={form.tuitionAmount} currency={form.tuitionCurrency} onAmount={(value) => set("tuitionAmount", value)} onCurrency={(value) => set("tuitionCurrency", value)} />
          <MoneyField label="Application fee" amount={form.applicationFeeAmount} currency={form.applicationFeeCurrency} onAmount={(value) => set("applicationFeeAmount", value)} onCurrency={(value) => set("applicationFeeCurrency", value)} />
        </div></div>
        <Field label={studyAbroad ? "Admission requirements" : "Requirements / details"}><textarea className="research-input min-h-24 resize-y" maxLength={8000} value={form.admissionRequirements} onChange={(event) => set("admissionRequirements", event.target.value)} placeholder="Entry requirements, documents, test scores, eligibility…" /></Field>
        <section className="rounded-xl border border-slate-100 p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-slate-600">Scholarships & waivers</p><p className="mt-1 text-[11px] text-slate-400">Save each funding opportunity with its own criteria and deadline.</p></div><button type="button" onClick={() => set("fundingOptions", [...form.fundingOptions, blankFunding()])} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#6722a2] hover:bg-violet-50"><Plus size={14} /> Add opportunity</button></div>
          {form.fundingOptions.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500">No funding opportunities added.</p> : <div className="space-y-3">{form.fundingOptions.map((option, index) => <div key={index} className="rounded-xl border border-slate-200 bg-[#fdfcfb] p-3"><div className="grid gap-3 sm:grid-cols-2"><Field label="Opportunity name" required><input className="research-input" required value={option.name} onChange={(event) => updateFunding(index, "name", event.target.value)} placeholder="e.g. International Student Scholarship" /></Field><Field label="Type"><Select value={option.type} onValueChange={(value) => updateFunding(index, "type", value as FundingType)}><SelectTrigger className="h-10 w-full text-sm"><SelectValue /></SelectTrigger><SelectContent>{fundingTypes.map((type) => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}</SelectContent></Select></Field><MoneyField label="Award amount" amount={option.amount} currency={option.currency} onAmount={(value) => updateFunding(index, "amount", value)} onCurrency={(value) => updateFunding(index, "currency", value)} /><Field label="Deadline"><input className="research-input" type="date" value={option.deadline} onChange={(event) => updateFunding(index, "deadline", event.target.value)} /></Field><Field label="Eligibility"><input className="research-input" value={option.eligibility} onChange={(event) => updateFunding(index, "eligibility", event.target.value)} placeholder="Applicant type, grades, program…" /></Field><Field label="Funding source URL"><input className="research-input" type="url" value={option.sourceUrl} onChange={(event) => updateFunding(index, "sourceUrl", event.target.value)} placeholder="Official scholarship page" /></Field></div><button type="button" onClick={() => set("fundingOptions", form.fundingOptions.filter((_, itemIndex) => itemIndex !== index))} className="mt-2 text-xs font-semibold text-red-700 hover:underline">Remove opportunity</button></div>)}</div>}
          <Field label="Other funding context"><textarea className="research-input mt-1.5 min-h-16 resize-y" maxLength={8000} value={form.fundingNotes} onChange={(event) => set("fundingNotes", event.target.value)} placeholder="General notes on available funding, combined awards, or fee waiver policies…" /></Field>
        </section>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Official source URL"><div className="relative"><input className="research-input pr-9" type="url" maxLength={1000} value={form.sourceUrl} onChange={(event) => set("sourceUrl", event.target.value)} placeholder="https://university.edu/program" />{form.sourceUrl && <a aria-label="Open source link" href={form.sourceUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className="absolute right-3 top-3 text-slate-400 hover:text-[#6722a2]"><ExternalLink size={15} /></a>}</div></Field>
          <Field label="Verification status">
            <Select value={form.status} onValueChange={(value) => { const status = value as ResearchStatus; set("status", status); if (status === "VERIFIED" && !form.verifiedAt) set("verifiedAt", new Date().toISOString().slice(0, 10)); }}>
              <SelectTrigger className="h-10 w-full text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {statusLabels[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Last verified"><input className="research-input" type="date" value={form.verifiedAt} onChange={(event) => set("verifiedAt", event.target.value)} /></Field>
          <Field label="Additional notes"><textarea className="research-input min-h-10 resize-y" maxLength={8000} value={form.notes} onChange={(event) => set("notes", event.target.value)} placeholder="Internal context or next steps" /></Field>
        </div>
        <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold">Cancel</button><button disabled={saving} type="submit" className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving…" : entry ? "Save changes" : "Save research"}</button></footer>
      </form>
    </section>
  </div>;
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-700">{label}{required && <span className="ml-1 text-red-600">*</span>}<span className="mt-1.5 block">{children}</span></label>;
}
function MoneyField({ label, amount, currency, onAmount, onCurrency }: { label: string; amount: string; currency: string; onAmount: (v: string) => void; onCurrency: (v: string) => void }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          aria-label={`${label} amount`}
          className="research-input no-spin min-w-0 flex-1"
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={(event) => onAmount(event.target.value)}
          placeholder="0.00"
        />
        <div className="w-28 shrink-0">
          <Select value={currency || "USD"} onValueChange={onCurrency}>
            <SelectTrigger aria-label={`${label} currency`} className="h-10 w-full font-medium">
              <SelectValue placeholder="USD" />
            </SelectTrigger>
            <SelectContent>
              {["USD", "GBP", "EUR", "CAD", "AUD", "GHS"].map((code) => (
                <SelectItem key={code} value={code}>
                  {code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </Field>
  );
}

function blankFunding(): FundingOptionForm { return { name: "", type: "SCHOLARSHIP", amount: "", currency: "USD", eligibility: "", deadline: "", sourceUrl: "" }; }
