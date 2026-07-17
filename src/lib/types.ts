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

export type BookingStatus = "confirmed" | "completed" | "cancelled" | "no_show";
export type PaymentMethod = "cash" | "card" | "transfer" | "other";
export type LedgerKind =
  | "charge"
  | "payment"
  | "refund"
  | "package_purchase"
  | "adjustment";
export type ExpenseCategory =
  | "salary"
  | "rent"
  | "utilities"
  | "equipment"
  | "maintenance"
  | "marketing"
  | "other";
export type EquipmentCondition = "new" | "good" | "worn" | "broken" | "retired";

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

export type ActivityType = {
  id: string;
  name: string;
  slug: string;
  default_minutes: number;
  needs_coach: boolean;
  color: string | null;
  is_active: boolean;
  sort_order: number;
};

export type Resource = {
  id: string;
  name: string;
  activity_type_id: string | null;
  capacity: number;
  /** Kuruş. Always integer money — see 0006's header. */
  hourly_rate: number;
  is_active: boolean;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type Booking = {
  id: string;
  resource_id: string;
  client_id: string | null;
  coach_id: string | null;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  /** Kuruş, copied at booking time so history doesn't reprice. */
  price: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type LedgerEntry = {
  id: string;
  client_id: string;
  kind: LedgerKind;
  /** Signed kuruş: charge positive, payment negative. Sum = balance. */
  amount: number;
  method: PaymentMethod | null;
  description: string;
  booking_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type Expense = {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  spent_on: string;
  created_by: string | null;
  created_at: string;
};

export type Equipment = {
  id: string;
  name: string;
  activity_type_id: string | null;
  quantity: number;
  condition: EquipmentCondition;
  purchase_price: number | null;
  purchased_on: string | null;
  location: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Package = {
  id: string;
  name: string;
  activity_type_id: string | null;
  credits: number;
  price: number;
  valid_days: number;
  is_active: boolean;
};

export type MembershipPlan = {
  id: string;
  name: string;
  price: number;
  period_days: number;
  perks: string | null;
  is_active: boolean;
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

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  confirmed: "Onaylı",
  completed: "Tamamlandı",
  cancelled: "İptal",
  no_show: "Gelmedi",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Nakit",
  card: "Kart",
  transfer: "Havale",
  other: "Diğer",
};

export const LEDGER_KIND_LABELS: Record<LedgerKind, string> = {
  charge: "Borç",
  payment: "Ödeme",
  refund: "İade",
  package_purchase: "Paket alımı",
  adjustment: "Düzeltme",
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  salary: "Maaş",
  rent: "Kira",
  utilities: "Faturalar",
  equipment: "Ekipman",
  maintenance: "Bakım",
  marketing: "Pazarlama",
  other: "Diğer",
};

export const EQUIPMENT_CONDITION_LABELS: Record<EquipmentCondition, string> = {
  new: "Yeni",
  good: "İyi",
  worn: "Yıpranmış",
  broken: "Arızalı",
  retired: "Kullanım dışı",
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
