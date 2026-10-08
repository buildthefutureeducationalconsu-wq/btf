import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { ShieldCheck } from "lucide-react";
import { BtfLogo } from "../components/BtfLogo.js";
import { requestApi } from "../lib/api.js";
import type { AdminUser } from "./types.js";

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
      navigate("/admin/connect/overview", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f3f8] px-5 py-10 text-slate-900">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-[0_18px_60px_rgba(42,20,61,0.10)] sm:p-9">
        <div className="flex items-center gap-3">
          <span className="inline-flex shrink-0 items-center rounded-xl bg-white px-2 py-1"><BtfLogo className="h-10 w-[144px]" /></span>
          <span><span className="block text-sm font-bold">BTF Connect</span><span className="block text-xs text-slate-500">Staff &amp; cards</span></span>
        </div>
        <div className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8a42c4]">BTF Connect admin</p>
          <h1 className="mt-2 text-2xl font-bold">Sign in to manage staff cards</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Use the admin account created for this BTF workspace.</p>
        </div>
        <form className="mt-6 space-y-4" onSubmit={signIn}>
          <label className="block text-sm font-medium">Email<input className="form-input" name="email" type="email" autoComplete="username" required /></label>
          <label className="block text-sm font-medium">Password<input className="form-input" name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="text-sm font-medium text-red-700" role="alert">{error}</p>}
          <button className="min-h-12 w-full rounded-xl bg-[#6722a2] px-4 text-sm font-bold text-white transition hover:bg-[#541985] disabled:opacity-60" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
        </form>
        <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={15} /> Admin-only access. Sessions expire after seven days.</p>
      </section>
    </main>
  );
}
