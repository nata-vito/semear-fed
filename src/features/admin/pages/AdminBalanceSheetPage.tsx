import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarRange,
  Download,
  Lock,
  Printer,
  Send,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  closeBalanceSheetMonth,
  createTitheTransfer,
  downloadBalanceSheetCsv,
  getBalanceSheet,
  listCongregations,
} from "@/features/admin/api";
import { formatBRL } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export function AdminBalanceSheetPage() {
  const { config } = useTenantTheme();
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedCongregation, setSelectedCongregation] = useState("");
  const [notes, setNotes] = useState("");

  const isAdmin = session?.role === "CHURCH_ADMIN";

  const { data: congregations } = useQuery({
    queryKey: ["admin-congregations"],
    queryFn: listCongregations,
    enabled: isAdmin,
  });

  const { data: sheet, isLoading } = useQuery({
    queryKey: ["balance-sheet", year, month, selectedCongregation],
    queryFn: () =>
      getBalanceSheet(year, month, selectedCongregation || undefined),
    enabled: isAdmin,
  });

  const closeMutation = useMutation({
    mutationFn: () =>
      closeBalanceSheetMonth({
        year,
        month,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      setNotes("");
      queryClient.invalidateQueries({ queryKey: ["balance-sheet", year, month] });
      queryClient.invalidateQueries({ queryKey: ["annual-balance-sheet", year] });
    },
  });

  const titheTransferMutation = useMutation({
    mutationFn: () => createTitheTransfer({ year, month }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["balance-sheet", year, month] });
      queryClient.invalidateQueries({ queryKey: ["annual-balance-sheet", year] });
      queryClient.invalidateQueries({ queryKey: ["admin-outflows"] });
      queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="space-y-1">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Painel Administrativo
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              Balancete Mensal
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {congregations && congregations.length > 0 && (
              <select
                aria-label="Congregação"
                value={selectedCongregation}
                onChange={(e) => setSelectedCongregation(e.target.value)}
                className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Todas (Consolidado)</option>
                {congregations.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            <Link to="/admin/balancete-anual">
              <Button variant="outline">
                <CalendarRange className="h-4 w-4" />
                Balancete Anual
              </Button>
            </Link>
            <select
              aria-label="Mês"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {MONTHS.map((m, idx) => (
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
              {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map(
                (y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                )
              )}
            </select>
            <Button
              variant="outline"
              onClick={() => downloadBalanceSheetCsv(year, month)}
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Imprimir / PDF
            </Button>
          </div>
        </div>

        {isLoading || !sheet ? (
          <Card className="text-center text-sm text-slate-500">
            Calculando balancete...
          </Card>
        ) : (
          <>
            <Card className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--brand-primary)]">
                    {config.name}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900">
                    Demonstrativo Financeiro — {MONTHS[month - 1]} / {year}
                  </h2>
                </div>
                <Badge variant={sheet.is_closed ? "success" : "warning"}>
                  {sheet.is_closed ? "Balancete Fechado" : "Mês em Aberto"}
                </Badge>
              </div>

              {sheet.pending_income_count > 0 && !sheet.is_closed && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 print:hidden">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    Existem <strong>{sheet.pending_income_count}</strong> entrada(s)
                    pendente(s) ({formatBRL(sheet.pending_income_total)}) aguardando
                    conferência. Confira em{" "}
                    <Link to="/admin/entradas" className="underline font-semibold">
                      Entradas & Conferência
                    </Link>{" "}
                    antes de fechar o mês.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                  <p className="text-xs text-slate-500">Saldo Anterior</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {formatBRL(sheet.opening_balance)}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
                  <p className="text-xs text-emerald-700">Total Entradas</p>
                  <p className="text-lg font-bold text-emerald-800 mt-0.5">
                    + {formatBRL(sheet.total_income)}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3.5 border border-rose-200">
                  <p className="text-xs text-rose-700">Total Saídas</p>
                  <p className="text-lg font-bold text-rose-800 mt-0.5">
                    - {formatBRL(sheet.total_expense)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900 p-3.5 text-white">
                  <p className="text-xs text-slate-300">Saldo Final</p>
                  <p className="text-lg font-bold mt-0.5">
                    {formatBRL(sheet.closing_balance)}
                  </p>
                </div>
              </div>

              {sheet.tithe_of_tithes.enabled && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-indigo-950">
                        Dízimo dos Dízimos ({Number(sheet.tithe_of_tithes.rate)}%)
                      </h3>
                      <p className="text-xs text-indigo-800">
                        Calculado sobre as categorias de entrada marcadas para repasse.
                      </p>
                    </div>
                    {!sheet.is_closed &&
                      Number(sheet.tithe_of_tithes.remaining_amount) > 0 && (
                        <Button
                          onClick={() => titheTransferMutation.mutate()}
                          disabled={titheTransferMutation.isPending}
                          className="print:hidden"
                        >
                          <Send className="h-4 w-4" />
                          {titheTransferMutation.isPending
                            ? "Lançando..."
                            : `Lançar Repasse (${formatBRL(
                                sheet.tithe_of_tithes.remaining_amount
                              )})`}
                        </Button>
                      )}
                  </div>

                  {titheTransferMutation.isError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                      {titheTransferMutation.error instanceof ApiError
                        ? titheTransferMutation.error.message
                        : "Erro ao lançar repasse."}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Base de Cálculo</span>
                      <strong className="text-sm text-slate-900">
                        {formatBRL(sheet.tithe_of_tithes.base_amount)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Valor Apurado</span>
                      <strong className="text-sm text-indigo-900">
                        {formatBRL(sheet.tithe_of_tithes.calculated_amount)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Já Repassado</span>
                      <strong className="text-sm text-emerald-700">
                        {formatBRL(sheet.tithe_of_tithes.transferred_amount)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">A Repassar</span>
                      <strong className="text-sm text-amber-700">
                        {formatBRL(sheet.tithe_of_tithes.remaining_amount)}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-emerald-800 border-b border-slate-200 pb-1.5">
                    Entradas por Categoria
                  </h3>
                  {sheet.income_by_category.length === 0 ? (
                    <p className="text-xs text-slate-500">Sem entradas confirmadas.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {sheet.income_by_category.map((line) => (
                        <li
                          key={line.category_name}
                          className="py-2 flex justify-between"
                        >
                          <span className="text-slate-700">{line.category_name}</span>
                          <span className="font-semibold text-emerald-700">
                            {formatBRL(line.total)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-rose-800 border-b border-slate-200 pb-1.5">
                    Saídas por Categoria
                  </h3>
                  {sheet.expense_by_category.length === 0 ? (
                    <p className="text-xs text-slate-500">Sem saídas registradas.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {sheet.expense_by_category.map((line) => (
                        <li
                          key={line.category_name}
                          className="py-2 flex justify-between"
                        >
                          <span className="text-slate-700">{line.category_name}</span>
                          <span className="font-semibold text-rose-700">
                            {formatBRL(line.total)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Card>

            {!sheet.is_closed && (
              <Card className="space-y-3 print:hidden">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Lock className="h-4 w-4 text-[var(--brand-primary)]" />
                  Fechar Balancete de {MONTHS[month - 1]}/{year}
                </div>
                <p className="text-xs text-slate-600">
                  Ao fechar o mês, o saldo oficial e a apuração de Dízimo dos Dízimos
                  ficam congelados, bloqueando alterações retroativas.
                </p>
                {closeMutation.isError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    {closeMutation.error instanceof ApiError
                      ? closeMutation.error.message
                      : "Não foi possível fechar o balancete."}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Observação da ata/assembleia (opcional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="flex-1 min-w-[220px] h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                  <Button
                    onClick={() => closeMutation.mutate()}
                    disabled={closeMutation.isPending || sheet.pending_income_count > 0}
                  >
                    <Lock className="h-4 w-4" />
                    {closeMutation.isPending ? "Fechando..." : "Fechar Balancete"}
                  </Button>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  );
}
