import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, FileCheck2, Printer } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { getMemberAnnualReceipt } from "@/features/admin/api";
import { formatBRL, getMyAnnualReceipt } from "@/features/member/api";
import { useAuth } from "@/shared/auth/AuthContext";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

export function MemberAnnualReceiptPage() {
  const { session, isLoading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentYear = new Date().getFullYear();
  const selectedYear = Number(searchParams.get("year")) || currentYear;
  const memberIdParam = searchParams.get("memberId");
  const isAdminLookup = Boolean(
    memberIdParam && session?.role === "CHURCH_ADMIN"
  );

  const { data: receipt, isLoading } = useQuery({
    queryKey: ["annual-receipt", selectedYear, isAdminLookup ? memberIdParam : "me"],
    queryFn: () =>
      isAdminLookup && memberIdParam
        ? getMemberAnnualReceipt(memberIdParam, selectedYear)
        : getMyAnnualReceipt(selectedYear),
    enabled: Boolean(session && !session.is_first_access),
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.is_first_access) return <Navigate to="/onboarding" replace />;

  const backHref = isAdminLookup
    ? `/admin/membros?id=${memberIdParam}`
    : "/membro";

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to={backHref}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {isAdminLookup ? "Voltar ao Relatório do Membro" : "Voltar ao Meu Portal"}
          </Link>

          <div className="flex items-center gap-2">
            <select
              aria-label="Selecionar ano do recibo"
              value={selectedYear}
              onChange={(e) => {
                const next = new URLSearchParams(searchParams);
                next.set("year", e.target.value);
                setSearchParams(next);
              }}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Imprimir / Salvar PDF
            </Button>
          </div>
        </div>

        {isLoading || !receipt ? (
          <Card className="py-12 text-center text-sm text-slate-500">
            Gerando comprovante consolidado anual...
          </Card>
        ) : (
          <Card className="space-y-6 p-8 print:shadow-none print:border-0">
            {/* White-label Header */}
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
              <div className="flex items-center gap-4">
                {receipt.church_logo_url ? (
                  <img
                    src={receipt.church_logo_url}
                    alt={receipt.church_name}
                    className="h-14 w-14 rounded-xl object-contain border border-slate-200 bg-white p-1"
                  />
                ) : (
                  <div
                    className="h-14 w-14 rounded-xl flex items-center justify-center text-white font-bold text-xl"
                    style={{ backgroundColor: receipt.primary_color }}
                  >
                    {receipt.church_name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    {receipt.church_name}
                  </h1>
                  <p className="text-xs text-slate-500">
                    {receipt.church_cnpj ? `CNPJ: ${receipt.church_cnpj}` : "Instituição Religiosa"}
                    {receipt.church_city
                      ? ` • ${receipt.church_city}${receipt.church_state ? `/${receipt.church_state}` : ""}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="text-right space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  Comprovante Anual {receipt.year}
                </div>
                <p className="text-[11px] font-mono text-slate-500">
                  Código: {receipt.receipt_code}
                </p>
              </div>
            </header>

            {/* Member Info & Declaration */}
            <section className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
                    Contribuinte / Membro
                  </p>
                  <p className="text-base font-bold text-slate-900">
                    {receipt.member_name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {receipt.member_email}
                    {receipt.member_phone ? ` • ${receipt.member_phone}` : ""}
                    {receipt.member_congregation
                      ? ` • Congregação: ${receipt.member_congregation}`
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">
                    Total Confirmado ({receipt.year})
                  </p>
                  <p className="text-2xl font-bold text-emerald-700">
                    {formatBRL(receipt.total_confirmed)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {receipt.contributions_count} lançamento(s) confirmado(s)
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 border-t border-slate-200 pt-2">
                Declaramos, para os devidos fins, que o(a) contribuinte acima
                realizou voluntariamente os dízimos e ofertas confirmados neste
                demonstrativo junto à <strong>{receipt.church_name}</strong> no
                exercício de <strong>{receipt.year}</strong>.
              </p>
            </section>

            {/* Category Breakdown */}
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Resumo por Categoria
              </h2>
              {receipt.by_category.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhuma contribuição confirmada em {receipt.year}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {receipt.by_category.map((cat) => (
                    <div
                      key={cat.category_name}
                      className="rounded-xl border border-slate-200 p-3 flex items-center justify-between"
                    >
                      <span className="text-xs font-medium text-slate-700">
                        {cat.category_name}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatBRL(cat.confirmed_total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Detailed Confirmed Entries */}
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Discriminação dos Lançamentos Confirmados
              </h2>
              {receipt.contributions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Sem lançamentos confirmados neste ano.
                </p>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 pr-3">Categoria</th>
                      <th className="py-2 pr-3">Forma</th>
                      <th className="py-2 pr-3">Congregação</th>
                      <th className="py-2 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {receipt.contributions.map((tx) => (
                      <tr key={tx.transaction_id}>
                        <td className="py-2 pr-3 text-slate-700">
                          {new Date(`${tx.competence_date}T00:00:00`).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="py-2 pr-3 font-medium text-slate-900">
                          {tx.category_name}
                        </td>
                        <td className="py-2 pr-3 text-slate-600">
                          {tx.payment_method}
                        </td>
                        <td className="py-2 pr-3 text-slate-600">
                          {tx.congregation || "—"}
                        </td>
                        <td className="py-2 text-right font-semibold text-slate-900">
                          {formatBRL(tx.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Emitido eletronicamente pelo sistema Semear
              </span>
              <span>
                Emissão: {new Date(receipt.issued_at).toLocaleString("pt-BR")}
              </span>
            </footer>
          </Card>
        )}
      </div>
    </main>
  );
}
