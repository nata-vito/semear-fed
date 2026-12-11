import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Clock,
  ExternalLink,
  FileCheck2,
  LogOut,
  PlusCircle,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatBRL,
  getMyEvolution,
  listMyContributions,
  openAttachmentInNewTab,
} from "@/features/member/api";
import { createAdminTicket } from "@/features/tickets/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { NotificationBell } from "@/shared/ui/NotificationBell";

const STATUS_LABELS: Record<string, { label: string; variant: "warning" | "success" | "danger" }> = {
  PENDING: { label: "Em conferência", variant: "warning" },
  CONFIRMED: { label: "Confirmado", variant: "success" },
  REJECTED: { label: "Rejeitado", variant: "danger" },
  REVERSED: { label: "Estornado", variant: "danger" },
};

const PAYMENT_LABELS: Record<string, string> = {
  PIX: "PIX",
  TRANSFER: "Transferência",
  CASH_ENVELOPE: "Envelope",
  CARD: "Cartão",
  OTHER: "Outro",
};

export function MemberDashboardPage() {
  const { config } = useTenantTheme();
  const { session, isLoading, logout, refreshSession } = useAuth();
  const navigate = useNavigate();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string>("");

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [justification, setJustification] = useState("");

  const { data: evolution, isLoading: evoLoading } = useQuery({
    queryKey: ["my-evolution", selectedYear],
    queryFn: () => getMyEvolution(selectedYear),
    enabled: Boolean(session && !session.is_first_access),
  });

  const { data: contributions, isLoading: listLoading } = useQuery({
    queryKey: ["my-contributions", selectedYear, selectedMonth, selectedStatus],
    queryFn: () =>
      listMyContributions({
        year: selectedYear,
        month: selectedMonth,
        status: selectedStatus || undefined,
      }),
    enabled: Boolean(session && !session.is_first_access),
  });

  const ticketMutation = useMutation({
    mutationFn: createAdminTicket,
    onSuccess: async () => {
      setShowRequestForm(false);
      setJustification("");
      await refreshSession();
    },
  });

  if (isLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.is_first_access) return <Navigate to="/onboarding" replace />;

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const handleTicketSubmit = (e: FormEvent) => {
    e.preventDefault();
    ticketMutation.mutate({ justification });
  };

  const rejectedTicket =
    !session.pending_admin_ticket &&
    session.latest_admin_ticket?.status === "REJECTED"
      ? session.latest_admin_ticket
      : null;

  const chartData =
    evolution?.monthly_series.map((p) => ({
      label: p.label,
      Confirmado: Number(p.confirmed_total),
      Pendente: Number(p.pending_total),
    })) ?? [];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
              {config.name}
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Olá, {session.full_name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NotificationBell />
            {session.role === "CHURCH_ADMIN" && (
              <Link to="/admin">
                <Button variant="outline">Painel ADM</Button>
              </Link>
            )}
            <Link to={`/membro/recibo-anual?year=${selectedYear}`}>
              <Button variant="outline">
                <FileCheck2 className="h-4 w-4" />
                Recibo Anual (PDF)
              </Button>
            </Link>
            <Link to="/membro/novo-lancamento">
              <Button>
                <PlusCircle className="h-4 w-4" />
                Novo Lançamento
              </Button>
            </Link>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Sair
            </Button>
          </div>
        </header>

        {session.pending_admin_ticket && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <Clock className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">
                Solicitação de acesso administrativo em análise
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Seu ticket foi enviado para o painel de aprovação da igreja. Assim que um
                administrador aprovar, seu acesso ao painel financeiro será liberado.
              </p>
            </div>
          </div>
        )}

        {rejectedTicket && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                Sua última solicitação de acesso ADM não foi aprovada
              </p>
              {rejectedTicket.review_notes && (
                <p className="text-xs text-rose-800">
                  <strong>Motivo:</strong> {rejectedTicket.review_notes}
                </p>
              )}
            </div>
          </div>
        )}

        {/* KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Confirmado em {selectedYear}
            </p>
            <p className="text-2xl font-bold text-emerald-700">
              {evoLoading ? "..." : formatBRL(evolution?.total_confirmed ?? 0)}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Em conferência ({selectedYear})
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {evoLoading ? "..." : formatBRL(evolution?.total_pending ?? 0)}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">Lançamentos no ano</p>
            <p className="text-2xl font-bold text-slate-900">
              {evoLoading ? "..." : evolution?.contributions_count ?? 0}
            </p>
          </Card>
        </section>

        {/* Month-over-Month Evolution Chart */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[var(--brand-primary)]" />
              <h2 className="text-base font-semibold text-slate-900">
                Evolução Mês a Mês ({selectedYear})
              </h2>
            </div>
            <select
              aria-label="Selecionar ano"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            >
              {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: number) => formatBRL(value)}
                  contentStyle={{ borderRadius: "12px", borderColor: "#E2E8F0" }}
                />
                <Bar dataKey="Confirmado" stackId="a" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pendente" stackId="a" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* History / Statement */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Histórico de Lançamentos
            </h2>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filtrar por mês"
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
                aria-label="Filtrar por status"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="">Todos os status</option>
                <option value="PENDING">Em conferência</option>
                <option value="CONFIRMED">Confirmados</option>
                <option value="REJECTED">Rejeitados</option>
              </select>
            </div>
          </div>

          {listLoading ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Carregando histórico...
            </p>
          ) : !contributions || contributions.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-sm text-slate-600">
                Nenhum lançamento encontrado para este filtro.
              </p>
              <Link to="/membro/novo-lancamento">
                <Button variant="outline">
                  <PlusCircle className="h-4 w-4" />
                  Registrar primeiro dízimo ou oferta
                </Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {contributions.map((item) => {
                const st = STATUS_LABELS[item.status] ?? {
                  label: item.status,
                  variant: "default" as const,
                };
                return (
                  <div
                    key={item.transaction_id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.category_name}
                        </span>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        {new Date(`${item.competence_date}T00:00:00`).toLocaleDateString("pt-BR")} •{" "}
                        {PAYMENT_LABELS[item.payment_method] ?? item.payment_method}
                        {item.description ? ` • ${item.description}` : ""}
                      </p>
                      {item.rejection_reason && (
                        <p className="text-xs text-rose-700">
                          <strong>Motivo da rejeição:</strong> {item.rejection_reason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-base font-bold text-slate-900">
                        {formatBRL(item.amount)}
                      </span>
                      {item.attachments[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            openAttachmentInNewTab(item.attachments[0].download_url)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Comprovante
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {session.role === "MEMBER" && !session.pending_admin_ticket && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[var(--brand-primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Faz parte da tesouraria ou administração?
                  </h2>
                  <p className="text-xs text-slate-600">
                    Solicite acesso administrativo para aprovação no painel de tickets da igreja.
                  </p>
                </div>
              </div>
              {!showRequestForm && (
                <Button variant="outline" onClick={() => setShowRequestForm(true)}>
                  Solicitar acesso ADM
                </Button>
              )}
            </div>

            {showRequestForm && (
              <form
                onSubmit={handleTicketSubmit}
                className="space-y-3 border-t border-slate-200 pt-4"
              >
                {ticketMutation.isError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    {ticketMutation.error instanceof ApiError
                      ? ticketMutation.error.message
                      : "Não foi possível enviar a solicitação."}
                  </div>
                )}
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  placeholder="Informe seu cargo ou justificativa (ex: Tesoureiro eleito na congregação sede)..."
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
                />
                <div className="flex gap-2 justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowRequestForm(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={ticketMutation.isPending}>
                    {ticketMutation.isPending ? "Enviando..." : "Enviar solicitação"}
                  </Button>
                </div>
              </form>
            )}
          </Card>
        )}
      </div>
    </main>
  );
}
