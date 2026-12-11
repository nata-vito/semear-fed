import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Palette,
  Trash2,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  updateChurchBranding,
} from "@/features/admin/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

const SCOPE_OPTIONS = [
  { value: "whatsapp:webhook", label: "WhatsApp Bot (lookup + lançamentos)" },
  { value: "contributions:create", label: "Criar lançamentos" },
  { value: "contributions:read", label: "Consultar membros/lançamentos" },
  { value: "reports:read", label: "Consultar balancetes" },
];

export function AdminSettingsPage() {
  const { config } = useTenantTheme();
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const isAdmin = session?.role === "CHURCH_ADMIN";

  // Branding & Financial rules state
  const [name, setName] = useState(config.name);
  const [logoUrl, setLogoUrl] = useState(config.theme.logo_url ?? "");
  const [primaryColor, setPrimaryColor] = useState(config.theme.primary_color);
  const [secondaryColor, setSecondaryColor] = useState(config.theme.secondary_color);
  const [accentColor, setAccentColor] = useState(config.theme.accent_color);
  const [titheEnabled, setTitheEnabled] = useState(config.tithe_of_tithes_enabled);
  const [titheRate, setTitheRate] = useState(config.tithe_of_tithes_rate);
  const [brandingSaved, setBrandingSaved] = useState(false);

  // API Key state
  const [keyName, setKeyName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    "whatsapp:webhook",
    "contributions:create",
    "contributions:read",
  ]);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setName(config.name);
    setLogoUrl(config.theme.logo_url ?? "");
    setPrimaryColor(config.theme.primary_color);
    setSecondaryColor(config.theme.secondary_color);
    setAccentColor(config.theme.accent_color);
    setTitheEnabled(config.tithe_of_tithes_enabled);
    setTitheRate(config.tithe_of_tithes_rate);
  }, [config]);

  const { data: apiKeys, isLoading: keysLoading } = useQuery({
    queryKey: ["integration-api-keys"],
    queryFn: listApiKeys,
    enabled: isAdmin,
  });

  const brandingMutation = useMutation({
    mutationFn: updateChurchBranding,
    onSuccess: () => {
      setBrandingSaved(true);
      queryClient.invalidateQueries({ queryKey: ["public-tenant-config"] });
      queryClient.invalidateQueries({ queryKey: ["balance-sheet"] });
      queryClient.invalidateQueries({ queryKey: ["annual-balance-sheet"] });
      setTimeout(() => setBrandingSaved(false), 3000);
    },
  });

  const createKeyMutation = useMutation({
    mutationFn: createApiKey,
    onSuccess: (created) => {
      setNewlyCreatedKey(created.raw_api_key);
      setKeyName("");
      queryClient.invalidateQueries({ queryKey: ["integration-api-keys"] });
    },
  });

  const revokeKeyMutation = useMutation({
    mutationFn: revokeApiKey,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integration-api-keys"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/membro" replace />;

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleBrandingSubmit = (e: FormEvent) => {
    e.preventDefault();
    brandingMutation.mutate({
      name,
      logo_url: logoUrl,
      primary_color: primaryColor,
      secondary_color: secondaryColor,
      accent_color: accentColor,
      tithe_of_tithes_enabled: titheEnabled,
      tithe_of_tithes_rate: titheRate,
    });
  };

  const handleCreateKey = (e: FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || selectedScopes.length === 0) return;
    createKeyMutation.mutate({ name: keyName.trim(), scopes: selectedScopes });
  };

  const handleCopyKey = async () => {
    if (!newlyCreatedKey) return;
    await navigator.clipboard.writeText(newlyCreatedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="space-y-1">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Painel Administrativo
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            Configurações White-Label & Integrações
          </h1>
        </div>

        {/* Section 1: White-Label Branding */}
        <Card className="space-y-5">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Palette className="h-5 w-5 text-[var(--brand-primary)]" />
            Identidade Visual da Igreja
          </div>

          {brandingMutation.isError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {brandingMutation.error instanceof ApiError
                ? brandingMutation.error.message
                : "Erro ao salvar personalização."}
            </div>
          )}

          {brandingSaved && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              Identidade visual atualizada com sucesso!
            </div>
          )}

          <form onSubmit={handleBrandingSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="brand-name"
                label="Nome de Exibição da Igreja"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                id="brand-logo"
                type="url"
                label="URL da Logo (opcional)"
                placeholder="https://suaigreja.org.br/logo.png"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center justify-between text-sm font-medium text-slate-700">
                Cor Primária
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white"
                />
              </label>
              <label className="flex items-center justify-between text-sm font-medium text-slate-700">
                Cor Secundária
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white"
                />
              </label>
              <label className="flex items-center justify-between text-sm font-medium text-slate-700">
                Cor de Destaque
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white"
                />
              </label>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={titheEnabled}
                    onChange={(e) => setTitheEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--brand-primary)]"
                  />
                  Calcular Dízimo dos Dízimos nos Balancetes
                </label>
                {titheEnabled && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="tithe-rate" className="text-xs font-medium text-slate-700">
                      Percentual (%):
                    </label>
                    <input
                      id="tithe-rate"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={titheRate}
                      onChange={(e) => setTitheRate(e.target.value)}
                      className="h-9 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                    />
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-600">
                Meses já fechados mantêm a taxa histórica registrada na época do fechamento.
              </p>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                style={{ backgroundColor: primaryColor }}
                disabled={brandingMutation.isPending}
              >
                {brandingMutation.isPending ? "Salvando..." : "Salvar Identidade Visual"}
              </Button>
            </div>
          </form>
        </Card>

        {/* Section 2: API Keys for AI Agents & WhatsApp */}
        <Card className="space-y-5">
          <div>
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <KeyRound className="h-5 w-5 text-[var(--brand-primary)]" />
              API Keys — Agentes de IA & Bots de WhatsApp
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Gere chaves com escopo restrito para conectar bots de WhatsApp (n8n / Evolution API /
              Cloud API) ou agentes de IA usando o cabeçalho{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">X-API-Key</code>.
            </p>
          </div>

          {newlyCreatedKey && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <p className="text-xs font-semibold text-amber-900">
                Copie sua nova API Key agora — por segurança, ela não será exibida novamente:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded-lg bg-white px-3 py-2 text-xs font-mono border border-amber-200 text-slate-900">
                  {newlyCreatedKey}
                </code>
                <Button variant="outline" onClick={handleCopyKey}>
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={handleCreateKey} className="space-y-4 rounded-xl bg-slate-50 p-4 border border-slate-200">
            <Input
              id="api-key-name"
              label="Nome da Integração"
              placeholder="Ex: Bot WhatsApp Tesouraria"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              required
            />

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700">Permissões (Escopos):</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SCOPE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes(opt.value)}
                      onChange={() => toggleScope(opt.value)}
                      className="accent-[var(--brand-primary)]"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={createKeyMutation.isPending || selectedScopes.length === 0}
              >
                {createKeyMutation.isPending ? "Gerando..." : "Gerar Nova API Key"}
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Chaves da Igreja</h3>
            {keysLoading ? (
              <p className="text-xs text-slate-500">Carregando...</p>
            ) : !apiKeys || apiKeys.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma API Key criada ainda.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {apiKeys.map((k) => (
                  <div
                    key={k.key_id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900">{k.name}</span>
                        <Badge variant={k.is_active ? "success" : "danger"}>
                          {k.is_active ? "Ativa" : "Revogada"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 font-mono">
                        {k.key_prefix}•••••••• • Escopos: {k.scopes.join(", ")}
                      </p>
                    </div>
                    {k.is_active && (
                      <Button
                        variant="outline"
                        onClick={() => revokeKeyMutation.mutate(k.key_id)}
                        disabled={revokeKeyMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                        Revogar
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
