import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  CalendarRange,
  FileSearch,
  FileSpreadsheet,
  Landmark,
  LogOut,
  MessageCircle,
  Settings,
  ShieldCheck,
  Tag,
  Ticket,
  User,
  Users,
} from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getChurchEvolution } from "@/features/admin/api";
import { formatBRL } from "@/features/member/api";
import { listAdminTickets } from "@/features/tickets/api";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { NotificationBell } from "@/shared/ui/NotificationBell";

export function AdminDashboardPage() {
  const { config } = useTenantTheme();
  const { session, isLoading, logout } = useAuth();
  const navigate = useNavigate();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const { data: pendingTickets } = useQuery({
    queryKey: ["admin-tickets", "PENDING"],
    queryFn: () => listAdminTickets("PENDING"),
    enabled: session?.role === "CHURCH_ADMIN",
  });

  const { data: evolution, isLoading: evoLoading } = useQuery({
    queryKey: ["church-evolution", selectedYear],
    queryFn: () => getChurchEvolution(selectedYear),
    enabled: session?.role === "CHURCH_ADMIN",
  });

  if (isLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.role !== "CHURCH_ADMIN") return <Navigate to="/membro" replace />;

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const pendingTicketsCount = pendingTickets?.length ?? 0;
  const pendingInflowsCount = evolution?.pending_inflows_count ?? 0;

  const chartData =
    evolution?.monthly_series.map((p) => ({
      label: p.label,
      Entradas: Number(p.income_total),
      Saídas: Number(p.expense_total),
    })) ?? [];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
              {config.name} • Gestão Financeira
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Olá, {session.full_name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NotificationBell />
            <Badge variant="success">
              <ShieldCheck className="h-3.5 w-3.5 mr-1" />
              ADM da Igreja
            </Badge>
            <Link to="/admin/configuracoes">
              <Button variant="outline">
                <Settings className="h-4 w-4" />
                Configurações & API Keys
              </Button>
            </Link>
            <Link to="/membro">
              <Button variant="outline">
                <User className="h-4 w-4" />
                Meu Portal (Membro)
              </Button>
            </Link>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Sair
            </Button>
          </div>
        </header>

        {/* KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Entradas Confirmadas ({selectedYear})
            </p>
            <p className="text-2xl font-bold text-emerald-700">
              {evoLoading ? "..." : formatBRL(evolution?.total_income ?? 0)}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Saídas ({selectedYear})
            </p>
            <p className="text-2xl font-bold text-rose-700">
              {evoLoading ? "..." : formatBRL(evolution?.total_expense ?? 0)}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Saldo Líquido ({selectedYear})
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {evoLoading ? "..." : formatBRL(evolution?.net_balance ?? 0)}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Entradas a Conferir
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {evoLoading ? "..." : pendingInflowsCount}
            </p>
            <p className="text-xs text-slate-500">
              {formatBRL(evolution?.pending_inflows_total ?? 0)} pendentes
            </p>
          </Card>
        </section>

        {/* Quick Navigation Modules */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link to="/admin/entradas" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <div className="flex items-center justify-between">
                <ArrowUpCircle className="h-6 w-6 text-emerald-600" />
                {pendingInflowsCount > 0 && (
                  <Badge variant="warning">{pendingInflowsCount} pendente(s)</Badge>
                )}
              </div>
              <h2 className="font-semibold text-slate-900">Entradas & Conferência</h2>
              <p className="text-xs text-slate-600">
                Validar comprovantes (individual ou em lote) e lançar dízimos/ofertas.
              </p>
            </Card>
          </Link>

          <Link to="/admin/saidas" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <ArrowDownCircle className="h-6 w-6 text-rose-600" />
              <h2 className="font-semibold text-slate-900">Controle de Saídas</h2>
              <p className="text-xs text-slate-600">
                Registrar despesas, aluguel, contas e notas fiscais da igreja.
              </p>
            </Card>
          </Link>

          <Link to="/admin/balancete" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <FileSpreadsheet className="h-6 w-6 text-[var(--brand-primary)]" />
              <h2 className="font-semibold text-slate-900">Balancete Mensal</h2>
              <p className="text-xs text-slate-600">
                Demonstrativo mensal, Dízimo dos Dízimos, fechamento e CSV/PDF.
              </p>
            </Card>
          </Link>

          <Link to="/admin/balancete-anual" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <CalendarRange className="h-6 w-6 text-indigo-600" />
              <h2 className="font-semibold text-slate-900">Balancete Anual</h2>
              <p className="text-xs text-slate-600">
                Consolidado dos 12 meses, matriz por categoria e Dízimo dos Dízimos.
              </p>
            </Card>
          </Link>

          <Link to="/admin/membros" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <Users className="h-6 w-6 text-[var(--brand-primary)]" />
              <h2 className="font-semibold text-slate-900">Membros & Relatórios</h2>
              <p className="text-xs text-slate-600">
                Pesquisar membros por nome e emitir extrato/evolução individual.
              </p>
            </Card>
          </Link>

          <Link to="/admin/categorias" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <Tag className="h-6 w-6 text-[var(--brand-accent)]" />
              <h2 className="font-semibold text-slate-900">Categorias Dinâmicas</h2>
              <p className="text-xs text-slate-600">
                Criar/editar categorias de entradas, saídas e regra de Dízimo dos Dízimos.
              </p>
            </Card>
          </Link>

          <Link to="/admin/tickets" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <div className="flex items-center justify-between">
                <Ticket className="h-6 w-6 text-amber-600" />
                <Badge variant={pendingTicketsCount > 0 ? "warning" : "default"}>
                  {pendingTicketsCount} pendente(s)
                </Badge>
              </div>
              <h2 className="font-semibold text-slate-900">Tickets de Acesso ADM</h2>
              <p className="text-xs text-slate-600">
                Aprovar ou rejeitar solicitações de acesso administrativo.
              </p>
            </Card>
          </Link>

          <Link to="/admin/whatsapp-bot" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <div className="flex items-center justify-between">
                <MessageCircle className="h-6 w-6 text-emerald-600" />
                <Badge variant="success">Onda 2</Badge>
              </div>
              <h2 className="font-semibold text-slate-900">Bot WhatsApp Global</h2>
              <p className="text-xs text-slate-600">
                Simulador Photo-First, resumo proativo, logs e Meta Cloud API.
              </p>
            </Card>
          </Link>

          <Link to="/admin/governanca" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <div className="flex items-center justify-between">
                <Landmark className="h-6 w-6 text-indigo-600" />
                <Badge variant="warning">Onda 3</Badge>
              </div>
              <h2 className="font-semibold text-slate-900">Governança & Conciliação</h2>
              <p className="text-xs text-slate-600">
                Contas recorrentes, orçamentos por categoria e extrato OFX/CSV.
              </p>
            </Card>
          </Link>

          <Link to="/admin/auditoria" className="block">
            <Card className="h-full space-y-2 hover:border-[var(--brand-primary)] transition">
              <div className="flex items-center justify-between">
                <FileSearch className="h-6 w-6 text-slate-700" />
                <Badge variant="default">Onda 4</Badge>
              </div>
              <h2 className="font-semibold text-slate-900">Trilha de Auditoria</h2>
              <p className="text-xs text-slate-600">
                Logs imutáveis de conferências, estornos, permissões e exportação CSV.
              </p>
            </Card>
          </Link>
        </section>

        {/* Month-over-Month Chart */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[var(--brand-primary)]" />
              <h2 className="text-base font-semibold text-slate-900">
                Evolução Mês a Mês da Igreja ({selectedYear})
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

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: number) => formatBRL(value)}
                  contentStyle={{ borderRadius: "12px", borderColor: "#E2E8F0" }}
                />
                <Legend />
                <Bar dataKey="Entradas" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Saídas" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </main>
  );
}
