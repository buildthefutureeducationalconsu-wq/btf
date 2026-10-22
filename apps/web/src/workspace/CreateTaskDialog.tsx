import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Plus, X } from "lucide-react";
import { requestApi } from "../lib/api.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.js";

type TaskMember = { id: string; displayName: string; email: string; role: "ADMIN" | "STAFF" };
type TaskProject = { id: string; name: string; status: string; organization: { name: string } };
type ServiceType = "EDUCATIONAL_CONSULTANCY" | "EDTECH" | "TEACHER_TRAINING" | "CURRICULUM_SUPPORT" | "STUDENT_SUPPORT" | "STUDY_ABROAD" | "OTHER";
const serviceTypes: Array<[ServiceType, string]> = [["EDUCATIONAL_CONSULTANCY", "Educational consultancy"], ["EDTECH", "EdTech"], ["TEACHER_TRAINING", "Teacher training"], ["CURRICULUM_SUPPORT", "Curriculum support"], ["STUDENT_SUPPORT", "Student support"], ["STUDY_ABROAD", "Study abroad"], ["OTHER", "Other"]];

export function CreateTaskDialog({ defaultProjectId, onClose, onCreated }: { defaultProjectId: string; onClose: () => void; onCreated: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [projects, setProjects] = useState<TaskProject[]>([]);
  const [members, setMembers] = useState<TaskMember[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(defaultProjectId);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectService, setProjectService] = useState<ServiceType>("STUDY_ABROAD");
  const [projectDescription, setProjectDescription] = useState("");

  useEffect(() => {
    Promise.all([requestApi<TaskProject[]>("/projects"), requestApi<TaskMember[]>("/tasks/members")])
      .then(([projectData, memberData]) => { setProjects(projectData); setMembers(memberData); })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load projects and team members."))
      .finally(() => setProjectsLoading(false));
  }, []);
  useEffect(() => {
    if (projects.length && !projects.some((project) => project.id === selectedProjectId)) setSelectedProjectId(projects[0].id);
  }, [projects, selectedProjectId]);

  async function createProject() {
    if (projectName.trim().length < 2) { setError("Enter a project name with at least 2 characters."); return; }
    setProjectSaving(true); setError("");
    try {
      const project = await requestApi<TaskProject>("/projects", { method: "POST", body: JSON.stringify({ name: projectName.trim(), serviceType: projectService, description: projectDescription.trim() || undefined, status: "ACTIVE" }) });
      setProjects((current) => [project, ...current]);
      setSelectedProjectId(project.id);
      setProjectName(""); setProjectDescription("");
      setShowProjectForm(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create project."); }
    finally { setProjectSaving(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) { setError("Choose a project before creating this task."); return; }
    setSaving(true); setError("");
    const values = new FormData(event.currentTarget);
    try {
      await requestApi("/tasks", { method: "POST", body: JSON.stringify({ projectId: selectedProjectId, title: values.get("title"), description: values.get("description"), priority: values.get("priority"), dueDate: values.get("dueDate") || undefined, assigneeIds: selected }) });
      await onCreated();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create task."); }
    finally { setSaving(false); }
  }
  function toggleMember(id: string) { setSelected((current) => current.includes(id) ? current.filter((memberId) => memberId !== id) : [...current, id]); }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="create-task-title">
      <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold" id="create-task-title">Create a task</h2><p className="mt-1 text-sm text-slate-500">Add the work, set a priority, and assign an owner.</p></div><button type="button" aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
      <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
        <div className="sm:col-span-2"><div className="mb-1 flex items-center justify-between"><label className="text-sm font-medium" htmlFor="task-project">Project</label><button type="button" onClick={() => setShowProjectForm((value) => !value)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#6722a2]"><Plus size={13} /> {showProjectForm ? "Choose existing" : "Create project"}</button></div>
          {projectsLoading ? <p className="py-2 text-sm text-slate-500">Loading projects…</p> : projects.length ? <Select value={selectedProjectId} onValueChange={setSelectedProjectId} disabled={showProjectForm}><SelectTrigger id="task-project"><SelectValue placeholder="Choose a project" /></SelectTrigger><SelectContent>{projects.map((project) => <SelectItem key={project.id} value={project.id}>{project.name} · {project.organization.name}</SelectItem>)}</SelectContent></Select> : <p className="text-xs text-slate-500">Create a project to continue. <Link className="font-semibold text-[#6722a2] underline" to="/admin/projects" onClick={onClose}>Manage projects</Link></p>}
        </div>
        {showProjectForm && <fieldset className="grid gap-3 rounded-xl border border-violet-100 bg-violet-50/50 p-3 sm:col-span-2 sm:grid-cols-2"><legend className="sr-only">New project</legend><label className="text-sm font-medium sm:col-span-2">Project name<input required minLength={2} maxLength={200} value={projectName} onChange={(event) => setProjectName(event.target.value)} className="form-input" placeholder="e.g. Health programs" /></label><label className="text-sm font-medium sm:col-span-2">Service area<Select value={projectService} onValueChange={(value) => setProjectService(value as ServiceType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{serviceTypes.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label><label className="text-sm font-medium sm:col-span-2">Description <span className="font-normal text-slate-400">(optional)</span><textarea value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} maxLength={3000} className="form-input min-h-16" /></label><div className="flex justify-end sm:col-span-2"><button type="button" disabled={projectSaving} className="rounded-lg bg-[#6722a2] px-3 py-2 text-xs font-bold text-white disabled:opacity-60" onClick={() => void createProject()}>{projectSaving ? "Creating…" : "Create and select project"}</button></div></fieldset>}
        <label className="block text-sm font-medium sm:col-span-2">Task title<input className="form-input" name="title" required minLength={2} maxLength={240} placeholder="e.g. Prepare teacher training materials" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Description <span className="font-normal text-slate-400">(optional)</span><textarea className="form-input min-h-24 resize-y" name="description" maxLength={3000} /></label>
        <label className="block text-sm font-medium">Priority<Select name="priority" defaultValue="NORMAL"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{[["LOW", "Low"], ["NORMAL", "Normal"], ["HIGH", "High"], ["URGENT", "Urgent"]].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label>
        <label className="block text-sm font-medium">Due date<input className="form-input" name="dueDate" type="date" /></label>
        <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">Assign to <span className="font-normal text-slate-400">(optional)</span></legend><div className="mt-2 grid max-h-40 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2">{members.map((member) => <label key={member.id} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50"><input className="accent-[#6722a2]" type="checkbox" checked={selected.includes(member.id)} onChange={() => toggleMember(member.id)} /><span className="min-w-0"><span className="block truncate font-medium">{member.displayName}</span><span className="block truncate text-[11px] text-slate-500">{member.role === "ADMIN" ? "Admin" : "Staff"}</span></span></label>)}</div></fieldset>
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving || projectsLoading || !selectedProjectId || showProjectForm} type="submit">{saving ? "Creating…" : "Create task"}</button></div>
      </form>
    </section>
  </div>;
}
