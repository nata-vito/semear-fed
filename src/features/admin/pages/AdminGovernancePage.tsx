import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  FileSpreadsheet,
  Gauge,
  Landmark,
  PlusCircle,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  type BankStatementImportDetail,
  createRecurringBill,
  getBankImportDetail,
  getExpenseBudgets,
  ignoreBankLine,
  importBankStatement,
  listAdminCategories,
  listBankImports,
  listRecurringBills,
  payRecurringBill,
  reconcileBankLine,
  updateCategory,
} from "@/features/admin/api";
import { formatBRL } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

type GovernanceTab = "BILLS" | "BUDGETS" | "RECONCILIATION";

const BILL_STATUS_MAP: Record<
  string,
  { label: string; variant: "success" | "danger" | "warning" | "default" }
> = {
  PAID: { label: "Pago no mês", variant: "success" },
  OVERDUE: { label: "Vencida", variant: "danger" },
  DUE_SOON: { label: "Vence em breve", variant: "warning" },
  UPCOMING: { label: "A vencer", variant: "default" },
};

export function AdminGovernancePage() {
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const now = new Date();
  const [activeTab, setActiveTab] = useState<GovernanceTab>("BILLS");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  // Recurring Bill form
  const [billTitle, setBillTitle] = useState("");
  const [billCategoryId, setBillCategoryId] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billDueDay, setBillDueDay] = useState("10");
  const [billCongregation, setBillCongregation] = useState("");
  const [billMethod, setBillMethod] = useState("PIX");

  // Budget inline editor
  const [budgetEdits, setBudgetEdits] = useState<Record<string, string>>({});

  // Bank reconciliation
  const [selectedImportId, setSelectedImportId] = useState<string>("");
  const [statementFile, setStatementFile] = useState<File | null>(null);
  const [activeImportDetail, setActiveImportDetail] =
    useState<BankStatementImportDetail | null>(null);
  const [govFeedback, setGovFeedback] = useState<string | null>(null);

  const isAdmin = session?.role === "CHURCH_ADMIN";

  const { data: expenseCategories } = useQuery({
    queryKey: ["categories", "EXPENSE"],
    queryFn: () => listAdminCategories("EXPENSE", false),
    enabled: isAdmin,
  });

  const { data: bills } = useQuery({
    queryKey: ["governance-bills", year, month],
    queryFn: () => listRecurringBills(year, month),
    enabled: isAdmin,
  });

  const { data: budgets } = useQuery({
    queryKey: ["governance-budgets", year, month],
    queryFn: () => getExpenseBudgets(year, month),
    enabled: isAdmin,
  });

  const { data: bankImports } = useQuery({
    queryKey: ["governance-bank-imports"],
    queryFn: listBankImports,
    enabled: isAdmin,
  });

  const { data: fetchedImportDetail } = useQuery({
    queryKey: ["governance-bank-detail", selectedImportId],
    queryFn: () => getBankImportDetail(selectedImportId),
    enabled: isAdmin && Boolean(selectedImportId),
  });

  useEffect(() => {
    if (!billCategoryId && expenseCategories && expenseCategories.length > 0) {
      setBillCategoryId(expenseCategories[0].category_id);
    }
  }, [expenseCategories, billCategoryId]);

  useEffect(() => {
    if (fetchedImportDetail) {
      setActiveImportDetail(fetchedImportDetail);
    }
  }, [fetchedImportDetail]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["governance-bills"] });
    queryClient.invalidateQueries({ queryKey: ["governance-budgets"] });
    queryClient.invalidateQueries({ queryKey: ["admin-outflows"] });
    queryClient.invalidateQueries({ queryKey: ["admin-inflows"] });
    queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
    queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
  };

  const createBillMutation = useMutation({
    mutationFn: createRecurringBill,
    onSuccess: () => {
      setBillTitle("");
      setBillAmount("");
      setBillCongregation("");
      setGovFeedback("Conta recorrente cadastrada com sucesso!");
      invalidateAll();
    },
  });

  const payBillMutation = useMutation({
    mutationFn: ({ billId }: { billId: string }) =>
      payRecurringBill(billId, { year, month }),
    onSuccess: (res) => {
      setGovFeedback(
        `Pagamento de "${res.title}" (${formatBRL(res.expected_amount)}) lançado nas saídas!`
      );
      invalidateAll();
    },
  });

  const saveBudgetMutation = useMutation({
    mutationFn: ({
      categoryId,
      limit,
    }: {
      categoryId: string;
      limit: string | null;
    }) => updateCategory(categoryId, { monthly_budget_limit: limit }),
    onSuccess: () => {
      setGovFeedback("Teto mensal atualizado.");
      queryClient.invalidateQueries({ queryKey: ["governance-budgets"] });
      queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
    },
  });

  const importMutation = useMutation({
    mutationFn: importBankStatement,
    onSuccess: (detail) => {
      setStatementFile(null);
      setActiveImportDetail(detail);
      setSelectedImportId(detail.summary.import_id);
      setGovFeedback(
        `Extrato "${detail.summary.filename}" (${detail.summary.file_format}) importado com ${detail.summary.total_lines} movimento(s).`
      );
      queryClient.invalidateQueries({ queryKey: ["governance-bank-imports"] });
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: ({ lineId, txId }: { lineId: string; txId: string }) =>
      reconcileBankLine(lineId, txId, true),
    onSuccess: (detail) => {
      setActiveImportDetail(detail);
      setGovFeedback("Linha conciliada com o sistema e pendente confirmado!");
      queryClient.invalidateQueries({ queryKey: ["governance-bank-imports"] });
      invalidateAll();
    },
  });

  const ignoreMutation = useMutation({
    mutationFn: ignoreBankLine,
    onSuccess: (detail) => {
      setActiveImportDetail(detail);
      queryClient.invalidateQueries({ queryKey: ["governance-bank-imports"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  const handleCreateBill = (e: FormEvent) => {
    e.preventDefault();
    if (!billCategoryId || !billTitle.trim()) return;
    createBillMutation.mutate({
      category_id: billCategoryId,
      title: billTitle.trim(),
      expected_amount: billAmount.replace(",", ".").trim(),
      due_day: Number(billDueDay) || 10,
      congregation: billCongregation.trim() || undefined,
      payment_method: billMethod,
    });
  };

  const handleImportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!statementFile) return;
    importMutation.mutate(statementFile);
  };

  const activeError =
    createBillMutation.error ??
    payBillMutation.error ??
    saveBudgetMutation.error ??
    importMutation.error ??
    reconcileMutation.error;

  const dueAlertsCount =
    bills?.filter(
      (b) =>
        b.is_active &&
        (b.period_status === "OVERDUE" || b.period_status === "DUE_SOON")
    ).length ?? 0;

  const budgetAlertsCount =
    budgets?.filter(
      (b) => b.alert_level === "WARNING" || b.alert_level === "EXCEEDED"
    ).length ?? 0;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Painel Administrativo
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[var(--brand-primary)]" />
              Governança Financeira & Escala
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Mês"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {[
                "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
                "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
              ].map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Ano"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {[now.getFullYear(), now.getFullYear() - 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === "BILLS" ? "primary" : "outline"}
            onClick={() => setActiveTab("BILLS")}
          >
            <BellRing className="h-4 w-4" />
            Contas Recorrentes ({dueAlertsCount} alerta(s))
          </Button>
          <Button
            variant={activeTab === "BUDGETS" ? "primary" : "outline"}
            onClick={() => setActiveTab("BUDGETS")}
          >
            <Gauge className="h-4 w-4" />
            Orçamentos & Metas ({budgetAlertsCount} alerta(s))
          </Button>
          <Button
            variant={activeTab === "RECONCILIATION" ? "primary" : "outline"}
            onClick={() => setActiveTab("RECONCILIATION")}
          >
            <Landmark className="h-4 w-4" />
            Conciliação Bancária (OFX / CSV)
          </Button>
        </div>

        {govFeedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 flex items-center justify-between">
            <span>{govFeedback}</span>
            <button
              type="button"
              onClick={() => setGovFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {activeError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {activeError instanceof ApiError
              ? activeError.message
              : "Erro ao executar operação de governança."}
          </div>
        )}

        {/* TAB 1: RECURRING BILLS */}
        {activeTab === "BILLS" && (
          <div className="space-y-6">
            <Card className="space-y-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <PlusCircle className="h-5 w-5 text-[var(--brand-primary)]" />
                Cadastrar Conta Recorrente
              </div>

              <form onSubmit={handleCreateBill} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    id="bill-title"
                    label="Título da Conta"
                    placeholder="Ex: Aluguel do Templo, Energia..."
                    value={billTitle}
                    onChange={(e) => setBillTitle(e.target.value)}
                    required
                  />
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">
                      Categoria de Saída
                    </label>
                    <select
                      value={billCategoryId}
                      onChange={(e) => setBillCategoryId(e.target.value)}
                      className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      {expenseCategories?.map((c) => (
                        <option key={c.category_id} value={c.category_id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    id="bill-amount"
                    label="Valor Previsto (R$)"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="1200.00"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    id="bill-due-day"
                    label="Dia de Vencimento"
                    type="number"
                    min="1"
                    max="31"
                    value={billDueDay}
                    onChange={(e) => setBillDueDay(e.target.value)}
                    required
                  />
                  <Input
                    id="bill-congregation"
                    label="Congregação / Filial (opcional)"
                    placeholder="Ex: Sede, Filial Norte"
                    value={billCongregation}
                    onChange={(e) => setBillCongregation(e.target.value)}
                  />
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">
                      Forma Padrão
                    </label>
                    <select
                      value={billMethod}
                      onChange={(e) => setBillMethod(e.target.value)}
                      className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="PIX">PIX</option>
                      <option value="TRANSFER">Transferência / Boleto</option>
                      <option value="CARD">Cartão</option>
                      <option value="CASH_ENVELOPE">Dinheiro</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={createBillMutation.isPending}>
                    {createBillMutation.isPending
                      ? "Salvando..."
                      : "Cadastrar Conta Recorrente"}
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="space-y-3">
              <h2 className="font-semibold text-slate-900">
                Agenda de Contas ({String(month).padStart(2, "0")}/{year})
              </h2>
              {!bills || bills.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Nenhuma conta recorrente cadastrada ainda.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {bills.map((bill) => {
                    const st = BILL_STATUS_MAP[bill.period_status] ?? {
                      label: bill.period_status,
                      variant: "default" as const,
                    };
                    return (
                      <div
                        key={bill.bill_id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {bill.title}
                            </span>
                            <Badge variant={st.variant}>{st.label}</Badge>
                            {bill.congregation && (
                              <Badge>{bill.congregation}</Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            Vence dia {bill.due_day} • {bill.category_name} •{" "}
                            {bill.payment_method}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900">
                            {formatBRL(bill.expected_amount)}
                          </span>
                          {bill.period_status !== "PAID" && (
                            <Button
                              onClick={() =>
                                payBillMutation.mutate({ billId: bill.bill_id })
                              }
                              disabled={payBillMutation.isPending}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Registrar Pagamento
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* TAB 2: EXPENSE BUDGETS */}
        {activeTab === "BUDGETS" && (
          <Card className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Orçamentos & Tetos Mensais por Categoria ({String(month).padStart(2, "0")}/{year})
                </h2>
                <p className="text-xs text-slate-500">
                  Alertas automáticos ao atingir 80% (Atenção) e 100% (Excedido).
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {budgets?.map((b) => {
                const pct = Math.min(Number(b.usage_percent), 100);
                const draftVal =
                  budgetEdits[b.category_id] ??
                  (b.monthly_budget_limit ? String(b.monthly_budget_limit) : "");
                return (
                  <div
                    key={b.category_id}
                    className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {b.category_name}
                        </span>
                        {b.alert_level === "EXCEEDED" && (
                          <Badge variant="danger">Excedido ({b.usage_percent}%)</Badge>
                        )}
                        {b.alert_level === "WARNING" && (
                          <Badge variant="warning">Atenção ({b.usage_percent}%)</Badge>
                        )}
                        {b.alert_level === "OK" && (
                          <Badge variant="success">Dentro do Teto ({b.usage_percent}%)</Badge>
                        )}
                        {b.alert_level === "UNLIMITED" && (
                          <Badge>Sem teto definido</Badge>
                        )}
                      </div>
                      <span className="text-sm font-medium text-slate-700">
                        Gasto: <strong>{formatBRL(b.spent_amount)}</strong>
                        {b.monthly_budget_limit
                          ? ` / Teto: ${formatBRL(b.monthly_budget_limit)}`
                          : ""}
                      </span>
                    </div>

                    {b.monthly_budget_limit && (
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            b.alert_level === "EXCEEDED"
                              ? "bg-rose-600"
                              : b.alert_level === "WARNING"
                                ? "bg-amber-500"
                                : "bg-emerald-600"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Definir teto mensal (R$)"
                        value={draftVal}
                        onChange={(e) =>
                          setBudgetEdits((prev) => ({
                            ...prev,
                            [b.category_id]: e.target.value,
                          }))
                        }
                        className="h-9 w-48 rounded-lg border border-slate-300 px-3 text-xs"
                      />
                      <Button
                        variant="outline"
                        onClick={() =>
                          saveBudgetMutation.mutate({
                            categoryId: b.category_id,
                            limit: draftVal.trim() ? draftVal.replace(",", ".") : "0",
                          })
                        }
                        disabled={saveBudgetMutation.isPending}
                      >
                        Salvar Teto
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* TAB 3: BANK RECONCILIATION */}
        {activeTab === "RECONCILIATION" && (
          <div className="space-y-6">
            <Card className="space-y-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <FileSpreadsheet className="h-5 w-5 text-[var(--brand-primary)]" />
                Importar Extrato Bancário (OFX ou CSV)
              </div>
              <p className="text-xs text-slate-600">
                O Semear cruza automaticamente as movimentações do banco com os
                dízimos/ofertas pendentes e saídas da igreja por valor, data e nome.
              </p>

              <form
                onSubmit={handleImportSubmit}
                className="flex flex-wrap items-center gap-3"
              >
                <input
                  type="file"
                  accept=".csv,.ofx,text/csv,application/x-ofx"
                  onChange={(e) => setStatementFile(e.target.files?.[0] ?? null)}
                  className="flex-1 min-w-[220px] text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium"
                />
                <Button
                  type="submit"
                  disabled={!statementFile || importMutation.isPending}
                >
                  <Upload className="h-4 w-4" />
                  {importMutation.isPending
                    ? "Importando..."
                    : "Importar & Analisar"}
                </Button>
              </form>

              {bankImports && bankImports.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                  <span className="text-xs font-medium text-slate-500">
                    Importações anteriores:
                  </span>
                  {bankImports.map((imp) => (
                    <button
                      key={imp.import_id}
                      type="button"
                      onClick={() => setSelectedImportId(imp.import_id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                        activeImportDetail?.summary.import_id === imp.import_id
                          ? "border-[var(--brand-primary)] bg-slate-100 font-semibold"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      {imp.filename} ({imp.matched_lines}/{imp.total_lines})
                    </button>
                  ))}
                </div>
              )}
            </Card>

            {activeImportDetail && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      {activeImportDetail.summary.filename} (
                      {activeImportDetail.summary.file_format})
                    </h2>
                    <p className="text-xs text-slate-500">
                      {activeImportDetail.summary.matched_lines} conciliada(s) de{" "}
                      {activeImportDetail.summary.total_lines} linha(s)
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-200">
                  {activeImportDetail.lines.map((line) => (
                    <div
                      key={line.line_id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">
                            {new Date(`${line.posted_date}T00:00:00`).toLocaleDateString("pt-BR")}
                          </span>
                          <span className="font-semibold text-sm text-slate-900">
                            {line.description}
                          </span>
                          <Badge
                            variant={
                              line.status === "RECONCILED"
                                ? "success"
                                : line.status === "SUGGESTED"
                                  ? "warning"
                                  : "default"
                            }
                          >
                            {line.status === "RECONCILED"
                              ? "Conciliado"
                              : line.status === "SUGGESTED"
                                ? `Sugestão (${line.match_score ?? 80}%)`
                                : line.status === "IGNORED"
                                  ? "Ignorado"
                                  : "Sem par"}
                          </Badge>
                        </div>
                        {line.suggested_transaction_summary && (
                          <p className="text-xs text-emerald-700 flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Vínculo: {line.suggested_transaction_summary}
                            {line.suggested_tx_status === "PENDING"
                              ? " [Pendente → será confirmado]"
                              : ""}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`font-bold text-sm ${
                            Number(line.amount) >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {formatBRL(line.amount)}
                        </span>

                        {line.status === "SUGGESTED" &&
                          line.matched_transaction_id && (
                            <Button
                              onClick={() =>
                                reconcileMutation.mutate({
                                  lineId: line.line_id,
                                  txId: line.matched_transaction_id!,
                                })
                              }
                              disabled={reconcileMutation.isPending}
                            >
                              Conciliar & Confirmar
                            </Button>
                          )}

                        {(line.status === "UNMATCHED" ||
                          line.status === "SUGGESTED") && (
                          <Button
                            variant="outline"
                            onClick={() => ignoreMutation.mutate(line.line_id)}
                            disabled={ignoreMutation.isPending}
                          >
                            Ignorar
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
