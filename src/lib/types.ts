// Hand-written to mirror supabase/migrations. There is no codegen step: the
// schema is small enough that a generated 3k-line file would cost more than it
// saves. If you change a migration, change this.

export type StaffRole = "admin" | "reception" | "coach";

export type Section =
  | "clients"
  | "bookings"
  | "resources"
  | "finance"
  | "equipment"
  | "staff"
  | "reports";

export type ClientStatus = "active" | "inactive" | "blocked";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: StaffRole;
  is_admin: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Client = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  status: ClientStatus;
  notes: string | null;
  last_seen_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

// ---- Display labels (Turkish UI) -------------------------------------------
export const SECTION_LABELS: Record<Section, string> = {
  clients: "Üyeler",
  bookings: "Rezervasyonlar",
  resources: "Kortlar & Alanlar",
  finance: "Finans",
  equipment: "Ekipman",
  staff: "Personel",
  reports: "Raporlar",
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: "Yönetici",
  reception: "Resepsiyon",
  coach: "Antrenör",
};

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  active: "Aktif",
  inactive: "Pasif",
  blocked: "Engelli",
};

export const ALL_SECTIONS: Section[] = [
  "clients",
  "bookings",
  "resources",
  "finance",
  "equipment",
  "staff",
  "reports",
];
