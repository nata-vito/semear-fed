import type {
  AnnualReceiptResponse,
  AttachmentItem,
  ContributionItem,
  FinanceCategory,
  MemberEvolutionResponse,
} from "@/features/member/api";
import { apiFetch, getActiveTenantDomain } from "@/shared/api/client";

export interface ChurchMemberItem {
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  congregation: string | null;
  role: string;
}

export interface MemberReportResponse {
  member: ChurchMemberItem;
  evolution: MemberEvolutionResponse;
  contributions: ContributionItem[];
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
  status: "PENDING" | "CONFIRMED" | "REJECTED" | "REVERSED";
  description: string | null;
  congregation?: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  attachments: AttachmentItem[];
}

export interface BatchApproveInflowsResponse {
  confirmed_count: number;
  confirmed_total: string;
  skipped_closed_period_count: number;
}

export interface BalanceSheetCategoryLine {
  category_name: string;
  total: string;
}

export interface TitheOfTithesSummary {
  enabled: boolean;
  rate: string;
  base_amount: string;
  calculated_amount: string;
  transferred_amount: string;
  remaining_amount: string;
}

export interface BalanceSheetResponse {
  year: number;
  month: number;
  congregation?: string | null;
  opening_balance: string;
  total_income: string;
  total_expense: string;
  closing_balance: string;
  pending_income_total: string;
  pending_income_count: number;
  is_closed: boolean;
  closed_at: string | null;
  closing_notes: string | null;
  tithe_of_tithes: TitheOfTithesSummary;
  income_by_category: BalanceSheetCategoryLine[];
  expense_by_category: BalanceSheetCategoryLine[];
}

export interface AnnualMonthSummary {
  month: number;
  label: string;
  income_total: string;
  expense_total: string;
  net_balance: string;
  tithe_of_tithes_base: string;
  tithe_of_tithes_amount: string;
  is_closed: boolean;
}

