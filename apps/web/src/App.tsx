import { Navigate, Route, Routes } from "react-router";
import { BtfLogo } from "./components/BtfLogo.js";
import { AdminLoginPage } from "./auth/AdminLoginPage.js";
import { ConnectStaffPage } from "./connect/ConnectStaffPage.js";
import { ConnectLayout } from "./connect/ConnectLayout.js";
import { ConnectCardsPage, ConnectOverviewPage, ConnectPlaceholderPage } from "./connect/pages/ConnectPages.js";
import { ConnectEventsPage } from "./connect/pages/ConnectEventsPage.js";
import { ConnectLeadsPage } from "./connect/pages/ConnectLeadsPage.js";
import { PublicCardPage } from "./connect/PublicCardPage.js";
import { TeamPage } from "./workspace/TeamPage.js";
import { TasksPage } from "./workspace/TasksPage.js";
import { ProjectDetailPage, ProjectsPage } from "./workspace/ProjectsPage.js";
import { ResearchPage } from "./workspace/ResearchPage.js";
import { StudentCaseDetailPage, StudentCasesPage } from "./workspace/StudentCasesPage.js";
import { ActivityPage } from "./workspace/Activity.js";
import { TaskDetailPage } from "./workspace/TaskDetailPage.js";
import { ChatPage } from "./chat/ChatPage.js";
import { HomePage } from "./workspace/HomePage.js";
import { SettingsPage } from "./workspace/SettingsPage.js";

function Welcome() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f3f8] px-6 text-center text-slate-700">
      <div className="max-w-md">
        <BtfLogo className="mx-auto h-20 w-[260px]" />
        <h1 className="mt-4 text-2xl font-bold">BTF Connect</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Staff smart-card profiles will open here when someone taps or scans a card.</p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/c/:token" element={<PublicCardPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/connect" element={<ConnectLayout />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<ConnectOverviewPage />} />
        <Route path="staff" element={<ConnectStaffPage />} />
        <Route path="cards" element={<ConnectCardsPage />} />
        <Route path="events" element={<ConnectEventsPage />} />
        <Route path="leads" element={<ConnectLeadsPage />} />
        <Route path="analytics" element={<ConnectPlaceholderPage title="Analytics" />} />
      </Route>
      <Route path="/admin/tasks" element={<ConnectLayout />}><Route index element={<TasksPage />} /></Route>
      <Route path="/admin/tasks/:taskId" element={<ConnectLayout />}><Route index element={<TaskDetailPage />} /></Route>
      <Route path="/admin/activity" element={<ConnectLayout />}><Route index element={<ActivityPage />} /></Route>
      <Route path="/admin/projects" element={<ConnectLayout />}><Route index element={<ProjectsPage />} /></Route>
      <Route path="/admin/projects/:projectId" element={<ConnectLayout />}><Route index element={<ProjectDetailPage />} /></Route>
      <Route path="/admin/team" element={<ConnectLayout />}><Route index element={<TeamPage />} /></Route>
      <Route path="/admin/research" element={<ConnectLayout />}><Route index element={<ResearchPage />} /></Route>
      <Route path="/admin/cases" element={<ConnectLayout />}><Route index element={<StudentCasesPage />} /></Route>
      <Route path="/admin/cases/:caseId" element={<ConnectLayout />}><Route index element={<StudentCaseDetailPage />} /></Route>
      <Route path="/admin/chat" element={<ConnectLayout />}><Route index element={<ChatPage />} /></Route>
      <Route path="/admin/home" element={<ConnectLayout />}><Route index element={<HomePage />} /></Route>
      <Route path="/admin/settings" element={<ConnectLayout />}><Route index element={<SettingsPage />} /></Route>
      <Route path="/admin/staff" element={<Navigate to="/admin/connect/staff" replace />} />
      <Route path="/admin" element={<Navigate to="/admin/home" replace />} />
      <Route path="/" element={<Welcome />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
