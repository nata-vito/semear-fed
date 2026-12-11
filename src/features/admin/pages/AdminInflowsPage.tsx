import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ExternalLink,
  PlusCircle,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  batchApproveInflows,
  createAdminInflow,
  listAdminInflows,
  listCategories,
  reverseTransaction,
  reviewAdminInflow,
} from "@/features/admin/api";
import { MemberCombobox } from "@/features/admin/components/MemberCombobox";
import { formatBRL, openAttachmentInNewTab } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

type StatusTab = "PENDING" | "CONFIRMED" | "REJECTED" | "REVERSED" | "";

export function AdminInflowsPage() {
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const currentYear = new Date().getFullYear();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [statusTab, setStatusTab] = useState<StatusTab>("PENDING");
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  // Batch selection & confirmation modal
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchModalMode, setBatchModalMode] = useState<"SELECTED" | "FILTERED" | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);

  // Reversal modal
  const [reverseTargetId, setReverseTargetId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  // Manual inflow form
  const [showNewForm, setShowNewForm] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [memberUserId, setMemberUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [competenceDate, setCompetenceDate] = useState(todayStr);
  const [paymentMethod, setPaymentMethod] = useState("CASH_ENVELOPE");
  const [congregation, setCongregation] = useState("");
  const [description, setDescription] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const isAdmin = session?.role === "CHURCH_ADMIN";

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setSelectedIds([]);
  }, [statusTab, selectedYear, debouncedSearch]);

  const { data: categories } = useQuery({
    queryKey: ["categories", "INCOME"],
    queryFn: () => listCategories("INCOME"),
    enabled: isAdmin,
  });

  const { data: inflows, isLoading } = useQuery({
    queryKey: ["admin-inflows", selectedYear, statusTab, debouncedSearch],
    queryFn: () =>
      listAdminInflows({
        year: selectedYear,
        status: statusTab || undefined,
        search: debouncedSearch || undefined,
      }),
    enabled: isAdmin,
  });

  useEffect(() => {
    if (!categoryId && categories && categories.length > 0) {
      setCategoryId(categories[0].category_id);
    }
  }, [categories, categoryId]);

  const invalidateFinanceQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-inflows"] });
    queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
    queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
    queryClient.invalidateQueries({ queryKey: ["annual-balance-sheet"] });
  };

  const reviewMutation = useMutation({
    mutationFn: ({
      txId,
      decision,
    }: {
      txId: string;
      decision: "CONFIRMED" | "REJECTED";
    }) =>
      reviewAdminInflow(txId, {
        decision,
        rejection_reason:
          decision === "REJECTED" ? rejectReasons[txId] || undefined : undefined,
      }),
    onSuccess: invalidateFinanceQueries,
  });

  const batchMutation = useMutation({
    mutationFn: batchApproveInflows,
    onSuccess: (res) => {
      setBatchModalMode(null);
      setSelectedIds([]);
      const skippedMsg =
        res.skipped_closed_period_count > 0
          ? ` (${res.skipped_closed_period_count} ignorado(s) por pertencerem a mês fechado)`
          : "";
      setBatchFeedback(
        `${res.confirmed_count} lançamento(s) confirmado(s), somando ${formatBRL(res.confirmed_total)}${skippedMsg}.`
      );
      invalidateFinanceQueries();
    },
  });

  const createMutation = useMutation({
    mutationFn: createAdminInflow,
    onSuccess: () => {
      setShowNewForm(false);
      setAmount("");
      setDescription("");
      setCongregation("");
      setMemberUserId("");
      setReceiptFile(null);
      setStatusTab("CONFIRMED");
      invalidateFinanceQueries();
      queryClient.invalidateQueries({ queryKey: ["admin-congregations"] });
    },
  });

  const reverseMutation = useMutation({
    mutationFn: ({ txId, reason }: { txId: string; reason: string }) =>
      reverseTransaction(txId, reason),
    onSuccess: () => {
      setReverseTargetId(null);
      setReverseReason("");
      setBatchFeedback("Lançamento estornado com registro de auditoria.");
      invalidateFinanceQueries();
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  const pendingInflows = inflows?.filter((tx) => tx.status === "PENDING") ?? [];
  const modalTargets =
    batchModalMode === "SELECTED"
      ? pendingInflows.filter((tx) => selectedIds.includes(tx.transaction_id))
      : pendingInflows;
  const modalTotal = modalTargets.reduce((sum, tx) => sum + Number(tx.amount), 0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!categoryId) return;
    createMutation.mutate({
      category_id: categoryId,
      amount: amount.replace(",", ".").trim(),
      competence_date: competenceDate,
      payment_method: paymentMethod,
      member_user_id: memberUserId || undefined,
      description: description.trim() || undefined,
      congregation: congregation.trim() || undefined,
      receipt: receiptFile,
    });
  };

  const handleConfirmBatch = () => {
    if (!batchModalMode) return;
    if (batchModalMode === "SELECTED") {
      batchMutation.mutate({
        mode: "SELECTED",
        transaction_ids: selectedIds,
      });
    } else {
      batchMutation.mutate({
        mode: "FILTERED",
        year: selectedYear,
        search: debouncedSearch || undefined,
      });
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Painel Administrativo
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              Controle de Entradas & Conferência
            </h1>
          </div>

          <Button onClick={() => setShowNewForm((prev) => !prev)}>
            <PlusCircle className="h-4 w-4" />
            {showNewForm ? "Fechar formulário" : "Novo Lançamento de Entrada"}
          </Button>
        </div>

        {showNewForm && (
          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Registrar Entrada Manual (Confirmada)
              </h2>
              <p className="text-xs text-slate-600">
                Busque o membro pelo nome para vincular ao extrato dele ou deixe como
                oferta geral/anônima.
              </p>
            </div>

            {createMutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                {createMutation.error instanceof ApiError
                  ? createMutation.error.message
                  : "Erro ao registrar entrada."}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <MemberCombobox
                  value={memberUserId}
                  onChange={(uid) => setMemberUserId(uid)}
                  allowAnonymous
                />

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">
                    Categoria de Entrada
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {categories?.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  id="inflow-amount"
                  label="Valor (R$)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="200.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                <Input
                  id="inflow-date"
                  label="Data"
                  type="date"
                  value={competenceDate}
                  onChange={(e) => setCompetenceDate(e.target.value)}
                  required
                />
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">
                    Forma
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="CASH_ENVELOPE">Dinheiro / Envelope</option>
                    <option value="PIX">PIX</option>
                    <option value="TRANSFER">Transferência</option>
                    <option value="CARD">Cartão</option>
                    <option value="OTHER">Outro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  id="inflow-desc"
                  label="Descrição (opcional)"
                  placeholder="Ex: Culto de domingo à noite"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <Input
                  id="inflow-congregation"
                  label="Congregação / Filial (opcional)"
                  placeholder="Ex: Sede, Filial Norte"
                  value={congregation}
                  onChange={(e) => setCongregation(e.target.value)}
                />
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">
                    Comprovante (opcional)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                    className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Salvando..." : "Confirmar e Salvar Entrada"}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Filter & Search Bar */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["PENDING", "Pendentes"],
                  ["CONFIRMED", "Confirmadas"],
                  ["REJECTED", "Rejeitadas"],
                  ["REVERSED", "Estornadas"],
                  ["", "Todas"],
                ] as [StatusTab, string][]
              ).map(([tab, label]) => (
                <Button
                  key={label}
                  variant={statusTab === tab ? "primary" : "outline"}
                  onClick={() => setStatusTab(tab)}
                >
                  {label}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por membro ou descrição..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="h-10 w-64 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm"
                />
              </div>

              <select
                aria-label="Selecionar ano"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {statusTab === "PENDING" && pendingInflows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <span className="text-sm text-slate-700">
                <strong>{pendingInflows.length}</strong> lançamento(s) pendente(s) no filtro atual
                {selectedIds.length > 0 && ` • ${selectedIds.length} selecionado(s)`}
              </span>
              <div className="flex flex-wrap gap-2">
                {selectedIds.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => setBatchModalMode("SELECTED")}
                  >
                    <Check className="h-4 w-4" />
                    Aprovar Selecionados ({selectedIds.length})
                  </Button>
                )}
                <Button onClick={() => setBatchModalMode("FILTERED")}>
                  <CheckCheck className="h-4 w-4" />
                  Aprovar Todos os Pendentes
                </Button>
              </div>
            </div>
          )}
        </div>

        {batchFeedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 flex items-center justify-between gap-2">
            <span>{batchFeedback}</span>
            <button
              type="button"
              onClick={() => setBatchFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {reviewMutation.isError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {reviewMutation.error instanceof ApiError
              ? reviewMutation.error.message
              : "Erro ao conferir lançamento."}
          </div>
        )}

        {isLoading ? (
          <Card className="text-center text-sm text-slate-500">Carregando entradas...</Card>
        ) : !inflows || inflows.length === 0 ? (
          <Card className="text-center py-10 text-sm text-slate-500">
            Nenhuma entrada encontrada para este filtro.
          </Card>
        ) : (
          <div className="space-y-3">
            {inflows.map((tx) => (
              <Card key={tx.transaction_id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {tx.status === "PENDING" && (
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${tx.category_name}`}
                        checked={selectedIds.includes(tx.transaction_id)}
                        onChange={() => toggleSelect(tx.transaction_id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 accent-[var(--brand-primary)] cursor-pointer"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {tx.category_name}
                        </span>
                        <Badge
                          variant={
                            tx.status === "CONFIRMED"
                              ? "success"
                              : tx.status === "REJECTED" || tx.status === "REVERSED"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {tx.status === "PENDING"
                            ? "Aguardando conferência"
                            : tx.status === "CONFIRMED"
                              ? "Confirmado"
                              : tx.status === "REVERSED"
                                ? "Estornado"
                                : "Rejeitado"}
                        </Badge>
                        {tx.congregation && <Badge>{tx.congregation}</Badge>}
                      </div>
                      <p className="text-sm text-slate-700 mt-0.5">
                        {tx.member_name ? (
                          <>
                            Membro:{" "}
                            <Link
                              to={`/admin/membros?id=${tx.member_user_id}`}
                              className="font-semibold hover:underline text-[var(--brand-primary)]"
                            >
                              {tx.member_name}
                            </Link>{" "}
                            ({tx.member_email})
                          </>
                        ) : (
                          <span className="text-slate-500">Oferta Geral / Anônima</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(`${tx.competence_date}T00:00:00`).toLocaleDateString("pt-BR")} •{" "}
                        {tx.payment_method}
                        {tx.description ? ` • ${tx.description}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-slate-900">
                      {formatBRL(tx.amount)}
                    </span>
                    {tx.attachments[0] && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          openAttachmentInNewTab(tx.attachments[0].download_url)
                        }
                      >
                        <ExternalLink className="h-4 w-4" />
                        Ver Comprovante
                      </Button>
                    )}
                    {tx.status === "CONFIRMED" && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setReverseTargetId(tx.transaction_id);
                          setReverseReason("");
                        }}
                      >
                        <RotateCcw className="h-4 w-4 text-rose-600" />
                        Estornar
                      </Button>
                    )}
                  </div>
                </div>

                {tx.status === "PENDING" && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                    <input
                      type="text"
                      placeholder="Motivo (obrigatório apenas se rejeitar)"
                      value={rejectReasons[tx.transaction_id] ?? ""}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({
                          ...prev,
                          [tx.transaction_id]: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-[200px] h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <Button
                      onClick={() =>
                        reviewMutation.mutate({
                          txId: tx.transaction_id,
                          decision: "CONFIRMED",
                        })
                      }
                      disabled={reviewMutation.isPending}
                    >
                      <Check className="h-4 w-4" />
                      Confirmar
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        reviewMutation.mutate({
                          txId: tx.transaction_id,
                          decision: "REJECTED",
                        })
                      }
                      disabled={reviewMutation.isPending}
                    >
                      <X className="h-4 w-4" />
                      Rejeitar
                    </Button>
                  </div>
                )}

                {tx.rejection_reason && (
                  <p className="text-xs text-rose-700">
                    <strong>
                      {tx.status === "REVERSED" ? "Registro de estorno:" : "Motivo da rejeição:"}
                    </strong>{" "}
                    {tx.rejection_reason}
                  </p>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Modal for Audited Reversal */}
      {reverseTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-md space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Estornar Lançamento (Auditado)
            </h2>
            <p className="text-xs text-slate-600">
              O histórico nunca é apagado: o lançamento ficará marcado como{" "}
              <strong>Estornado</strong> no AuditLog e sairá do balancete do mês.
            </p>
            <Input
              id="reverse-inflow-reason"
              label="Motivo do Estorno (mín. 5 caracteres)"
              placeholder="Ex: Lançamento duplicado na conferência..."
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
            />
            {reverseMutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {reverseMutation.error instanceof ApiError
                  ? reverseMutation.error.message
                  : "Erro ao estornar lançamento."}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setReverseTargetId(null)}
                disabled={reverseMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                onClick={() =>
                  reverseMutation.mutate({
                    txId: reverseTargetId,
                    reason: reverseReason.trim(),
                  })
                }
                disabled={
                  reverseMutation.isPending || reverseReason.trim().length < 5
                }
              >
                <RotateCcw className="h-4 w-4" />
                {reverseMutation.isPending ? "Estornando..." : "Confirmar Estorno"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Confirmation Modal for Batch Approval */}
      {batchModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <Card className="w-full max-w-md space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Confirmar Aprovação em Lote
            </h2>
            <p className="text-sm text-slate-600">
              Você está prestes a confirmar{" "}
              <strong>{modalTargets.length} lançamento(s)</strong>, totalizando{" "}
              <strong className="text-emerald-700">{formatBRL(modalTotal)}</strong>.
            </p>
            <p className="text-xs text-slate-500">
              Lançamentos de meses com balancete já fechado serão ignorados
              automaticamente.
            </p>
            {batchMutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {batchMutation.error instanceof ApiError
                  ? batchMutation.error.message
                  : "Erro na aprovação em lote."}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setBatchModalMode(null)}
                disabled={batchMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleConfirmBatch}
                disabled={batchMutation.isPending || modalTargets.length === 0}
              >
                <CheckCheck className="h-4 w-4" />
                {batchMutation.isPending ? "Aprovando..." : "Confirmar Tudo"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
