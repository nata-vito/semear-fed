import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, PlusCircle } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  createAdminOutflow,
  listAdminOutflows,
  listCategories,
} from "@/features/admin/api";
import { formatBRL, openAttachmentInNewTab } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

export function AdminOutflowsPage() {
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const currentYear = new Date().getFullYear();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | undefined>(undefined);

  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [competenceDate, setCompetenceDate] = useState(todayStr);
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [description, setDescription] = useState("");
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);

  const isAdmin = session?.role === "CHURCH_ADMIN";

  const { data: categories } = useQuery({
    queryKey: ["categories", "EXPENSE"],
    queryFn: () => listCategories("EXPENSE"),
    enabled: isAdmin,
  });

  const { data: outflows, isLoading } = useQuery({
    queryKey: ["admin-outflows", selectedYear, selectedMonth],
    queryFn: () =>
      listAdminOutflows({ year: selectedYear, month: selectedMonth }),
    enabled: isAdmin,
  });

  useEffect(() => {
    if (!categoryId && categories && categories.length > 0) {
      setCategoryId(categories[0].category_id);
    }
  }, [categories, categoryId]);

  const createMutation = useMutation({
    mutationFn: createAdminOutflow,
    onSuccess: () => {
      setAmount("");
      setDescription("");
      setInvoiceFile(null);
      queryClient.invalidateQueries({ queryKey: ["admin-outflows"] });
      queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
      queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  const totalOutflows =
    outflows?.reduce((acc, item) => acc + Number(item.amount), 0) ?? 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!categoryId) return;
    createMutation.mutate({
      category_id: categoryId,
      amount: amount.replace(",", ".").trim(),
      competence_date: competenceDate,
      payment_method: paymentMethod,
      description: description.trim() || undefined,
      invoice: invoiceFile,
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-1">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Painel Administrativo
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            Controle de Saídas / Despesas
          </h1>
        </div>

        <Card className="space-y-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <PlusCircle className="h-5 w-5 text-rose-600" />
            Registrar Nova Saída
          </div>

          {createMutation.isError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {createMutation.error instanceof ApiError
                ? createMutation.error.message
                : "Erro ao registrar saída."}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Categoria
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
              <Input
                id="outflow-amount"
                label="Valor (R$)"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="350.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <Input
                id="outflow-date"
                label="Data"
                type="date"
                value={competenceDate}
                onChange={(e) => setCompetenceDate(e.target.value)}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="PIX">PIX</option>
                  <option value="TRANSFER">Transferência / Boleto</option>
                  <option value="CASH_ENVELOPE">Dinheiro</option>
                  <option value="CARD">Cartão</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="outflow-desc"
                label="Descrição"
                placeholder="Ex: Conta de energia elétrica do templo"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Nota Fiscal / Recibo (opcional)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setInvoiceFile(e.target.files?.[0] ?? null)}
                  className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Salvando..." : "Registrar Saída"}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Histórico de Saídas
              </h2>
              <p className="text-xs text-slate-500">
                Total filtrado: <strong className="text-rose-700">{formatBRL(totalOutflows)}</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <select
                value={selectedMonth ?? ""}
                onChange={(e) =>
                  setSelectedMonth(e.target.value ? Number(e.target.value) : undefined)
                }
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="">Todos os meses</option>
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
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              >
                {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-500 text-center py-6">Carregando...</p>
          ) : !outflows || outflows.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">
              Nenhuma saída registrada neste período.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {outflows.map((tx) => (
                <div
                  key={tx.transaction_id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{tx.category_name}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(`${tx.competence_date}T00:00:00`).toLocaleDateString("pt-BR")} •{" "}
                      {tx.payment_method}
                      {tx.description ? ` • ${tx.description}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-rose-700">
                      - {formatBRL(tx.amount)}
                    </span>
                    {tx.attachments[0] && (
                      <button
                        type="button"
                        onClick={() =>
                          openAttachmentInNewTab(tx.attachments[0].download_url)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Nota
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
