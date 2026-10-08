export type AdminCardLink = { id: string; source: "NFC" | "QR"; isActive: boolean; url: string };
export type AdminCard = {
  id: string;
  serialNumber: string | null;
  status: "ACTIVE" | "DISABLED" | "LOST" | "REPLACED";
  trackingLinks: AdminCardLink[];
};
export type AdminStaff = {
  id: string;
  fullName: string;
  jobTitle: string;
  bio: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  isActive: boolean;
  cards: AdminCard[];
};
