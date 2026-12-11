import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarRange, Download, Printer } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  downloadAnnualBalanceSheetCsv,
  getAnnualBalanceSheet,
} from "@/features/admin/api";
import { formatBRL } from "@/features/member/api";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

export function AdminAnnualBalanceSheetPage() {
  const { config } = useTenantTheme();
  const { session, isLoading: authLoading } = useAuth();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  const isAdmin = session?.role === "CHURCH_ADMIN";

  const { data: annual, isLoading } = useQuery({
    queryKey: ["annual-balance-sheet", year],
    queryFn: () => getAnnualBalanceSheet(year),
    enabled: isAdmin,
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="space-y-1">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Painel Administrativo
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <CalendarRange className="h-6 w-6 text-[var(--brand-primary)]" />
              Balancete Anual
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/balancete">
              <Button variant="outline">Balancete Mensal</Button>
            </Link>
            <select
              aria-label="Ano"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              onClick={() => downloadAnnualBalanceSheetCsv(year)}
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

        {isLoading || !annual ? (
          <Card className="text-center text-sm text-slate-500">
            Consolidando balancete anual...
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--brand-primary)]">
                    {config.name}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900">
                    Demonstrativo Financeiro Anual — Exercício {annual.year}
                  </h2>
                </div>
                <Badge variant={annual.closed_months_count === 12 ? "success" : "default"}>
                  {annual.closed_months_count}/12 meses fechados
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                  <p className="text-xs text-slate-500">Saldo Inicial do Ano</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {formatBRL(annual.opening_balance)}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
                  <p className="text-xs text-emerald-700">Total Entradas ({annual.year})</p>
                  <p className="text-lg font-bold text-emerald-800 mt-0.5">
                    + {formatBRL(annual.total_income)}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3.5 border border-rose-200">
                  <p className="text-xs text-rose-700">Total Saídas ({annual.year})</p>
                  <p className="text-lg font-bold text-rose-800 mt-0.5">
                    - {formatBRL(annual.total_expense)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900 p-3.5 text-white">
                  <p className="text-xs text-slate-300">Saldo Final do Ano</p>
                  <p className="text-lg font-bold mt-0.5">
                    {formatBRL(annual.closing_balance)}
                  </p>
                </div>
              </div>

              {annual.tithe_of_tithes_enabled && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-indigo-950">
                    Resumo Anual — Dízimo dos Dízimos ({annual.year})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Base Total</span>
                      <strong className="text-sm text-slate-900">
                        {formatBRL(annual.tithe_of_tithes_base_total)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Total Apurado</span>
                      <strong className="text-sm text-indigo-900">
                        {formatBRL(annual.tithe_of_tithes_calculated_total)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Já Repassado</span>
                      <strong className="text-sm text-emerald-700">
                        {formatBRL(annual.tithe_of_tithes_transferred_total)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-indigo-100">
                      <span className="text-slate-500 block">Saldo a Repassar</span>
                      <strong className="text-sm text-amber-700">
                        {formatBRL(annual.tithe_of_tithes_remaining_total)}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* 12-month consolidated table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Mês</th>
                      <th className="py-2.5 px-3 text-right">Entradas</th>
                      <th className="py-2.5 px-3 text-right">Saídas</th>
                      <th className="py-2.5 px-3 text-right">Saldo do Mês</th>
                      <th className="py-2.5 px-3 text-right">Dízimo dos Dízimos</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {annual.monthly_breakdown.map((m) => (
                      <tr key={m.month} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{m.label}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-700">
                          {formatBRL(m.income_total)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-700">
                          {formatBRL(m.expense_total)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                          {formatBRL(m.net_balance)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-indigo-800">
                          {formatBRL(m.tithe_of_tithes_amount)}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <Badge variant={m.is_closed ? "success" : "default"}>
                            {m.is_closed ? "Fechado" : "Aberto"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-emerald-800 border-b border-slate-200 pb-1.5">
                    Entradas do Ano por Categoria
                  </h3>
                  {annual.income_by_category.length === 0 ? (
                    <p className="text-xs text-slate-500">Sem entradas confirmadas.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {annual.income_by_category.map((line) => (
                        <li key={line.category_name} className="py-2 flex justify-between">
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
                    Saídas do Ano por Categoria
                  </h3>
                  {annual.expense_by_category.length === 0 ? (
                    <p className="text-xs text-slate-500">Sem saídas registradas.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {annual.expense_by_category.map((line) => (
                        <li key={line.category_name} className="py-2 flex justify-between">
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
          </div>
        )}
      </div>
    </main>
  );
}
