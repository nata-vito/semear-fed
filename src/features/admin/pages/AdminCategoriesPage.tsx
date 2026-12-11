import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Pencil, PlusCircle, Tag, X } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  createCategory,
  listAdminCategories,
  updateCategory,
} from "@/features/admin/api";
import type { FinanceCategory } from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

export function AdminCategoriesPage() {
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = session?.role === "CHURCH_ADMIN";

  const [name, setName] = useState("");
  const [kind, setKind] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [subjectToTithe, setSubjectToTithe] = useState(false);
  const [sortOrder, setSortOrder] = useState("10");
  const [monthlyBudget, setMonthlyBudget] = useState("");

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTithe, setEditTithe] = useState(false);
  const [editOrder, setEditOrder] = useState("0");
  const [editBudget, setEditBudget] = useState("");

  const { data: categories, isLoading } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => listAdminCategories(undefined, true),
    enabled: isAdmin,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["income-categories"] });
    queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
    queryClient.invalidateQueries({ queryKey: ["annual-balance-sheet"] });
  };

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: () => {
      setName("");
      setSubjectToTithe(false);
      setMonthlyBudget("");
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateCategory>[1];
    }) => updateCategory(id, payload),
    onSuccess: () => {
      setEditingId(null);
      invalidate();
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createMutation.mutate({
      name: name.trim(),
      kind,
      subject_to_tithe_of_tithes: kind === "INCOME" ? subjectToTithe : false,
      sort_order: Number(sortOrder) || 0,
      monthly_budget_limit:
        kind === "EXPENSE" && monthlyBudget.trim()
          ? monthlyBudget.replace(",", ".").trim()
          : null,
    });
  };

  const startEdit = (cat: FinanceCategory) => {
    setEditingId(cat.category_id);
    setEditName(cat.name);
    setEditTithe(cat.subject_to_tithe_of_tithes);
    setEditOrder(String(cat.sort_order));
    setEditBudget(cat.monthly_budget_limit ? String(cat.monthly_budget_limit) : "");
  };

  const incomeCategories = categories?.filter((c) => c.kind === "INCOME") ?? [];
  const expenseCategories = categories?.filter((c) => c.kind === "EXPENSE") ?? [];

  const renderGroup = (title: string, items: FinanceCategory[], isIncome: boolean) => (
    <Card className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <Badge>{items.length}</Badge>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500">Nenhuma categoria cadastrada.</p>
      ) : (
        <div className="divide-y divide-slate-200">
          {items.map((cat) => {
            const isEditing = editingId === cat.category_id;
            return (
              <div key={cat.category_id} className="py-3 space-y-2">
                {isEditing ? (
                  <div className="space-y-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-2">
                        <Input
                          label="Nome"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </div>
                      <Input
                        label="Ordem"
                        type="number"
                        value={editOrder}
                        onChange={(e) => setEditOrder(e.target.value)}
                      />
                    </div>
                    {isIncome ? (
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editTithe}
                          onChange={(e) => setEditTithe(e.target.checked)}
                          className="accent-[var(--brand-primary)]"
                        />
                        Incide Dízimo dos Dízimos
                      </label>
                    ) : (
                      <Input
                        label="Teto Mensal (R$ opcional)"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Ex: 500.00 (0 para ilimitado)"
                        value={editBudget}
                        onChange={(e) => setEditBudget(e.target.value)}
                      />
                    )}
                    <div className="flex gap-2 justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="h-4 w-4" />
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        onClick={() =>
                          updateMutation.mutate({
                            id: cat.category_id,
                            payload: {
                              name: editName.trim(),
                              sort_order: Number(editOrder) || 0,
                              subject_to_tithe_of_tithes: isIncome ? editTithe : undefined,
                              monthly_budget_limit: !isIncome
                                ? editBudget.trim()
                                  ? editBudget.replace(",", ".").trim()
                                  : "0"
                                : undefined,
                            },
                          })
                        }
                        disabled={updateMutation.isPending}
                      >
                        <Check className="h-4 w-4" />
                        Salvar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-medium text-sm ${
                            cat.is_active ? "text-slate-900" : "text-slate-400 line-through"
                          }`}
                        >
                          {cat.name}
                        </span>
                        {!cat.is_active && <Badge variant="danger">Inativa</Badge>}
                        {isIncome && cat.subject_to_tithe_of_tithes && (
                          <Badge variant="success">Base Dízimo dos Dízimos</Badge>
                        )}
                        {!isIncome && cat.monthly_budget_limit && (
                          <Badge variant="warning">
                            Teto: R$ {Number(cat.monthly_budget_limit).toFixed(2)}/mês
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">Ordem: {cat.sort_order}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" onClick={() => startEdit(cat)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() =>
                          updateMutation.mutate({
                            id: cat.category_id,
                            payload: { is_active: !cat.is_active },
                          })
                        }
                        disabled={updateMutation.isPending}
                      >
                        {cat.is_active ? "Desativar" : "Reativar"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );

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
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Tag className="h-6 w-6 text-[var(--brand-primary)]" />
            Categorias Financeiras Dinâmicas
          </h1>
          <p className="text-sm text-slate-600">
            Crie, renomeie e configure quais categorias de entrada entram no cálculo do
            Dízimo dos Dízimos. Categorias desativadas preservam todo o histórico passado.
          </p>
        </div>

        <Card className="space-y-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <PlusCircle className="h-5 w-5 text-[var(--brand-primary)]" />
            Nova Categoria
          </div>

          {(createMutation.isError || updateMutation.isError) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {(() => {
                const err = createMutation.error ?? updateMutation.error;
                return err instanceof ApiError ? err.message : "Erro ao salvar categoria.";
              })()}
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <Input
                  id="cat-name"
                  label="Nome da Categoria"
                  placeholder="Ex: Primícias, Construção, Som e Mídia..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Tipo</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as "INCOME" | "EXPENSE")}
                  className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="INCOME">Entrada (Dízimos/Ofertas)</option>
                  <option value="EXPENSE">Saída (Despesas)</option>
                </select>
              </div>
              <Input
                id="cat-order"
                label="Ordem"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>

            {kind === "INCOME" ? (
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={subjectToTithe}
                  onChange={(e) => setSubjectToTithe(e.target.checked)}
                  className="h-4 w-4 accent-[var(--brand-primary)]"
                />
                Incide no cálculo de <strong>Dízimo dos Dízimos</strong>
              </label>
            ) : (
              <div className="max-w-xs">
                <Input
                  id="cat-budget"
                  label="Teto Mensal de Gasto (R$ opcional)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="Ex: 500.00"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                />
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Criando..." : "Criar Categoria"}
              </Button>
            </div>
          </form>
        </Card>

        {isLoading ? (
          <Card className="text-center text-sm text-slate-500">Carregando categorias...</Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderGroup("Categorias de Entrada", incomeCategories, true)}
            {renderGroup("Categorias de Saída", expenseCategories, false)}
          </div>
        )}
      </div>
    </main>
  );
}
