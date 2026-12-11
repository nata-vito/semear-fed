import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, CheckCircle2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { registerChurch } from "@/features/churches/api";
import { ApiError, setActiveTenantDomain } from "@/shared/api/client";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

function toSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function RegisterChurchPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#1E40AF");
  const [accentColor, setAccentColor] = useState("#10B981");
  const [logoUrl, setLogoUrl] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");

  const mutation = useMutation({
    mutationFn: registerChurch,
    onSuccess: (created) => {
      setActiveTenantDomain(created.custom_domain);
      queryClient.invalidateQueries({ queryKey: ["public-tenant-config"] });
      queryClient.invalidateQueries({ queryKey: ["churches-list"] });
    },
  });

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slug || slug === toSlug(name)) {
      const generated = toSlug(val);
      setSlug(generated);
      if (!customDomain || customDomain.endsWith(".semear.local")) {
        setCustomDomain(generated ? `financeiro.${generated}.org.br` : "");
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate({
      name,
      slug,
      custom_domain: customDomain,
      city: city || undefined,
      state: stateCode || undefined,
      primary_color: primaryColor,
      secondary_color: "#0F172A",
      accent_color: accentColor,
      logo_url: logoUrl.trim() || undefined,
      initial_admin_name: adminName,
      initial_admin_email: adminEmail,
    });
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-slate-50">
      <div className="w-full max-w-xl space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para o login
        </Link>

        {mutation.isSuccess ? (
          <Card className="space-y-5 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-slate-900">
                Igreja cadastrada com sucesso!
              </h1>
              <p className="text-sm text-slate-600">
                <strong>{mutation.data.name}</strong> já está pronta no domínio{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                  {mutation.data.custom_domain}
                </code>
                .
              </p>
            </div>
            <p className="text-xs text-slate-500">
              O administrador inicial ({mutation.data.initial_admin_email}) já foi
              configurado com acesso total ao painel financeiro e de tickets.
            </p>
            <Button
              size="lg"
              className="w-full"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate("/")}
            >
              Ir para o Login da Igreja
            </Button>
          </Card>
        ) : (
          <Card className="space-y-6">
            <div className="flex items-center gap-3">
              {logoUrl.trim() ? (
                <img
                  src={logoUrl.trim()}
                  alt="Preview da logo"
                  className="h-11 w-11 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              ) : (
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition-colors"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Building2 className="h-5 w-5" />
                </div>
              )}
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Cadastrar Igreja (White-Label)
                </h1>
                <p className="text-sm text-slate-600">
                  Configure domínio customizado, identidade visual e o primeiro ADM.
                </p>
              </div>
            </div>

            {mutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                <p className="font-medium">
                  {mutation.error instanceof ApiError
                    ? mutation.error.message
                    : "Erro ao cadastrar igreja."}
                </p>
                {mutation.error instanceof ApiError && mutation.error.hint && (
                  <p className="mt-1 text-xs text-rose-600">{mutation.error.hint}</p>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                id="church-name"
                label="Nome da Igreja"
                placeholder="Ex: Igreja Evangélica Vida Nova"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="church-slug"
                  label="Identificador (slug)"
                  placeholder="igreja-vida-nova"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                />
                <Input
                  id="church-domain"
                  label="Domínio Customizado"
                  placeholder="financeiro.suaigreja.org.br"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    id="church-city"
                    label="Cidade (opcional)"
                    placeholder="São Paulo"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <Input
                  id="church-state"
                  label="UF"
                  placeholder="SP"
                  maxLength={2}
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value.toUpperCase())}
                />
              </div>

              <Input
                id="church-logo"
                type="url"
                label="URL da Logo da Igreja (opcional)"
                placeholder="https://suaigreja.org.br/logo.png"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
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
                  Cor de Destaque
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white"
                  />
                </label>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Primeiro Administrador (Acesso Inicial)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    id="admin-name"
                    label="Nome do Responsável"
                    placeholder="Pr. Carlos Mendes"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    required
                  />
                  <Input
                    id="admin-email"
                    type="email"
                    label="E-mail Google do ADM"
                    placeholder="carlos@igreja.org.br"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                style={{ backgroundColor: primaryColor }}
                disabled={mutation.isPending}
              >
                {mutation.isPending ? "Cadastrando..." : "Criar Portal White-Label"}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </main>
  );
}