export interface AnnualBalanceSheetResponse {
  year: number;
  opening_balance: string;
  total_income: string;
  total_expense: string;
  closing_balance: string;
  tithe_of_tithes_enabled: boolean;
  tithe_of_tithes_base_total: string;
  tithe_of_tithes_calculated_total: string;
  tithe_of_tithes_transferred_total: string;
  tithe_of_tithes_remaining_total: string;
  closed_months_count: number;
  monthly_breakdown: AnnualMonthSummary[];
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

export function listAdminCategories(kind?: "INCOME" | "EXPENSE", includeInactive = true) {
  const sp = new URLSearchParams();
  if (kind) sp.set("kind", kind);
  sp.set("include_inactive", String(includeInactive));
  return apiFetch<FinanceCategory[]>(`/api/v1/finance/admin/categories?${sp.toString()}`);
}

export function createCategory(payload: {
  name: string;
  kind: "INCOME" | "EXPENSE";
  subject_to_tithe_of_tithes?: boolean;
  sort_order?: number;
  monthly_budget_limit?: string | null;
}) {
  return apiFetch<FinanceCategory>("/api/v1/finance/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCategory(
  categoryId: string,
  payload: {
    name?: string;
    subject_to_tithe_of_tithes?: boolean;
    sort_order?: number;
    is_active?: boolean;
    monthly_budget_limit?: string | null;
  }
) {
  return apiFetch<FinanceCategory>(`/api/v1/finance/admin/categories/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function listChurchMembers(search?: string, limit = 50) {
  const sp = new URLSearchParams();
  if (search && search.trim()) sp.set("search", search.trim());
  sp.set("limit", String(limit));
  return apiFetch<ChurchMemberItem[]>(`/api/v1/finance/admin/members?${sp.toString()}`);
}

export function getMemberReport(userId: string, year: number) {
  return apiFetch<MemberReportResponse>(
    `/api/v1/finance/admin/members/${userId}/report?year=${year}`
  );
}

export function updateChurchMember(
  userId: string,
  payload: {
    phone?: string | null;
    congregation?: string | null;
    role?: "MEMBER" | "CHURCH_ADMIN";
  }
) {
  return apiFetch<ChurchMemberItem>(`/api/v1/finance/admin/members/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function getMemberAnnualReceipt(userId: string, year: number) {
  return apiFetch<AnnualReceiptResponse>(
    `/api/v1/finance/admin/members/${userId}/annual-receipt?year=${year}`
  );
}

export function listCongregations() {
  return apiFetch<string[]>("/api/v1/finance/admin/congregations");
}

export function reverseTransaction(transactionId: string, reason: string) {
  return apiFetch<AdminTransactionItem>(
    `/api/v1/finance/admin/transactions/${transactionId}/reverse`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    }
  );
}

export function listAdminInflows(params: {
  year?: number;
  month?: number;
  status?: string;
  search?: string;
  congregation?: string;
}) {
  const sp = new URLSearchParams();
  if (params.year) sp.set("year", String(params.year));
  if (params.month) sp.set("month", String(params.month));
  if (params.status) sp.set("status", params.status);
  if (params.search && params.search.trim()) sp.set("search", params.search.trim());
  if (params.congregation && params.congregation.trim()) {
    sp.set("congregation", params.congregation.trim());
  }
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
  congregation?: string;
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
  if (payload.congregation) {
    form.append("congregation", payload.congregation);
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

export function batchApproveInflows(payload: {
  mode: "SELECTED" | "FILTERED";
  transaction_ids?: string[];
  year?: number;
  month?: number;
  search?: string;
}) {
  return apiFetch<BatchApproveInflowsResponse>(
    "/api/v1/finance/admin/inflows/review-batch",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function listAdminOutflows(params: {
  year?: number;
  month?: number;
  congregation?: string;
}) {
  const sp = new URLSearchParams();
  if (params.year) sp.set("year", String(params.year));
  if (params.month) sp.set("month", String(params.month));
  if (params.congregation && params.congregation.trim()) {
    sp.set("congregation", params.congregation.trim());
  }
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<AdminTransactionItem[]>(`/api/v1/finance/admin/outflows${qs}`);
}

export function createAdminOutflow(payload: {
  category_id: string;
  amount: string;
  competence_date: string;
  payment_method: string;
  description?: string;
  congregation?: string;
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
  if (payload.congregation) {
    form.append("congregation", payload.congregation);
  }
  if (payload.invoice) {
    form.append("invoice", payload.invoice);
  }
  return apiFetch<AdminTransactionItem>("/api/v1/finance/admin/outflows", {
    method: "POST",
    body: form,
  });
}

export function getBalanceSheet(
  year: number,
  month: number,
  congregation?: string
) {
  const sp = new URLSearchParams({ year: String(year), month: String(month) });
  if (congregation && congregation.trim()) {
    sp.set("congregation", congregation.trim());
  }
  return apiFetch<BalanceSheetResponse>(
    `/api/v1/finance/admin/balance-sheet?${sp.toString()}`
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

export function createTitheTransfer(payload: {
  year: number;
  month: number;
  amount?: string;
  payment_method?: string;
  description?: string;
}) {
  return apiFetch<AdminTransactionItem>(
    "/api/v1/finance/admin/balance-sheet/tithe-transfer",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

async function downloadCsv(path: string, filename: string): Promise<void> {
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "";
  const headers = new Headers();
  const activeDomain = getActiveTenantDomain();
  if (activeDomain) {
    headers.set("X-Tenant-Domain", activeDomain);
  }
  const resp = await fetch(`${apiBase}${path}`, { headers, credentials: "include" });
  if (!resp.ok) {
    throw new Error("Não foi possível exportar o arquivo CSV.");
  }
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadBalanceSheetCsv(year: number, month: number): Promise<void> {
  return downloadCsv(
    `/api/v1/finance/admin/balance-sheet/export?year=${year}&month=${month}`,
    `balancete_${year}_${String(month).padStart(2, "0")}.csv`
  );
}

export function getAnnualBalanceSheet(year: number) {
  return apiFetch<AnnualBalanceSheetResponse>(
    `/api/v1/finance/admin/balance-sheet/annual?year=${year}`
  );
}

export function downloadAnnualBalanceSheetCsv(year: number): Promise<void> {
  return downloadCsv(
    `/api/v1/finance/admin/balance-sheet/annual/export?year=${year}`,
    `balancete_anual_${year}.csv`
  );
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
  tithe_of_tithes_enabled?: boolean;
  tithe_of_tithes_rate?: string;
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

// --- Wave 2: Global Single-Number WhatsApp Bot & Simulator ---

export interface BotActionOption {
  id: string;
  title: string;
  description?: string | null;
}

export interface BotReply {
  text: string;
  buttons: BotActionOption[];
  list_title?: string | null;
  list_items: BotActionOption[];
}

export interface SimulatorTurnResponse {
  phone_e164: string;
  resolved_tenant_id: string | null;
  resolved_tenant_name: string | null;
  resolved_role: string | null;
  session_state: string;
  queued_media_count: number;
  replies: BotReply[];
  created_transaction_id?: string | null;
}

export interface WhatsAppBotStatusResponse {
  mode: "META_CLOUD_API" | "SIMULATOR";
  display_number: string;
  webhook_path: string;
  active_sessions_count: number;
  queued_media_count: number;
  messages_count: number;
  tenant_name: string;
}

export interface WhatsAppLogItemResponse {
  log_id: string;
  phone_e164: string;
  direction: "INBOUND" | "OUTBOUND";
  message_type: string;
  content_text: string | null;
  interactive_payload: Record<string, unknown> | null;
  created_at: string;
}

export interface ProactiveSummaryResponse {
  tenant_name: string;
  period_label: string;
  message_text: string;
  recipients_count: number;
  dispatched_via_meta: number;
  recipients: string[];
}

export function getWhatsAppBotStatus() {
  return apiFetch<WhatsAppBotStatusResponse>("/api/v1/whatsapp/admin/status");
}

export function listWhatsAppBotLogs(limit = 50) {
  return apiFetch<WhatsAppLogItemResponse[]>(
    `/api/v1/whatsapp/admin/logs?limit=${limit}`
  );
}

export function sendWhatsAppSimulatorMessage(formData: FormData) {
  return apiFetch<SimulatorTurnResponse>("/api/v1/whatsapp/simulator/message", {
    method: "POST",
    body: formData,
  });
}

export function resetWhatsAppSimulatorSession(senderPhone: string) {
  const form = new FormData();
  form.set("sender_phone", senderPhone);
  return apiFetch<{ status: string; phone_e164: string }>(
    "/api/v1/whatsapp/simulator/reset",
    {
      method: "POST",
      body: form,
    }
  );
}

export function triggerProactiveWhatsAppSummary(year?: number, month?: number) {
  const params = new URLSearchParams();
  if (year) params.set("year", String(year));
  if (month) params.set("month", String(month));
  const qs = params.toString();
  return apiFetch<ProactiveSummaryResponse>(
    `/api/v1/whatsapp/admin/proactive-summary${qs ? `?${qs}` : ""}`,
    { method: "POST" }
  );
}

// --- Wave 3: Governance, Budgets, Recurring Bills & Bank Reconciliation ---

export interface RecurringBillItem {
  bill_id: string;
  category_id: string;
  category_name: string;
  title: string;
  expected_amount: string;
  due_day: number;
  congregation: string | null;
  payment_method: string;
  notes: string | null;
  is_active: boolean;
  last_paid_year: number | null;
  last_paid_month: number | null;
  last_transaction_id: string | null;
  period_status: "PAID" | "OVERDUE" | "DUE_SOON" | "UPCOMING";
}

export interface CategoryBudgetItem {
  category_id: string;
  category_name: string;
  monthly_budget_limit: string | null;
  spent_amount: string;
  remaining_amount: string | null;
  usage_percent: string;
  alert_level: "OK" | "WARNING" | "EXCEEDED" | "UNLIMITED";
}

export interface BankStatementLineItem {
  line_id: string;
  posted_date: string;
  amount: string;
  description: string;
  fit_id: string | null;
  status: "UNMATCHED" | "SUGGESTED" | "RECONCILED" | "IGNORED";
  matched_transaction_id: string | null;
  match_score: number | null;
  suggested_transaction_summary: string | null;
  suggested_member_name: string | null;
  suggested_tx_status: string | null;
  reconciled_at: string | null;
}

export interface BankStatementImportSummary {
  import_id: string;
  filename: string;
  file_format: string;
  total_lines: number;
  matched_lines: number;
  created_at: string;
}

export interface BankStatementImportDetail {
  summary: BankStatementImportSummary;
  lines: BankStatementLineItem[];
}

export function listRecurringBills(year?: number, month?: number) {
  const sp = new URLSearchParams();
  if (year) sp.set("year", String(year));
  if (month) sp.set("month", String(month));
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<RecurringBillItem[]>(`/api/v1/governance/recurring-bills${qs}`);
}

export function createRecurringBill(payload: {
  category_id: string;
  title: string;
  expected_amount: string;
  due_day: number;
  congregation?: string;
  payment_method?: string;
  notes?: string;
}) {
  return apiFetch<RecurringBillItem>("/api/v1/governance/recurring-bills", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function payRecurringBill(
  billId: string,
  payload: { year: number; month: number; amount?: string }
) {
  return apiFetch<RecurringBillItem>(
    `/api/v1/governance/recurring-bills/${billId}/pay`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function getExpenseBudgets(year?: number, month?: number) {
  const sp = new URLSearchParams();
  if (year) sp.set("year", String(year));
  if (month) sp.set("month", String(month));
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<CategoryBudgetItem[]>(`/api/v1/governance/budgets${qs}`);
}

export function listBankImports() {
  return apiFetch<BankStatementImportSummary[]>(
    "/api/v1/governance/reconciliation/imports"
  );
}

export function importBankStatement(file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<BankStatementImportDetail>(
    "/api/v1/governance/reconciliation/import",
    {
      method: "POST",
      body: form,
    }
  );
}

export function getBankImportDetail(importId: string) {
  return apiFetch<BankStatementImportDetail>(
    `/api/v1/governance/reconciliation/imports/${importId}`
  );
}

export function reconcileBankLine(
  lineId: string,
  transactionId: string,
  confirmPending = true
) {
  return apiFetch<BankStatementImportDetail>(
    `/api/v1/governance/reconciliation/lines/${lineId}/reconcile`,
    {
      method: "POST",
      body: JSON.stringify({
        transaction_id: transactionId,
        confirm_pending: confirmPending,
      }),
    }
  );
}

export function ignoreBankLine(lineId: string) {
  return apiFetch<BankStatementImportDetail>(
    `/api/v1/governance/reconciliation/lines/${lineId}/ignore`,
    {
      method: "POST",
    }
  );
}

// --- Wave 4: Audit Trail Viewer & CSV Export ---

export interface AuditLogItem {
  log_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  actor_user_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
}

export function listAuditLogs(params: {
  action?: string;
  entity_type?: string;
  search?: string;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params.action) sp.set("action", params.action);
  if (params.entity_type) sp.set("entity_type", params.entity_type);
  if (params.search && params.search.trim()) sp.set("search", params.search.trim());
  if (params.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return apiFetch<AuditLogItem[]>(`/api/v1/audit/logs${qs}`);
}

export function downloadAuditLogsCsv(params: {
  action?: string;
  entity_type?: string;
}): Promise<void> {
  const sp = new URLSearchParams();
  if (params.action) sp.set("action", params.action);
  if (params.entity_type) sp.set("entity_type", params.entity_type);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  return downloadCsv(`/api/v1/audit/logs/export${qs}`, "trilha_auditoria.csv");
}
