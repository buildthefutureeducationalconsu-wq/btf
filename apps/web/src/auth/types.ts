export type AdminUser = {
  id: string;
  email: string;
  displayName: string;
  role: "ADMIN" | "STAFF";
  permissions: string[];
};
