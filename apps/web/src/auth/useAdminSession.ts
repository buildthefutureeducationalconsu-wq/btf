import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { requestApi } from "../lib/api.js";
import type { AdminUser } from "./types.js";

export function useAdminSession() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    requestApi<{ user: AdminUser }>("/auth/me")
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch(() => {
        if (active) navigate("/admin/login", { replace: true });
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  return { user, checking };
}
