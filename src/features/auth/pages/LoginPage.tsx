import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ShieldCheck } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { devGoogleLogin, googleLogin } from "@/features/auth/api";
import { GoogleSignInButton } from "@/features/auth/components/GoogleSignInButton";
import { listChurches } from "@/features/churches/api";
import {
  ApiError,
  getActiveTenantDomain,
  setActiveTenantDomain,
} from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

export function LoginPage() {
  const { config } = useTenantTheme();
  const { session, isLoading: authLoading, setSessionData } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showDevForm, setShowDevForm] = useState(false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");

  const { data: churches } = useQuery({
    queryKey: ["churches-list"],
    queryFn: listChurches,
    staleTime: 60 * 1000,
    retry: false,
  });

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";

  const handleAuthSuccess = (res: { session: Parameters<typeof setSessionData>[0] }) => {
    setSessionData(res.session);
    if (!res.session) return;
    if (res.session.is_first_access) {
      navigate("/onboarding");
    } else if (res.session.role === "CHURCH_ADMIN") {
      navigate("/admin");
    } else {
      navigate("/membro");
    }
  };

  const loginMutation = useMutation({
    mutationFn: devGoogleLogin,
    onSuccess: handleAuthSuccess,
  });

  const googleLoginMutation = useMutation({
    mutationFn: googleLogin,
    onSuccess: handleAuthSuccess,
  });

  const handleSelectChurchDomain = (domain: string) => {
    setActiveTenantDomain(domain);
    queryClient.invalidateQueries({ queryKey: ["public-tenant-config"] });
    queryClient.invalidateQueries({ queryKey: ["auth-session"] });
  };

  const handleDevSubmit = (e: FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ email, full_name: fullName });
  };

  if (!authLoading && session && config.tenant_id && session.tenant_id === config.tenant_id) {
    if (session.is_first_access) return <Navigate to="/onboarding" replace />;
    return (
      <Navigate
        to={session.role === "CHURCH_ADMIN" ? "/admin" : "/membro"}
        replace
      />
    );
  }

  const activeDomain = getActiveTenantDomain();

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-slate-50">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          {config.theme.logo_url ? (
            <img
              src={config.theme.logo_url}
              alt={config.name}
              className="mx-auto h-14 w-auto object-contain"
            />
          ) : (
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              <ShieldCheck className="h-7 w-7" />
            </div>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {config.name}
          </h1>
          <p className="text-sm text-slate-600">
            Controle transparente de dízimos, ofertas e prestação de contas.
          </p>
        </div>

        {/* Dev helper: switch between registered church custom domains locally */}
        {churches && churches.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 space-y-1.5">
            <label htmlFor="church-switcher" className="block font-medium text-slate-700">
              Igreja ativa (domínio customizado):
            </label>
            <select
              id="church-switcher"
              value={activeDomain || config.domain}
              onChange={(e) => handleSelectChurchDomain(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            >
              <option value="">Selecione uma igreja cadastrada...</option>
              {churches.map((c) => (
                <option key={c.tenant_id} value={c.custom_domain ?? ""}>
                  {c.name} ({c.custom_domain})
                </option>
              ))}
            </select>
          </div>
        )}

        <Card className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">Acesse sua conta</h2>
            <p className="text-sm text-slate-600">
              No seu primeiro acesso via Google, complete seus dados como membro ou
              solicite aprovação para acesso administrativo.
            </p>
          </div>

          {config.is_platform_default && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Nenhuma igreja selecionada neste domínio. Cadastre sua igreja abaixo ou
              selecione uma igreja já cadastrada acima para testar o login.
            </div>
          )}

          {(loginMutation.isError || googleLoginMutation.isError) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {(() => {
                const err = loginMutation.error ?? googleLoginMutation.error;
                return (
                  <>
                    <p className="font-medium">
                      {err instanceof ApiError ? err.message : "Erro ao autenticar."}
                    </p>
                    {err instanceof ApiError && err.hint && (
                      <p className="mt-1">{err.hint}</p>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {!showDevForm ? (
            <div className="space-y-3">
              {googleClientId ? (
                <>
                  <GoogleSignInButton
                    clientId={googleClientId}
                    disabled={config.is_platform_default || googleLoginMutation.isPending}
                    onCredential={(idToken) => googleLoginMutation.mutate(idToken)}
                  />
                  {import.meta.env.DEV && (
                    <div className="text-center">
                      <button
                        type="button"
                        disabled={config.is_platform_default}
                        onClick={() => setShowDevForm(true)}
                        className="text-xs text-slate-500 hover:text-slate-800 underline disabled:opacity-40 cursor-pointer"
                      >
                        Entrar com Google (Modo Dev)
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full"
                  disabled={config.is_platform_default}
                  onClick={() => setShowDevForm(true)}
                >
                  Entrar com Google (Modo Dev)
                </Button>
              )}
            </div>
          ) : (
            <form onSubmit={handleDevSubmit} className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-xs font-medium text-slate-600">
                Modo Desenvolvimento — Simular conta Google:
              </p>
              <Input
                id="google-name"
                label="Nome Completo"
                placeholder="Maria Silva"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                id="google-email"
                type="email"
                label="E-mail Google"
                placeholder="maria@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  className="flex-1"
                  onClick={() => setShowDevForm(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? "Entrando..." : "Continuar"}
                </Button>
              </div>
            </form>
          )}

          <div className="border-t border-slate-200 pt-4 text-center">
            <Link
              to="/cadastrar-igreja"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand-primary)] hover:underline"
            >
              <Building2 className="h-4 w-4" />
              Quer cadastrar sua igreja na plataforma?
            </Link>
          </div>
        </Card>
      </div>
    </main>
  );
}
