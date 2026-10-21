












function ProjectTaskList({ tasks, workingTaskId, onStatusChange }: { tasks: ProjectTask[]; workingTaskId: string; onStatusChange: (task: ProjectTask, status: ProjectTask["status"]) => void }) {
  return <ul className="divide-y divide-slate-100">{tasks.map((task) => <li key={task.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_140px_180px] md:items-center"><TaskSummary task={task} /><p className="flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays size={14} />{dateLabel(task.dueDate)}</p><TaskStatusSelect task={task} working={workingTaskId === task.id} onChange={onStatusChange} /></li>)}</ul>;
}

const boardColumns: Array<{ status: ProjectTask["status"]; title: string }> = [
  { status: "TODO", title: "To do" },
  { status: "IN_PROGRESS", title: "In progress" },
  { status: "REVIEW", title: "Review" },
  { status: "BLOCKED", title: "Blocked" },
  { status: "DONE", title: "Done" },
];

function ProjectTaskBoard({ tasks, workingTaskId, onStatusChange }: { tasks: ProjectTask[]; workingTaskId: string; onStatusChange: (task: ProjectTask, status: ProjectTask["status"]) => void }) {
  return <div className="overflow-x-auto p-4"><div className="grid min-w-[1100px] grid-cols-5 items-start gap-3">{boardColumns.map((column) => {
    const columnTasks = tasks.filter((task) => task.status === column.status);
    return <section key={column.status} className="min-h-64 rounded-xl bg-[#f8f7f5] p-2.5" aria-label={`${column.title}, ${columnTasks.length} tasks`}>
      <header className="flex items-center justify-between px-1 pb-2.5"><h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">{column.title}</h3><span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">{columnTasks.length}</span></header>
      <ul className="space-y-2">{columnTasks.map((task) => <li key={task.id} className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(20,20,20,0.03)]"><div className="flex items-start justify-between gap-2"><h4 className="text-sm font-semibold leading-5 text-slate-900">{task.title}</h4><span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${task.priority === "URGENT" ? "bg-red-50 text-red-700" : task.priority === "HIGH" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-500"}`}>{task.priority === "NORMAL" ? "Normal" : task.priority}</span></div>{task.description && <p className="mt-1 line-clamp-3 text-xs leading-4 text-slate-500">{task.description}</p>}<div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5"><span className="flex min-w-0 items-center gap-1 text-[10px] text-slate-500"><CalendarDays size={12} /><span className="truncate">{dateLabel(task.dueDate)}</span></span><span className="max-w-[100px] truncate text-[10px] font-medium text-slate-500" title={task.assignees.map((assignee) => assignee.user.displayName).join(", ")}>{task.assignees.length ? task.assignees.map((assignee) => assignee.user.displayName.split(" ")[0]).join(", ") : "Unassigned"}</span></div><TaskStatusSelect task={task} working={workingTaskId === task.id} onChange={onStatusChange} compact /></li>)}</ul>
    </section>;
  })}</div></div>;
}

function ProjectTaskCalendar({ tasks, workingTaskId, onStatusChange }: { tasks: ProjectTask[]; workingTaskId: string; onStatusChange: (task: ProjectTask, status: ProjectTask["status"]) => void }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - mondayOffset);
  const days = Array.from({ length: 42 }, (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index));
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const taskDays = new Map<string, ProjectTask[]>();
  for (const task of tasks) {
    if (!task.dueDate) continue;
    const key = task.dueDate.slice(0, 10);
    taskDays.set(key, [...(taskDays.get(key) ?? []), task]);
  }
  const noDateCount = tasks.filter((task) => !task.dueDate).length;
  const monthTitle = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return <div className="p-4">
    <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-semibold">{monthTitle}</h3><p className="mt-0.5 text-xs text-slate-500">Tasks appear on their due date.</p></div><div className="flex gap-1"><button aria-label="Previous month" className="grid size-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><button aria-label="Next month" className="grid size-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div></div>
    <div className="overflow-x-auto"><div className="grid min-w-[700px] grid-cols-7 border-l border-t border-slate-200">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="border-b border-r border-slate-200 bg-[#f8f7f5] px-2 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">{day}</div>)}{days.map((day) => {
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      const dayTasks = taskDays.get(key) ?? [];
      const currentMonth = day.getMonth() === month.getMonth();
      const today = key === todayKey;
      return <div key={key} className={`min-h-28 border-b border-r border-slate-200 p-1.5 ${currentMonth ? "bg-white" : "bg-slate-50/70"}`}><span className={`grid size-6 place-items-center rounded-full text-[11px] ${today ? "bg-[#6722a2] font-bold text-white" : currentMonth ? "text-slate-700" : "text-slate-300"}`}>{day.getDate()}</span><ul className="mt-1 space-y-1">{dayTasks.slice(0, 3).map((task) => <li key={task.id} className="rounded-md border border-violet-100 bg-violet-50 px-1.5 py-1"><p className="truncate text-[10px] font-semibold text-violet-900" title={task.title}>{task.title}</p><TaskStatusSelect task={task} working={workingTaskId === task.id} onChange={onStatusChange} compact /></li>)}{dayTasks.length > 3 && <li className="px-1 text-[9px] font-medium text-slate-500">+{dayTasks.length - 3} more</li>}</ul></div>;
    })}</div></div>
    {noDateCount > 0 && <p className="mt-3 text-xs text-slate-500">{noDateCount} {noDateCount === 1 ? "task has" : "tasks have"} no due date and {noDateCount === 1 ? "is" : "are"} not shown on the calendar.</p>}
  </div>;
}

function TaskSummary({ task }: { task: ProjectTask }) {
  return <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{task.title}</h3><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{task.priority.toLowerCase()}</span></div>{task.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{task.description}</p>}<p className="mt-1 text-xs text-slate-400">Assigned to {task.assignees.length ? task.assignees.map((assignee) => assignee.user.displayName).join(", ") : "no one yet"}</p></div>;
}

function TaskStatusSelect({ task, working, onChange, compact = false }: { task: ProjectTask; working: boolean; onChange: (task: ProjectTask, status: ProjectTask["status"]) => void; compact?: boolean }) {
  return <label className={compact ? "mt-2 block" : "block"}><span className="sr-only">Status for {task.title}</span><select aria-label={`Status for ${task.title}`} disabled={working} className={`${compact ? "w-full border-0 bg-transparent px-0 py-0.5 text-[10px]" : "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"} font-semibold text-slate-600 disabled:opacity-50`} value={task.status} onChange={(event) => onChange(task, event.target.value as ProjectTask["status"])}><option value="TODO">To do</option><option value="IN_PROGRESS">In progress</option><option value="REVIEW">Review</option><option value="BLOCKED">Blocked</option><option value="DONE">Done</option></select></label>;
}

function ProjectMetric({ label, value, icon, detail }: { label: string; value: string; icon: ReactNode; detail?: string }) {
  return <div className="flex items-center gap-3 rounded-2xl border border-[#efebe7] bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f2e8fb] text-[#6722a2]">{icon}</span><div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-0.5 text-2xl font-bold">{value}</p>{detail && <p className="mt-1 text-[11px] text-slate-500">{detail}</p>}</div></div>;
}

function DetailMetric({ label, value, detail }: { label: string; value: string; detail: ReactNode }) {
  return <div className="min-w-0 rounded-2xl border border-[#efebe7] bg-white p-4"><p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-2 truncate text-sm font-semibold text-slate-900">{value}</p><div className="mt-2">{detail}</div></div>;
}

function CreateProjectDialog({ options, onClose, onCreated }: { options: ProjectOptions; onClose: () => void; onCreated: (project: ProjectSummary) => Promise<void> }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [organizationChoice, setOrganizationChoice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    const values = new FormData(event.currentTarget);
    const payload = {
      name: values.get("name"),
      ...(organizationChoice === "__new__" ? { organizationName: values.get("organizationName") } : organizationChoice ? { organizationId: organizationChoice } : {}),
      serviceType: values.get("serviceType"), description: values.get("description"), status: values.get("status"),
      ownerId: values.get("ownerId") || undefined, startDate: values.get("startDate") || undefined, dueDate: values.get("dueDate") || undefined,
    };
    try {
      const project = await requestApi<ProjectSummary>("/projects", { method: "POST", body: JSON.stringify(payload) });
      await onCreated(project);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create project."); }
    finally { setSaving(false); }
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="new-project-heading">
      <header className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#8a42c4]">Project setup</p><h2 className="mt-1 text-xl font-bold" id="new-project-heading">Create a project</h2><p className="mt-1 text-sm text-slate-500">Start an internal initiative or client engagement.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
      <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
        <label className="block text-sm font-medium sm:col-span-2">Project name<input className="form-input" name="name" required minLength={2} maxLength={200} placeholder="e.g. Teacher training rollout" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Client or organization<select className="form-input" value={organizationChoice} onChange={(event) => setOrganizationChoice(event.target.value)}><option value="">BTF internal workspace</option>{options.organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}<option value="__new__">Add a new organization…</option></select></label>
        {organizationChoice === "__new__" && <label className="block text-sm font-medium sm:col-span-2">Organization name<input className="form-input" name="organizationName" required minLength={2} maxLength={200} placeholder="School, institution, or client" /></label>}
        <label className="block text-sm font-medium">Service area<select className="form-input" name="serviceType" defaultValue="EDUCATIONAL_CONSULTANCY">{Object.entries(serviceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="block text-sm font-medium">Project owner<select className="form-input" name="ownerId" defaultValue=""><option value="">You (project creator)</option>{options.members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label>
        <label className="block text-sm font-medium">Status<select className="form-input" name="status" defaultValue="PLANNED">{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
        <span aria-hidden="true" />
        <label className="block text-sm font-medium">Start date<input className="form-input" name="startDate" type="date" /></label>
        <label className="block text-sm font-medium">Due date<input className="form-input" name="dueDate" type="date" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Description <span className="font-normal text-slate-400">(optional)</span><textarea className="form-input min-h-24 resize-y" name="description" maxLength={3000} placeholder="What does this project deliver?" /></label>
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Creating…" : "Create project"}</button></div>
      </form>
    </section>
  </div>;
}

function EditProjectDialog({ project, options, onClose, onSaved }: { project: ProjectDetail; options: ProjectOptions; onClose: () => void; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const owners = options.members.some((member) => member.id === project.owner.id)
    ? options.members
    : [{ ...project.owner, role: "STAFF" as const }, ...options.members];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const values = new FormData(event.currentTarget);
    try {
      await requestApi(`/projects/${project.id}`, { method: "PATCH", body: JSON.stringify({
        name: values.get("name"), description: values.get("description"), serviceType: values.get("serviceType"),
        status: values.get("status"), ownerId: values.get("ownerId"), startDate: values.get("startDate") || null, dueDate: values.get("dueDate") || null,
      }) });
      await onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update project."); }
    finally { setSaving(false); }
  }
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="edit-project-heading">
    <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold" id="edit-project-heading">Edit project</h2><p className="mt-1 text-sm text-slate-500">Update ownership, status, and project dates.</p></div><button aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18} /></button></header>
    <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <label className="block text-sm font-medium sm:col-span-2">Project name<input className="form-input" name="name" required minLength={2} maxLength={200} defaultValue={project.name} /></label>
      <label className="block text-sm font-medium">Service area<select className="form-input" name="serviceType" defaultValue={project.serviceType}>{Object.entries(serviceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block text-sm font-medium">Owner<select className="form-input" name="ownerId" defaultValue={project.owner.id}>{owners.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label>
      <label className="block text-sm font-medium">Status<select className="form-input" name="status" defaultValue={project.status}>{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
      <span aria-hidden="true" />
      <label className="block text-sm font-medium">Start date<input className="form-input" name="startDate" type="date" defaultValue={project.startDate?.slice(0, 10) ?? ""} /></label>
      <label className="block text-sm font-medium">Due date<input className="form-input" name="dueDate" type="date" defaultValue={project.dueDate?.slice(0, 10) ?? ""} /></label>
      <label className="block text-sm font-medium sm:col-span-2">Description<textarea className="form-input min-h-24 resize-y" name="description" maxLength={3000} defaultValue={project.description ?? ""} /></label>
      {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
      <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold" onClick={onClose} type="button">Cancel</button><button className="rounded-xl bg-[#6722a2] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving…" : "Save changes"}</button></div>
    </form>
  </section></div>;
}
