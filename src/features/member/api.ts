import { apiFetch, getActiveTenantDomain } from "@/shared/api/client";

export interface FinanceCategory {
  category_id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  is_system: boolean;
  is_active: boolean;
  subject_to_tithe_of_tithes: boolean;
  sort_order: number;
}

export interface AttachmentItem {
  attachment_id: string;
  original_filename: string;
  content_type: string;
  size_bytes: int;
  attachment_type: "RECEIPT" | "ENVELOPE_PHOTO" | "INVOICE";
  download_url: string;
}

type int = number;

export interface ContributionItem {
  transaction_id: string;
  category_id: string;
  category_name: string;
  amount: string;
  competence_date: string;
  payment_method: "PIX" | "TRANSFER" | "CASH_ENVELOPE" | "CARD" | "OTHER";
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  description: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  attachments: AttachmentItem[];
}

export interface MonthlyEvolutionPoint {
  month: number;
  label: string;
  confirmed_total: string;
  pending_total: string;
  total: string;
}

export interface CategoryBreakdownItem {
  category_name: string;
  confirmed_total: string;
  pending_total: string;
  total: string;
}

export interface MemberEvolutionResponse {
  year: number;
  total_confirmed: string;
  total_pending: string;
  current_month_total: string;
  contributions_count: number;
  monthly_series: MonthlyEvolutionPoint[];
  by_category: CategoryBreakdownItem[];
}

export function listIncomeCategories() {
  return apiFetch<FinanceCategory[]>("/api/v1/finance/categories?kind=INCOME");
}

export function createContribution(payload: {
  category_id: string;
  amount: string;
  competence_date: string;
  payment_method: string;
  attachment_type: string;
  description?: string;
  receipt: File;
}) {
  const form = new FormData();
  form.append("category_id", payload.category_id);
  form.append("amount", payload.amount);
  form.append("competence_date", payload.competence_date);
  form.append("payment_method", payload.payment_method);
  form.append("attachment_type", payload.attachment_type);
  if (payload.description) {
    form.append("description", payload.description);
  }
  form.append("receipt", payload.receipt);

  return apiFetch<ContributionItem>("/api/v1/finance/contributions", {
    method: "POST",
    body: form,
  });
}

export function listMyContributions(params: {
  year?: number;
  month?: number;
  status?: string;
}) {
  const sp = new URLSearchParams();
  if (params.year) sp.set("year", String(params.year));
  if (params.month) sp.set("month", String(params.month));
  if (params.status) sp.set("status", params.status);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<ContributionItem[]>(`/api/v1/finance/contributions/me${qs}`);
}

export function getMyEvolution(year: number) {
  return apiFetch<MemberEvolutionResponse>(
    `/api/v1/finance/contributions/me/evolution?year=${year}`
  );
}

export async function openAttachmentInNewTab(downloadUrl: string): Promise<void> {
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "";
  const headers = new Headers();
  const activeDomain = getActiveTenantDomain();
  if (activeDomain) {
    headers.set("X-Tenant-Domain", activeDomain);
  }
  const resp = await fetch(`${apiBase}${downloadUrl}`, {
    headers,
    credentials: "include",
  });
  if (!resp.ok) {
    throw new Error("Não foi possível abrir o comprovante.");
  }
  const blob = await resp.blob();
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export function formatBRL(value: string | number): string {
  const num = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(num) ? num : 0);
}
