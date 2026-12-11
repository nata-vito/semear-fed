import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ExternalLink,
  FileCheck2,
  Pencil,
  Printer,
  Search,
  User,
  Users,
} from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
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
  getMemberReport,
  listChurchMembers,
  updateChurchMember,
} from "@/features/admin/api";
import { formatBRL, openAttachmentInNewTab } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

const STATUS_MAP: Record<string, { label: string; variant: "warning" | "success" | "danger" }> = {
  PENDING: { label: "Em conferência", variant: "warning" },
  CONFIRMED: { label: "Confirmado", variant: "success" },
  REJECTED: { label: "Rejeitado", variant: "danger" },
  REVERSED: { label: "Estornado", variant: "danger" },
};

export function AdminMembersPage() {
  const { session, isLoading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const isAdmin = session?.role === "CHURCH_ADMIN";
  const currentYear = new Date().getFullYear();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>(
    searchParams.get("id") ?? ""
  );
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [showEditMember, setShowEditMember] = useState(false);
  const [editPhone, setEditPhone] = useState("");
  const [editCongregation, setEditCongregation] = useState("");
  const [editRole, setEditRole] = useState<"MEMBER" | "CHURCH_ADMIN">("MEMBER");
  const [editSuccess, setEditSuccess] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["admin-members-directory", debouncedSearch],
    queryFn: () => listChurchMembers(debouncedSearch, 50),
    enabled: isAdmin,
  });

  const { data: report, isLoading: reportLoading } = useQuery({
    queryKey: ["admin-member-report", selectedUserId, selectedYear],
    queryFn: () => getMemberReport(selectedUserId, selectedYear),
    enabled: isAdmin && Boolean(selectedUserId),
  });

  useEffect(() => {
    if (report?.member) {
      setEditPhone(report.member.phone ?? "");
      setEditCongregation(report.member.congregation ?? "");
      setEditRole(
        report.member.role === "CHURCH_ADMIN" ? "CHURCH_ADMIN" : "MEMBER"
      );
    }
  }, [report?.member]);

  const updateMemberMutation = useMutation({
    mutationFn: (payload: {
      phone: string | null;
      congregation: string | null;
      role: "MEMBER" | "CHURCH_ADMIN";
    }) => updateChurchMember(selectedUserId, payload),
    onSuccess: () => {
      setShowEditMember(false);
      setEditSuccess("Dados e permissões do membro atualizados!");
      queryClient.invalidateQueries({ queryKey: ["admin-member-report", selectedUserId] });
      queryClient.invalidateQueries({ queryKey: ["admin-members-directory"] });
      queryClient.invalidateQueries({ queryKey: ["admin-congregations"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  const handleSelectMember = (uid: string) => {
    setSelectedUserId(uid);
    setShowEditMember(false);
    setEditSuccess(null);
    setSearchParams({ id: uid });
  };

  const handleSaveMember = (e: FormEvent) => {
    e.preventDefault();
    updateMemberMutation.mutate({
      phone: editPhone.trim() || null,
      congregation: editCongregation.trim() || null,
      role: editRole,
    });
  };

  const chartData =
    report?.evolution.monthly_series.map((p) => ({
      label: p.label,
      Confirmado: Number(p.confirmed_total),
      Pendente: Number(p.pending_total),
    })) ?? [];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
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
              <Users className="h-6 w-6 text-[var(--brand-primary)]" />
              Membros & Relatório Individual
            </h1>
          </div>

          {report && (
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Imprimir / PDF
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Searchable Member Directory */}
          <Card className="space-y-4 print:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar nome, e-mail ou telefone..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm"
              />
            </div>

            {membersLoading ? (
              <p className="text-xs text-slate-500">Carregando membros...</p>
            ) : !members || members.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum membro encontrado.</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {members.map((m) => {
                  const active = m.user_id === selectedUserId;
                  return (
                    <button
                      key={m.user_id}
                      type="button"
                      onClick={() => handleSelectMember(m.user_id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition cursor-pointer ${
                        active ? "bg-slate-100 ring-1 ring-[var(--brand-primary)]" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm text-slate-900 truncate">
                          {m.full_name}
                        </span>
                        <Badge variant={m.role === "CHURCH_ADMIN" ? "success" : "default"}>
                          {m.role === "CHURCH_ADMIN" ? "ADM" : "Membro"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{m.email}</p>
                      {m.phone && <p className="text-xs text-slate-400">{m.phone}</p>}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Individual Member Report */}
          <div className="lg:col-span-2 space-y-4">
            {!selectedUserId ? (
              <Card className="py-16 text-center space-y-2">
                <User className="mx-auto h-10 w-10 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">
                  Selecione um membro ao lado para visualizar o relatório individual
                </p>
                <p className="text-xs text-slate-500">
                  Você verá os totais do ano, evolução mês a mês e histórico completo com comprovantes.
                </p>
              </Card>
            ) : reportLoading || !report ? (
              <Card className="py-12 text-center text-sm text-slate-500">
                Carregando relatório do membro...
              </Card>
            ) : (
              <>
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {report.member.full_name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {report.member.email}
                        {report.member.phone ? ` • ${report.member.phone}` : ""}
                        {report.member.congregation ? ` • ${report.member.congregation}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                      <Link
                        to={`/membro/recibo-anual?memberId=${report.member.user_id}&year=${selectedYear}`}
                      >
                        <Button variant="outline">
                          <FileCheck2 className="h-4 w-4" />
                          Recibo Anual (PDF)
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        onClick={() => setShowEditMember((v) => !v)}
                      >
                        <Pencil className="h-4 w-4" />
                        Editar Membro
                      </Button>
                      <select
                        aria-label="Selecionar ano"
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                        className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      >
                        {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {editSuccess && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      {editSuccess}
                    </div>
                  )}

                  {showEditMember && (
                    <form
                      onSubmit={handleSaveMember}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 print:hidden"
                    >
                      <p className="text-xs font-semibold text-slate-800">
                        Editar Cadastro & Permissão
                      </p>
                      {updateMemberMutation.isError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                          {updateMemberMutation.error instanceof ApiError
                            ? updateMemberMutation.error.message
                            : "Erro ao atualizar membro."}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Input
                          id="edit-member-phone"
                          label="WhatsApp / Telefone"
                          placeholder="11999998888"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                        />
                        <Input
                          id="edit-member-congregation"
                          label="Congregação / Filial"
                          placeholder="Ex: Sede, Filial Norte"
                          value={editCongregation}
                          onChange={(e) => setEditCongregation(e.target.value)}
                        />
                        <div className="space-y-1.5">
                          <label
                            htmlFor="edit-member-role"
                            className="block text-sm font-medium text-slate-700"
                          >
                            Permissão
                          </label>
                          <select
                            id="edit-member-role"
                            value={editRole}
                            onChange={(e) =>
                              setEditRole(
                                e.target.value as "MEMBER" | "CHURCH_ADMIN"
                              )
                            }
                            className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                          >
                            <option value="MEMBER">Membro</option>
                            <option value="CHURCH_ADMIN">Administrador (ADM)</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setShowEditMember(false)}
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="submit"
                          disabled={updateMemberMutation.isPending}
                        >
                          {updateMemberMutation.isPending
                            ? "Salvando..."
                            : "Salvar Alterações"}
                        </Button>
                      </div>
                    </form>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200">
                      <p className="text-xs text-emerald-700">Confirmado ({selectedYear})</p>
                      <p className="text-xl font-bold text-emerald-800">
                        {formatBRL(report.evolution.total_confirmed)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-3 border border-amber-200">
                      <p className="text-xs text-amber-700">Em conferência</p>
                      <p className="text-xl font-bold text-amber-800">
                        {formatBRL(report.evolution.total_pending)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-100 p-3 border border-slate-200">
                      <p className="text-xs text-slate-600">Lançamentos</p>
                      <p className="text-xl font-bold text-slate-900">
                        {report.evolution.contributions_count}
                      </p>
                    </div>
                  </div>

                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(v: number) => formatBRL(v)} />
                        <Bar dataKey="Confirmado" stackId="a" fill="#10B981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Pendente" stackId="a" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Lançamentos em {selectedYear}
                  </h3>
                  {report.contributions.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      Nenhum lançamento encontrado neste ano.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {report.contributions.map((c) => {
                        const st = STATUS_MAP[c.status] ?? {
                          label: c.status,
                          variant: "default" as const,
                        };
                        return (
                          <div
                            key={c.transaction_id}
                            className="py-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm text-slate-900">
                                  {c.category_name}
                                </span>
                                <Badge variant={st.variant}>{st.label}</Badge>
                              </div>
                              <p className="text-xs text-slate-500">
                                {new Date(`${c.competence_date}T00:00:00`).toLocaleDateString("pt-BR")} •{" "}
                                {c.payment_method}
                                {c.description ? ` • ${c.description}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">
                                {formatBRL(c.amount)}
                              </span>
                              {c.attachments[0] && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openAttachmentInNewTab(c.attachments[0].download_url)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs hover:bg-slate-100 cursor-pointer print:hidden"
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
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
