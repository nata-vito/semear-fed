import { useEffect, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ShieldAlert, UserCheck } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { completeOnboarding } from "@/features/auth/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

export function OnboardingPage() {
  const { config } = useTenantTheme();
  const { session, isLoading, setSessionData } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(session?.full_name ?? "");
  const [phone, setPhone] = useState(session?.phone ?? "");
  const [congregation, setCongregation] = useState(session?.congregation ?? "");
  const [requestAdmin, setRequestAdmin] = useState(false);
  const [justification, setJustification] = useState("");

  useEffect(() => {
    if (session) {
      setFullName((prev) => prev || session.full_name || "");
      setPhone((prev) => prev || session.phone || "");
      setCongregation((prev) => prev || session.congregation || "");
    }
  }, [session]);

  const mutation = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: (updatedSession) => {
      setSessionData(updatedSession);
      if (updatedSession.role === "CHURCH_ADMIN") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/membro", { replace: true });
      }
    },
  });

  if (isLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.onboarding_completed) {
    return (
      <Navigate
        to={session.role === "CHURCH_ADMIN" ? "/admin" : "/membro"}
        replace
      />
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate({
      full_name: fullName || session.full_name,
      phone,
      congregation: congregation || undefined,
      request_admin_access: requestAdmin,
      admin_justification: requestAdmin ? justification || undefined : undefined,
    });
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-slate-50">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-1">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            <UserCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Bem-vindo(a) à {config.name}
          </h1>
          <p className="text-sm text-slate-600">
            Complete seus dados de primeiro acesso para liberar seu portal.
          </p>
        </div>

        <Card className="space-y-5">
          {mutation.isError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {mutation.error instanceof ApiError
                ? mutation.error.message
                : "Não foi possível salvar seu cadastro."}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="onboard-name"
              label="Nome Completo"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input
              id="onboard-phone"
              label="WhatsApp / Telefone (com DDD)"
              placeholder="11999998888"
              helperText="Usado para identificação segura e integrações futuras via WhatsApp."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <Input
              id="onboard-congregation"
              label="Congregação / Campus (opcional)"
              placeholder="Sede"
              value={congregation}
              onChange={(e) => setCongregation(e.target.value)}
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestAdmin}
                  onChange={(e) => setRequestAdmin(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 accent-[var(--brand-primary)]"
                />
                <div className="text-sm">
                  <span className="font-semibold text-slate-900 block">
                    Solicitar acesso Administrativo (Tesouraria / Gestão)
                  </span>
                  <span className="text-xs text-slate-600">
                    Sua solicitação será enviada ao Painel de Tickets para aprovação de um
                    ADM. Enquanto aguarda, você já terá acesso completo como membro.
                  </span>
                </div>
              </label>

              {requestAdmin && (
                <div className="space-y-1.5 pt-1">
                  <label
                    htmlFor="admin-justification"
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                    Cargo ou justificativa para o aprovador
                  </label>
                  <textarea
                    id="admin-justification"
                    rows={3}
                    placeholder="Ex: Tesoureiro da congregação sede..."
                    value={justification}
                    onChange={(e) => setJustification(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
                  />
                </div>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Finalizando..." : "Concluir Cadastro e Acessar"}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
