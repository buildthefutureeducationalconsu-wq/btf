import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { requestApi } from "../lib/api.js";
import { useAdminSession } from "../auth/useAdminSession.js";

type SettingsData = {
  profile: {
    id: string;
    email: string;
    displayName: string;
    role: "ADMIN" | "STAFF";
    avatarColor: string;
    createdAt: string;
  };
  preferences: {
    deadlineThresholdHours: number;
    alertOnOverdue: boolean;
    alertOnMilestones: boolean;
    alertOnTaskActivity: boolean;
    emailDigestEnabled: boolean;
    emailOnAssignment: boolean;
  };
  workspace: {
    organizationName: string;
    tagline: string;
    headquarters: string;
    countryCode: string;
    website: string;
    supportPhone: string;
    supportEmail: string;
    primaryCurrency: string;
    operatingCurrency: string;
    alternativeCurrencies: string[];
    scrumTime: string;
    workingHoursStart: string;
    workingHoursEnd: string;
    workingDays: string[];
  };
};

const AVATAR_COLORS = [
  { name: "Purple", hex: "#6722a2" },
  { name: "Orange", hex: "#f58220" },
  { name: "Blue", hex: "#0284c7" },
  { name: "Emerald", hex: "#16a34a" },
  { name: "Rose", hex: "#e11d48" },
  { name: "Violet", hex: "#8b5cf6" },
  { name: "Slate", hex: "#475569" },
  { name: "Amber", hex: "#d97706" },
];

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "B"
  );
}

