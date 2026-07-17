import type {
  Client,
  Expense,
  LedgerEntry,
  MembershipPlan,
  Package,
} from "@/lib/types";
import type { SessionContext } from "@/lib/data/session";

export type LedgerRow = LedgerEntry & {
  client: Pick<Client, "id" | "full_name"> | null;
};

export async function listLedger(
  supabase: SessionContext["supabase"],
  limit = 200,
): Promise<LedgerRow[]> {
  const { data, error } = await supabase
    .from("ledger_entries")
    .select(`*, client:clients ( id, full_name )`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as LedgerRow[];
}

export async function listLedgerForClient(
  supabase: SessionContext["supabase"],
  clientId: string,
): Promise<LedgerEntry[]> {
  const { data } = await supabase
    .from("ledger_entries")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

/**
 * One client's balance in kuruş. Positive = they owe the club.
 * Derived from the ledger by the database, never stored — a stored balance is
 * a number that drifts from its own history.
 */
export async function clientBalance(
  supabase: SessionContext["supabase"],
  clientId: string,
): Promise<number> {
  const { data } = await supabase.rpc("client_balance", { p_client: clientId });
  return Number(data ?? 0);
}

export async function listExpenses(
  supabase: SessionContext["supabase"],
): Promise<Expense[]> {
  const { data } = await supabase
    .from("expenses")
    .select("*")
    .order("spent_on", { ascending: false })
    .limit(200);
  return data ?? [];
}

export async function listPackages(
  supabase: SessionContext["supabase"],
): Promise<Package[]> {
  const { data } = await supabase.from("packages").select("*").order("price");
  return data ?? [];
}

export async function listMembershipPlans(
  supabase: SessionContext["supabase"],
): Promise<MembershipPlan[]> {
  const { data } = await supabase.from("membership_plans").select("*").order("price");
  return data ?? [];
}

/**
 * Month-to-date money in vs out, plus what's still owed. All kuruş.
 *
 * Summed by the database, not here: PostgREST caps a response at 1000 rows, so
 * fetching the ledger and reducing it in JS would silently under-report once the
 * club has a year of history — a wrong number with no error, on the owner's
 * dashboard. See 0010_finance_summary.sql.
 */
export async function monthSummary(supabase: SessionContext["supabase"]): Promise<{
  income: number;
  expenses: number;
  outstanding: number;
}> {
  const { data, error } = await supabase.rpc("finance_summary");
  if (error) throw new Error(error.message);

  const row = data as { income: number; expenses: number; outstanding: number };
  return {
    income: Number(row?.income ?? 0),
    expenses: Number(row?.expenses ?? 0),
    outstanding: Number(row?.outstanding ?? 0),
  };
}
