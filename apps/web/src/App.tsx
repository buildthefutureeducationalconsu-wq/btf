import { Navigate, Route, Routes } from "react-router";
import { AdminLoginPage, AdminStaffPage } from "./connect/AdminPages.js";
import { PublicCardPage } from "./connect/PublicCardPage.js";

function Welcome() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f3f8] px-6 text-center text-slate-700">
      <div className="max-w-md">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#6722a2] text-sm font-black text-white">BTF</span>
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
      <Route path="/admin/staff" element={<AdminStaffPage />} />
      <Route path="/admin" element={<Navigate to="/admin/staff" replace />} />
      <Route path="/" element={<Welcome />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