export function SettingsPage() {
  const { user } = useAdminSession();
  const [activeTab, setActiveTab] = useState<"PROFILE" | "SECURITY" | "NOTIFICATIONS" | "WORKSPACE">("PROFILE");
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Profile Form State
  const [displayName, setDisplayName] = useState("");
  const [avatarColor, setAvatarColor] = useState("#6722a2");
  const [savingProfile, setSavingProfile] = useState(false);

  // Security Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // Notification Preferences State
  const [preferences, setPreferences] = useState<SettingsData["preferences"]>({
    deadlineThresholdHours: 24,
    alertOnOverdue: true,
    alertOnMilestones: true,
    alertOnTaskActivity: true,
    emailDigestEnabled: true,
    emailOnAssignment: true,
  });
  const [savingPreferences, setSavingPreferences] = useState(false);

  // Workspace Settings State (Admin)
  const [workspace, setWorkspace] = useState<SettingsData["workspace"]>({
    organizationName: "",
    tagline: "",
    headquarters: "",
    countryCode: "GH",
    website: "",
    supportPhone: "",
    supportEmail: "",
    primaryCurrency: "USD",
    operatingCurrency: "GHS",
    alternativeCurrencies: ["GBP", "EUR", "CAD"],
    scrumTime: "09:00",
    workingHoursStart: "08:30",
    workingHoursEnd: "17:30",
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  });
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const res = await requestApi<SettingsData>("/auth/settings");
      setData(res);
      setDisplayName(res.profile.displayName);
      setAvatarColor(res.profile.avatarColor || "#6722a2");
      setPreferences(res.preferences);
      setWorkspace(res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  // Flash message helper
  function notifySuccess(msg: string) {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage("");
    }, 4000);
  }

  // 1. Save Profile
  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingProfile(true);
    setError("");
    try {
      await requestApi("/auth/settings/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: displayName.trim(), avatarColor }),
      });
      notifySuccess("Profile details updated successfully.");
      await loadSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  // 2. Change Password
  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await requestApi("/auth/settings/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notifySuccess("Password changed successfully. Your account is secured.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to change password.");
    } finally {
      setSavingPassword(false);
    }
  }

  // 3. Save Notification Preferences
  async function handleSavePreferences(newPrefs: Partial<SettingsData["preferences"]>) {
    const merged = { ...preferences, ...newPrefs };
    setPreferences(merged);
    setSavingPreferences(true);
    try {
      await requestApi("/auth/settings/preferences", {
        method: "PATCH",
        body: JSON.stringify(merged),
      });
      notifySuccess("Notification preferences saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preferences.");
    } finally {
      setSavingPreferences(false);
    }
  }

  // 4. Save Workspace Settings (Admin)
  async function handleSaveWorkspace(e: FormEvent) {
    e.preventDefault();
    setSavingWorkspace(true);
    setError("");
    try {
      await requestApi("/auth/settings/workspace", {
        method: "PATCH",
        body: JSON.stringify(workspace),
      });
      notifySuccess("Organization and workspace settings updated.");
      await loadSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update workspace settings.");
    } finally {
      setSavingWorkspace(false);
    }
  }

  const isAdmin = user?.role === "ADMIN";

  return (
    <section className="py-7 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <header className="border-b border-slate-200/80 pb-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-[#6722a2]">
            <Sparkles size={12} /> Account & Workspace
          </span>
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Settings & Preferences
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          Manage your personal profile, security credentials, notification rules, and workspace defaults.
        </p>
      </header>

      {/* Success Notification Alert */}
      {successMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 animate-in fade-in">
          <CheckCircle2 size={16} className="text-emerald-600" />
          {successMessage}
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="py-20 text-center text-xs text-slate-400">Loading settings…</div>
      )}

      {data && !loading && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Settings Tabs Sidebar (4 cols) */}
          <aside className="md:col-span-4 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab("PROFILE")}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                activeTab === "PROFILE"
                  ? "bg-[#6722a2] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <User size={16} />
              <div>
                <p>My Profile</p>
                <span className={`text-[10px] font-normal ${activeTab === "PROFILE" ? "text-white/70" : "text-slate-400"}`}>
                  Display name & avatar
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("SECURITY")}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                activeTab === "SECURITY"
                  ? "bg-[#6722a2] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Lock size={16} />
              <div>
                <p>Security & Password</p>
                <span className={`text-[10px] font-normal ${activeTab === "SECURITY" ? "text-white/70" : "text-slate-400"}`}>
                  Change account password
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("NOTIFICATIONS")}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                activeTab === "NOTIFICATIONS"
                  ? "bg-[#6722a2] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Bell size={16} />
              <div>
                <p>Notifications</p>
                <span className={`text-[10px] font-normal ${activeTab === "NOTIFICATIONS" ? "text-white/70" : "text-slate-400"}`}>
                  Deadline rules & email alerts
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("WORKSPACE")}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                activeTab === "WORKSPACE"
                  ? "bg-[#6722a2] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Building2 size={16} />
              <div>
                <p>Workspace & Org</p>
                <span className={`text-[10px] font-normal ${activeTab === "WORKSPACE" ? "text-white/70" : "text-slate-400"}`}>
                  {isAdmin ? "Company details & currencies" : "Organization overview"}
                </span>
              </div>
            </button>
          </aside>

          {/* Settings Tab Panels (8 cols) */}
          <main className="md:col-span-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            {/* TAB 1: MY PROFILE */}
            {activeTab === "PROFILE" && (
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Personal Information</h2>
                  <p className="text-xs text-slate-500">Your profile details across BTF Workspace and team chat.</p>
                </div>

                {/* Avatar Preview & Color Picker */}
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  <span
                    className="grid size-14 place-items-center rounded-full text-base font-bold text-white shadow-sm"
                    style={{ backgroundColor: avatarColor }}
                  >
                    {initials(displayName || "BTF")}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Avatar Accent Color</h4>
                    <p className="text-[11px] text-slate-500">Choose your initials badge color in team comments and chat</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {AVATAR_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setAvatarColor(c.hex)}
                          className={`size-6 rounded-full transition-transform hover:scale-110 flex items-center justify-center ${
                            avatarColor === c.hex ? "ring-2 ring-slate-900 ring-offset-2" : ""
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        >
                          {avatarColor === c.hex && <Check size={12} className="text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Display Name</label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#6722a2] focus:ring-1 focus:ring-[#6722a2]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700">Email Address</label>
                    <input
                      type="email"
                      disabled
                      value={data.profile.email}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs text-slate-500 cursor-not-allowed"
                    />
                    <p className="mt-1 text-[10px] text-slate-400">Email is linked to your workspace account identity.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="block text-xs font-bold text-slate-700">Account Role</span>
                      <span className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-bold text-[#6722a2]">
                        <Shield size={13} />
                        {data.profile.role === "ADMIN" ? "Workspace Administrator" : "Staff Member"}
                      </span>
                    </div>

                    <div>
                      <span className="block text-xs font-bold text-slate-700">Member Since</span>
                      <span className="mt-1 inline-block text-xs text-slate-600">
                        {new Date(data.profile.createdAt).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6722a2] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#531b83] disabled:opacity-50"
                  >
                    <Save size={14} />
                    {savingProfile ? "Saving…" : "Save Changes"}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: SECURITY & PASSWORD */}
            {activeTab === "SECURITY" && (
              <form onSubmit={handleChangePassword} className="space-y-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Security & Credentials</h2>
                  <p className="text-xs text-slate-500">Update your account password with strong Argon2 encryption.</p>
                </div>

                {passwordError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    {passwordError}
                  </div>
                )}

                <div className="space-y-4">
                  {/* Current Password */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Current Password</label>
                    <div className="relative mt-1">
                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter your current password"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-10 text-xs outline-none focus:border-[#6722a2]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700">New Password</label>
                    <div className="relative mt-1">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-10 text-xs outline-none focus:border-[#6722a2]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#6722a2]"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1 text-[11px] text-slate-500">
                  <p className="font-semibold text-slate-700">Password Checklist:</p>
                  <p className={newPassword.length >= 8 ? "text-emerald-600 font-medium" : ""}>
                    • At least 8 characters in length
                  </p>
                  <p className={newPassword && newPassword === confirmPassword ? "text-emerald-600 font-medium" : ""}>
                    • Passwords must match
                  </p>
                </div>

                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6722a2] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#531b83] disabled:opacity-50"
                  >
                    <KeyRound size={14} />
                    {savingPassword ? "Updating…" : "Change Password"}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: NOTIFICATION PREFERENCES */}
            {activeTab === "NOTIFICATIONS" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Notification Preferences</h2>
                    <p className="text-xs text-slate-500">
                      Configure your in-app alert thresholds and email notification triggers.
                    </p>
                  </div>
                  {savingPreferences && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-[#6722a2] animate-pulse">
                      Saving…
                    </span>
                  )}
                </div>

                {/* Deadline Warning Threshold */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">Deadline Warning Alert Timing</h4>
                      <p className="text-[11px] text-slate-500">
                        How far in advance the in-app Bell alerts you about approaching task deadlines
                      </p>
                    </div>
                    <select
                      value={preferences.deadlineThresholdHours}
                      onChange={(e) =>
                        handleSavePreferences({ deadlineThresholdHours: Number(e.target.value) })
                      }
                      className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs outline-none"
                    >
                      <option value={12}>12 hours before</option>
                      <option value={24}>24 hours before (Default)</option>
                      <option value={48}>48 hours before</option>
                    </select>
                  </div>
                </div>

                {/* In-App Alerts List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    In-App Bell Alerts
                  </h4>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50/50 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Overdue Task Warnings</p>
                      <p className="text-[11px] text-slate-500">
                        Alert prominently when a task is past its designated due date
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.alertOnOverdue}
                      onChange={(e) => handleSavePreferences({ alertOnOverdue: e.target.checked })}
                      className="size-4 accent-[#6722a2] rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50/50 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Student Case Milestones</p>
                      <p className="text-[11px] text-slate-500">
                        Alert when a student case advances to Offer Received, Visa Processing, or Enrolled
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.alertOnMilestones}
                      onChange={(e) => handleSavePreferences({ alertOnMilestones: e.target.checked })}
                      className="size-4 accent-[#6722a2] rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50/50 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Task Activity & Comments</p>
                      <p className="text-[11px] text-slate-500">
                        Alert when teammates comment or log updates on your assigned tasks
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.alertOnTaskActivity}
                      onChange={(e) =>
                        handleSavePreferences({ alertOnTaskActivity: e.target.checked })
                      }
                      className="size-4 accent-[#6722a2] rounded"
                    />
                  </label>
                </div>

                {/* Email Notifications */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Email Notifications
                  </h4>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50/50 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Email on Task Assignment</p>
                      <p className="text-[11px] text-slate-500">
                        Send an email notification when a new task is assigned to you
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.emailOnAssignment}
                      onChange={(e) =>
                        handleSavePreferences({ emailOnAssignment: e.target.checked })
                      }
                      className="size-4 accent-[#6722a2] rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50/50 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Daily Morning Briefing Digest</p>
                      <p className="text-[11px] text-slate-500">
                        Receive a daily morning summary of tasks due and active student follow-ups
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.emailDigestEnabled}
                      onChange={(e) =>
                        handleSavePreferences({ emailDigestEnabled: e.target.checked })
                      }
                      className="size-4 accent-[#6722a2] rounded"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* TAB 4: WORKSPACE & ORGANIZATION */}
            {activeTab === "WORKSPACE" && (
              <form onSubmit={handleSaveWorkspace} className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Workspace & Organization</h2>
                    <p className="text-xs text-slate-500">
                      Company profiles, primary business currencies, and working schedules.
                    </p>
                  </div>
                  {!isAdmin && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      Read-Only (Staff)
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700">Organization Name</label>
                      <input
                        type="text"
                        disabled={!isAdmin}
                        value={workspace.organizationName}
                        onChange={(e) =>
                          setWorkspace((prev) => ({ ...prev, organizationName: e.target.value }))
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#6722a2] disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700">Headquarters / Country</label>
                      <input
                        type="text"
                        disabled={!isAdmin}
                        value={workspace.headquarters}
                        onChange={(e) =>
                          setWorkspace((prev) => ({ ...prev, headquarters: e.target.value }))
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#6722a2] disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700">Official Website</label>
                      <input
                        type="url"
                        disabled={!isAdmin}
                        value={workspace.website}
                        onChange={(e) =>
                          setWorkspace((prev) => ({ ...prev, website: e.target.value }))
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#6722a2] disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700">WhatsApp / Support Line</label>
                      <input
                        type="text"
                        disabled={!isAdmin}
                        value={workspace.supportPhone}
                        onChange={(e) =>
                          setWorkspace((prev) => ({ ...prev, supportPhone: e.target.value }))
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#6722a2] disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  {/* Currencies */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800">Operational Currencies</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Primary International Currency
                        </label>
                        <select
                          disabled={!isAdmin}
                          value={workspace.primaryCurrency}
                          onChange={(e) =>
                            setWorkspace((prev) => ({ ...prev, primaryCurrency: e.target.value }))
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 disabled:bg-slate-100"
                        >
                          <option value="USD">USD ($) — United States Dollar</option>
                          <option value="GBP">GBP (£) — British Pound</option>
                          <option value="EUR">EUR (€) — Euro</option>
                          <option value="CAD">CAD ($) — Canadian Dollar</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Local Operating Currency
                        </label>
                        <select
                          disabled={!isAdmin}
                          value={workspace.operatingCurrency}
                          onChange={(e) =>
                            setWorkspace((prev) => ({ ...prev, operatingCurrency: e.target.value }))
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 disabled:bg-slate-100"
                        >
                          <option value="GHS">GHS (GH₵) — Ghanaian Cedi</option>
                          <option value="NGN">NGN (₦) — Nigerian Naira</option>
                          <option value="KES">KES (KSh) — Kenyan Shilling</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Working Hours & Standup */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800">Workday & Standup Schedule</h4>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Daily Scrum Time
                        </label>
                        <input
                          type="time"
                          disabled={!isAdmin}
                          value={workspace.scrumTime}
                          onChange={(e) =>
                            setWorkspace((prev) => ({ ...prev, scrumTime: e.target.value }))
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Work Start
                        </label>
                        <input
                          type="time"
                          disabled={!isAdmin}
                          value={workspace.workingHoursStart}
                          onChange={(e) =>
                            setWorkspace((prev) => ({ ...prev, workingHoursStart: e.target.value }))
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">
                          Work End
                        </label>
                        <input
                          type="time"
                          disabled={!isAdmin}
                          value={workspace.workingHoursEnd}
                          onChange={(e) =>
                            setWorkspace((prev) => ({ ...prev, workingHoursEnd: e.target.value }))
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex justify-end border-t border-slate-100 pt-4">
                    <button
                      type="submit"
                      disabled={savingWorkspace}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6722a2] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#531b83] disabled:opacity-50"
                    >
                      <Save size={14} />
                      {savingWorkspace ? "Saving…" : "Save Workspace Defaults"}
                    </button>
                  </div>
                )}
              </form>
            )}
          </main>
        </div>
      )}
    </section>
  );
}
