import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, FileSearch, Search } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { downloadAuditLogsCsv, listAuditLogs } from "@/features/admin/api";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

export function AdminAuditPage() {
  const { session, isLoading: authLoading } = useAuth();
  const isAdmin = session?.role === "CHURCH_ADMIN";

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [entityType, setEntityType] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: logs, isLoading } = useQuery({
    queryKey: ["admin-audit-logs", entityType, debouncedSearch],
    queryFn: () =>
      listAuditLogs({
        entity_type: entityType || undefined,
        search: debouncedSearch || undefined,
        limit: 100,
      }),
    enabled: isAdmin,
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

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
              <FileSearch className="h-6 w-6 text-[var(--brand-primary)]" />
              Trilha de Auditoria Imutável
            </h1>
            <p className="text-xs text-slate-500">
              Registro cronológico de conferências, estornos, permissões e
              fechamentos para assembleias e auditoria fiscal.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={() =>
              downloadAuditLogsCsv({ entity_type: entityType || undefined })
            }
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
        </header>

        <Card className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar ação, usuário ou ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filtrar entidade"
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">Todas as entidades</option>
            <option value="Transaction">Lançamentos (Transaction)</option>
            <option value="TransactionBatch">Lote (TransactionBatch)</option>
            <option value="Category">Categorias</option>
            <option value="MonthlyClosing">Fechamento Mensal</option>
            <option value="TenantMembership">Membros & Permissões</option>
            <option value="AdminAccessTicket">Tickets ADM</option>
            <option value="RecurringBill">Contas Recorrentes</option>
            <option value="BankStatementImport">Conciliação Bancária</option>
          </select>
        </Card>

        <Card className="space-y-3">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Carregando logs de auditoria...
            </p>
          ) : !logs || logs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Nenhum registro de auditoria encontrado para este filtro.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {logs.map((item) => {
                const isOpen = expandedId === item.log_id;
                return (
                  <div key={item.log_id} className="py-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="default">{item.action}</Badge>
                          <span className="text-xs font-medium text-slate-700">
                            {item.entity_type}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {item.entity_id.slice(0, 8)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Por:{" "}
                          <strong>
                            {item.actor_name || item.actor_email || "Sistema"}
                          </strong>{" "}
                          • {new Date(item.created_at).toLocaleString("pt-BR")}
                        </p>
                      </div>

                      {(item.before_data || item.after_data) && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isOpen ? null : item.log_id)
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          {isOpen ? "Ocultar detalhes" : "Ver Antes / Depois"}
                        </button>
                      )}
                    </div>

                    {isOpen && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200 text-[11px]">
                        <div>
                          <p className="font-semibold text-slate-600 mb-1">
                            Antes
                          </p>
                          <pre className="overflow-x-auto text-slate-700">
                            {item.before_data
                              ? JSON.stringify(item.before_data, null, 2)
                              : "—"}
                          </pre>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-600 mb-1">
                            Depois
                          </p>
                          <pre className="overflow-x-auto text-slate-700">
                            {item.after_data
                              ? JSON.stringify(item.after_data, null, 2)
                              : "—"}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
