import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Clock, ShieldCheck, X } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { listAdminTickets, reviewAdminTicket } from "@/features/tickets/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

type StatusTab = "PENDING" | "APPROVED" | "REJECTED";

export function TicketsPage() {
  const { session, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<StatusTab>("PENDING");
  const [notesByTicket, setNotesByTicket] = useState<Record<string, string>>({});

  const { data: tickets, isLoading } = useQuery({
    queryKey: ["admin-tickets", activeTab],
    queryFn: () => listAdminTickets(activeTab),
    enabled: session?.role === "CHURCH_ADMIN",
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      ticketId,
      decision,
    }: {
      ticketId: string;
      decision: "APPROVED" | "REJECTED";
    }) =>
      reviewAdminTicket(ticketId, {
        decision,
        review_notes: notesByTicket[ticketId] || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.role !== "CHURCH_ADMIN") return <Navigate to="/membro" replace />;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Painel Administrativo
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[var(--brand-primary)]" />
              Painel de Tickets — Aprovação ADM
            </h1>
          </div>
        </div>

        <div className="flex gap-2">
          {(["PENDING", "APPROVED", "REJECTED"] as StatusTab[]).map((tab) => (
            <Button
              key={tab}
              variant={activeTab === tab ? "primary" : "outline"}
              onClick={() => setActiveTab(tab)}
            >
              {tab === "PENDING"
                ? "Pendentes"
                : tab === "APPROVED"
                  ? "Aprovados"
                  : "Rejeitados"}
            </Button>
          ))}
        </div>

        {reviewMutation.isError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {reviewMutation.error instanceof ApiError
              ? reviewMutation.error.message
              : "Erro ao processar decisão."}
          </div>
        )}

        {isLoading ? (
          <Card className="text-center text-sm text-slate-500">
            Carregando solicitações...
          </Card>
        ) : !tickets || tickets.length === 0 ? (
          <Card className="text-center py-10 space-y-2">
            <Clock className="mx-auto h-8 w-8 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">
              Nenhuma solicitação nesta categoria.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket) => (
              <Card key={ticket.ticket_id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-slate-900">
                        {ticket.requester_name}
                      </h2>
                      <Badge
                        variant={
                          ticket.status === "APPROVED"
                            ? "success"
                            : ticket.status === "REJECTED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {ticket.status === "PENDING"
                          ? "Aguardando aprovação"
                          : ticket.status === "APPROVED"
                            ? "Aprovado"
                            : "Rejeitado"}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600">{ticket.requester_email}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {ticket.requester_phone ?? "Sem telefone"}
                      {ticket.requester_congregation
                        ? ` • ${ticket.requester_congregation}`
                        : ""}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(ticket.created_at).toLocaleString("pt-BR")}
                  </span>
                </div>

                {ticket.justification && (
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 border border-slate-200">
                    <span className="text-xs font-semibold uppercase text-slate-500 block mb-1">
                      Justificativa
                    </span>
                    {ticket.justification}
                  </div>
                )}

                {ticket.status === "PENDING" ? (
                  <div className="space-y-3 pt-1">
                    <input
                      type="text"
                      placeholder="Observação opcional (ex: Aprovado pela diretoria)"
                      value={notesByTicket[ticket.ticket_id] ?? ""}
                      onChange={(e) =>
                        setNotesByTicket((prev) => ({
                          ...prev,
                          [ticket.ticket_id]: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={() =>
                          reviewMutation.mutate({
                            ticketId: ticket.ticket_id,
                            decision: "APPROVED",
                          })
                        }
                        disabled={reviewMutation.isPending}
                      >
                        <Check className="h-4 w-4" />
                        Aprovar como ADM
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() =>
                          reviewMutation.mutate({
                            ticketId: ticket.ticket_id,
                            decision: "REJECTED",
                          })
                        }
                        disabled={reviewMutation.isPending}
                      >
                        <X className="h-4 w-4" />
                        Rejeitar
                      </Button>
                    </div>
                  </div>
                ) : (
                  ticket.review_notes && (
                    <p className="text-xs text-slate-500">
                      <strong>Observação da análise:</strong> {ticket.review_notes}
                    </p>
                  )
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
