import type { AttachmentItem, FinanceCategory } from "@/features/member/api";
import { apiFetch, getActiveTenantDomain } from "@/shared/api/client";

export interface ChurchMemberItem {
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  congregation: string | null;
  role: string;
}

export interface AdminTransactionItem {
  transaction_id: string;
  kind: "INCOME" | "EXPENSE";
  category_id: string;
  category_name: string;
  member_user_id: string | null;
  member_name: string | null;
  member_email: string | null;
  amount: string;
  competence_date: string;
  payment_method: string;
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  description: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  attachments: AttachmentItem[];
}

export interface BalanceSheetCategoryLine {
  category_name: string;
  total: string;
}

export interface BalanceSheetResponse {
  year: number;
  month: number;
  opening_balance: string;
  total_income: string;
  total_expense: string;
  closing_balance: string;
  pending_income_total: string;
  pending_income_count: number;
  is_closed: boolean;
  closed_at: string | null;
  closing_notes: string | null;
  income_by_category: BalanceSheetCategoryLine[];
  expense_by_category: BalanceSheetCategoryLine[];
}

export interface ChurchMonthlyEvolutionPoint {
  month: number;
  label: string;
  income_total: string;
  expense_total: string;
  net_balance: string;
}

export interface ChurchEvolutionResponse {
  year: number;
  total_income: string;
  total_expense: string;
  net_balance: string;
  pending_inflows_count: number;
  pending_inflows_total: string;
  monthly_series: ChurchMonthlyEvolutionPoint[];
}

export function listCategories(kind?: "INCOME" | "EXPENSE") {
  const qs = kind ? `?kind=${kind}` : "";
  return apiFetch<FinanceCategory[]>(`/api/v1/finance/categories${qs}`);
}

export function listChurchMembers() {
  return apiFetch<ChurchMemberItem[]>("/api/v1/finance/admin/members");
}

export function listAdminInflows(params: {
  year?: number;
  month?: number;
  status?: string;
}) {
  const sp = new URLSearchParams();
  if (params.year) sp.set("year", String(params.year));
  if (params.month) sp.set("month", String(params.month));
  if (params.status) sp.set("status", params.status);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<AdminTransactionItem[]>(`/api/v1/finance/admin/inflows${qs}`);
}

export function createAdminInflow(payload: {
  category_id: string;
  amount: string;
  competence_date: string;
  payment_method: string;
  member_user_id?: string;
  description?: string;
  receipt?: File | null;
}) {
  const form = new FormData();
  form.append("category_id", payload.category_id);
  form.append("amount", payload.amount);
  form.append("competence_date", payload.competence_date);
  form.append("payment_method", payload.payment_method);
  if (payload.member_user_id) {
    form.append("member_user_id", payload.member_user_id);
  }
  if (payload.description) {
    form.append("description", payload.description);
  }
  if (payload.receipt) {
    form.append("receipt", payload.receipt);
  }
  return apiFetch<AdminTransactionItem>("/api/v1/finance/admin/inflows", {
    method: "POST",
    body: form,
  });
}

export function reviewAdminInflow(
  transactionId: string,
  payload: { decision: "CONFIRMED" | "REJECTED"; rejection_reason?: string }
) {
  return apiFetch<AdminTransactionItem>(
    `/api/v1/finance/admin/inflows/${transactionId}/review`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function listAdminOutflows(params: { year?: number; month?: number }) {
  const sp = new URLSearchParams();
  if (params.year) sp.set("year", String(params.year));
  if (params.month) sp.set("month", String(params.month));
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<AdminTransactionItem[]>(`/api/v1/finance/admin/outflows${qs}`);
}

export function createAdminOutflow(payload: {
  category_id: string;
  amount: string;
  competence_date: string;
  payment_method: string;
  description?: string;
  invoice?: File | null;
}) {
  const form = new FormData();
  form.append("category_id", payload.category_id);
  form.append("amount", payload.amount);
  form.append("competence_date", payload.competence_date);
  form.append("payment_method", payload.payment_method);
  if (payload.description) {
    form.append("description", payload.description);
  }
  if (payload.invoice) {
    form.append("invoice", payload.invoice);
  }
  return apiFetch<AdminTransactionItem>("/api/v1/finance/admin/outflows", {
    method: "POST",
    body: form,
  });
}

export function getBalanceSheet(year: number, month: number) {
  return apiFetch<BalanceSheetResponse>(
    `/api/v1/finance/admin/balance-sheet?year=${year}&month=${month}`
  );
}

export function closeBalanceSheetMonth(payload: {
  year: number;
  month: number;
  notes?: string;
}) {
  return apiFetch<BalanceSheetResponse>("/api/v1/finance/admin/balance-sheet/close", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadBalanceSheetCsv(year: number, month: number): Promise<void> {
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "";
  const headers = new Headers();
  const activeDomain = getActiveTenantDomain();
  if (activeDomain) {
    headers.set("X-Tenant-Domain", activeDomain);
  }
  const resp = await fetch(
    `${apiBase}/api/v1/finance/admin/balance-sheet/export?year=${year}&month=${month}`,
    { headers, credentials: "include" }
  );
  if (!resp.ok) {
    throw new Error("Não foi possível exportar o balancete.");
  }
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `balancete_${year}_${String(month).padStart(2, "0")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function getChurchEvolution(year: number) {
  return apiFetch<ChurchEvolutionResponse>(
    `/api/v1/finance/admin/evolution?year=${year}`
  );
}

// --- Phase 4: White-Label Branding & Integration API Keys ---

export interface ApiKeyItem {
  key_id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
}

export interface CreateApiKeyResponse extends ApiKeyItem {
  raw_api_key: string;
}

export function updateChurchBranding(payload: {
  name?: string;
  logo_url?: string;
  primary_color?: string;
  secondary_color?: string;
  accent_color?: string;
}) {
  return apiFetch("/api/v1/tenants/me/branding", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function listApiKeys() {
  return apiFetch<ApiKeyItem[]>("/api/v1/integrations/api-keys");
}

export function createApiKey(payload: { name: string; scopes: string[] }) {
  return apiFetch<CreateApiKeyResponse>("/api/v1/integrations/api-keys", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function revokeApiKey(keyId: string) {
  return apiFetch<ApiKeyItem>(`/api/v1/integrations/api-keys/${keyId}`, {
    method: "DELETE",
  });
}
