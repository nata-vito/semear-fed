import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  PlusCircle,
  X,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  createAdminInflow,
  listAdminInflows,
  listCategories,
  listChurchMembers,
  reviewAdminInflow,
} from "@/features/admin/api";
import { formatBRL, openAttachmentInNewTab } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

type StatusTab = "PENDING" | "CONFIRMED" | "REJECTED" | "";

export function AdminInflowsPage() {
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const currentYear = new Date().getFullYear();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [statusTab, setStatusTab] = useState<StatusTab>("PENDING");
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  // Manual inflow form (on behalf of a specific member or anonymous)
  const [showNewForm, setShowNewForm] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [memberUserId, setMemberUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [competenceDate, setCompetenceDate] = useState(todayStr);
  const [paymentMethod, setPaymentMethod] = useState("CASH_ENVELOPE");
  const [description, setDescription] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const isAdmin = session?.role === "CHURCH_ADMIN";

  const { data: categories } = useQuery({
    queryKey: ["categories", "INCOME"],
    queryFn: () => listCategories("INCOME"),
    enabled: isAdmin,
  });

  const { data: members } = useQuery({
    queryKey: ["admin-church-members"],
    queryFn: listChurchMembers,
    enabled: isAdmin,
  });

  const { data: inflows, isLoading } = useQuery({
    queryKey: ["admin-inflows", selectedYear, statusTab],
    queryFn: () =>
      listAdminInflows({
        year: selectedYear,
        status: statusTab || undefined,
      }),
    enabled: isAdmin,
  });

  useEffect(() => {
    if (!categoryId && categories && categories.length > 0) {
      setCategoryId(categories[0].category_id);
    }
  }, [categories, categoryId]);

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-inflows"] });
      queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
      queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
    },
  });

  const createMutation = useMutation({
    mutationFn: createAdminInflow,
    onSuccess: () => {
      setShowNewForm(false);
      setAmount("");
      setDescription("");
      setMemberUserId("");
      setReceiptFile(null);
      setStatusTab("CONFIRMED");
      queryClient.invalidateQueries({ queryKey: ["admin-inflows"] });
      queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
      queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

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
      receipt: receiptFile,
    });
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
                Você pode vincular este lançamento a um membro específico (aparecerá no
                extrato dele) ou deixar como oferta geral/anônima.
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
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">
                    Membro (opcional)
                  </label>
                  <select
                    value={memberUserId}
                    onChange={(e) => setMemberUserId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">Anônimo / Oferta Geral de Culto</option>
                    {members?.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.full_name} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="inflow-desc"
                  label="Descrição (opcional)"
                  placeholder="Ex: Culto de domingo à noite"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["PENDING", "Pendentes"],
                ["CONFIRMED", "Confirmadas"],
                ["REJECTED", "Rejeitadas"],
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
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {tx.category_name}
                      </span>
                      <Badge
                        variant={
                          tx.status === "CONFIRMED"
                            ? "success"
                            : tx.status === "REJECTED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {tx.status === "PENDING"
                          ? "Aguardando conferência"
                          : tx.status === "CONFIRMED"
                            ? "Confirmado"
                            : "Rejeitado"}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-700 mt-0.5">
                      {tx.member_name ? (
                        <>
                          Membro: <strong>{tx.member_name}</strong> ({tx.member_email})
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

                  <div className="flex items-center gap-3">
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
                    <strong>Motivo da rejeição:</strong> {tx.rejection_reason}
                  </p>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
