import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  MessageCircle,
  Mic,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import {
  type BotReply,
  type ProactiveSummaryResponse,
  getWhatsAppBotStatus,
  listChurchMembers,
  listWhatsAppBotLogs,
  resetWhatsAppSimulatorSession,
  sendWhatsAppSimulatorMessage,
  triggerProactiveWhatsAppSummary,
} from "@/features/admin/api";
import { useAuth } from "@/shared/auth/AuthContext";
import { useTenantTheme } from "@/shared/theme/TenantThemeContext";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

interface ChatBubble {
  id: string;
  sender: "user" | "bot";
  text: string;
  attachmentName?: string;
  isAudio?: boolean;
  reply?: BotReply;
}

function FormattedWhatsAppText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1 text-sm leading-relaxed">
      {lines.map((line, idx) => {
        const parts = line.split(/(\*[^*]+\*|`[^`]+`)/g);
        return (
          <p key={idx} className={line === "" ? "h-2" : undefined}>
            {parts.map((part, pIdx) => {
              if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
                return (
                  <strong key={pIdx} className="font-semibold">
                    {part.slice(1, -1)}
                  </strong>
                );
              }
              if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
                return (
                  <code
                    key={pIdx}
                    className="rounded bg-slate-200/70 px-1 py-0.5 text-xs font-mono text-slate-900"
                  >
                    {part.slice(1, -1)}
                  </code>
                );
              }
              return <span key={pIdx}>{part}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export function AdminWhatsAppBotPage() {
  const { config } = useTenantTheme();
  const { session, isLoading } = useAuth();
  const queryClient = useQueryClient();

  const [selectedPhone, setSelectedPhone] = useState("");
  const [customPhone, setCustomPhone] = useState("");
  const [useCustomPhone, setUseCustomPhone] = useState(false);

  const [messageText, setMessageText] = useState("");
  const [isAudioMode, setIsAudioMode] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [chatHistory, setChatHistory] = useState<ChatBubble[]>([]);
  const [sessionState, setSessionState] = useState("IDLE");
  const [queuedCount, setQueuedCount] = useState(0);
  const [resolvedInfo, setResolvedInfo] = useState<string | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [proactivePreview, setProactivePreview] =
    useState<ProactiveSummaryResponse | null>(null);

  const { data: botStatus } = useQuery({
    queryKey: ["whatsapp-bot-status"],
    queryFn: getWhatsAppBotStatus,
    enabled: session?.role === "CHURCH_ADMIN",
  });

  const { data: logs, refetch: refetchLogs } = useQuery({
    queryKey: ["whatsapp-bot-logs"],
    queryFn: () => listWhatsAppBotLogs(40),
    enabled: session?.role === "CHURCH_ADMIN",
  });

  const { data: members } = useQuery({
    queryKey: ["admin-members-for-bot"],
    queryFn: () => listChurchMembers("", 100),
    enabled: session?.role === "CHURCH_ADMIN",
  });

  const membersWithPhone = (members ?? []).filter((m) => Boolean(m.phone));

  useEffect(() => {
    if (!selectedPhone && membersWithPhone.length > 0) {
      setSelectedPhone(membersWithPhone[0].phone ?? "");
    }
  }, [membersWithPhone, selectedPhone]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [chatHistory.length]);

  const activePhone = useCustomPhone ? customPhone.trim() : selectedPhone;

  const sendMutation = useMutation({
    mutationFn: async (opts: {
      text?: string;
      actionId?: string;
      actionLabel?: string;
      file?: File | null;
      audioMode?: boolean;
    }) => {
      if (!activePhone) {
        throw new Error("Selecione um membro com WhatsApp ou digite um telefone.");
      }
      const fd = new FormData();
      fd.set("sender_phone", activePhone);
      if (opts.actionId) {
        fd.set("action_id", opts.actionId);
      } else if (opts.audioMode && opts.text) {
        fd.set("audio_transcript", opts.text);
      } else if (opts.text) {
        fd.set("text", opts.text);
      }
      if (opts.file) {
        fd.set("media", opts.file);
      }
      return sendWhatsAppSimulatorMessage(fd);
    },
    onSuccess: (turn, vars) => {
      setSimError(null);
      const userLabel =
        vars.actionLabel ??
        (vars.text ||
          (vars.file ? `📎 ${vars.file.name}` : "Mensagem enviada"));
      const userBubble: ChatBubble = {
        id: `u-${Date.now()}-${Math.random()}`,
        sender: "user",
        text: userLabel,
        attachmentName: vars.file?.name,
        isAudio: Boolean(vars.audioMode && vars.text),
      };
      const botBubbles: ChatBubble[] = turn.replies.map((reply, idx) => ({
        id: `b-${Date.now()}-${idx}-${Math.random()}`,
        sender: "bot",
        text: reply.text,
        reply,
      }));
      setChatHistory((prev) => [...prev, userBubble, ...botBubbles]);
      setSessionState(turn.session_state);
      setQueuedCount(turn.queued_media_count);
      setResolvedInfo(
        turn.resolved_tenant_name
          ? `${turn.resolved_tenant_name} (${turn.resolved_role ?? "—"})`
          : "Sem igreja ativa / escolha pendente"
      );

      setMessageText("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      queryClient.invalidateQueries({ queryKey: ["whatsapp-bot-status"] });
      queryClient.invalidateQueries({ queryKey: ["whatsapp-bot-logs"] });
      if (turn.created_transaction_id) {
        queryClient.invalidateQueries({ queryKey: ["church-evolution"] });
      }
    },
    onError: (err: Error) => {
      setSimError(err.message);
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => resetWhatsAppSimulatorSession(activePhone),
    onSuccess: () => {
      setChatHistory([]);
      setSessionState("IDLE");
      setQueuedCount(0);
      setResolvedInfo(null);
      setSimError(null);
      setIsAudioMode(false);
      queryClient.invalidateQueries({ queryKey: ["whatsapp-bot-status"] });
    },
    onError: (err: Error) => setSimError(err.message),
  });

  const proactiveMutation = useMutation({
    mutationFn: () => triggerProactiveWhatsAppSummary(),
    onSuccess: (res) => {
      setProactivePreview(res);
      queryClient.invalidateQueries({ queryKey: ["whatsapp-bot-logs"] });
      queryClient.invalidateQueries({ queryKey: ["whatsapp-bot-status"] });
    },
    onError: (err: Error) => setSimError(err.message),
  });

  if (isLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.role !== "CHURCH_ADMIN") return <Navigate to="/membro" replace />;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() && !selectedFile) return;
    sendMutation.mutate({
      text: messageText.trim(),
      file: selectedFile,
      audioMode: isAudioMode,
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar ao Painel Administrativo
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <MessageCircle className="h-6 w-6 text-emerald-600" />
              <h1 className="text-2xl font-bold text-slate-900">
                Bot WhatsApp Global
              </h1>
              <Badge
                variant={
                  botStatus?.mode === "META_CLOUD_API" ? "success" : "warning"
                }
              >
                {botStatus?.mode === "META_CLOUD_API"
                  ? "Meta Cloud API Ativa"
                  : "Modo Simulador Local"}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {config.name} • Número único multi-tenant:{" "}
              <strong>{botStatus?.display_number ?? "+55 11 99999-0000"}</strong>{" "}
              • Webhook: <code>{botStatus?.webhook_path ?? "/api/v1/whatsapp/webhook"}</code>
            </p>
          </div>

          <Button
            variant="outline"
            onClick={() => proactiveMutation.mutate()}
            disabled={proactiveMutation.isPending}
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            {proactiveMutation.isPending
              ? "Gerando Resumo..."
              : "Gerar Resumo Proativo (WhatsApp)"}
          </Button>
        </header>

        {/* Status KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="space-y-1">
            <p className="text-xs text-slate-500">Sessões Ativas na Igreja</p>
            <p className="text-2xl font-bold text-slate-900">
              {botStatus?.active_sessions_count ?? 0}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-slate-500">Comprovantes na Fila (Rajada)</p>
            <p className="text-2xl font-bold text-amber-600">
              {botStatus?.queued_media_count ?? 0}
            </p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-slate-500">Mensagens Registradas</p>
            <p className="text-2xl font-bold text-emerald-700">
              {botStatus?.messages_count ?? 0}
            </p>
          </Card>
        </section>

        {proactivePreview && (
          <Card className="space-y-2 border-emerald-200 bg-emerald-50/70">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Resumo Proativo Gerado ({proactivePreview.period_label}) —{" "}
                {proactivePreview.recipients_count} ADM(s) destinatário(s)
              </div>
              <button
                type="button"
                onClick={() => setProactivePreview(null)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Fechar
              </button>
            </div>
            <div className="rounded-lg bg-white p-3 border border-emerald-200 text-slate-800">
              <FormattedWhatsAppText text={proactivePreview.message_text} />
            </div>
            <p className="text-xs text-emerald-800">
              Destinatários: {proactivePreview.recipients.join(", ") || "Nenhum ADM com telefone cadastrado"}
            </p>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive WhatsApp Simulator */}
          <Card className="lg:col-span-7 flex flex-col space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-emerald-600" />
                <div>
                  <h2 className="font-semibold text-slate-900 text-sm">
                    Simulador Interativo WhatsApp (Fluxo Photo-First & NLU)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Estado: <code>{sessionState}</code> • Fila: {queuedCount}
                    {resolvedInfo ? ` • ${resolvedInfo}` : ""}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => resetMutation.mutate()}
                disabled={!activePhone || resetMutation.isPending}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar Conversa
              </Button>
            </div>

            {/* Sender selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="space-y-1">
                <label
                  htmlFor="sim-member-select"
                  className="text-xs font-medium text-slate-700"
                >
                  Remetente (Membro / ADM)
                </label>
                <select
                  id="sim-member-select"
                  value={useCustomPhone ? "__custom__" : selectedPhone}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setUseCustomPhone(true);
                    } else {
                      setUseCustomPhone(false);
                      setSelectedPhone(e.target.value);
                    }
                    setChatHistory([]);
                    setSessionState("IDLE");
                    setQueuedCount(0);
                    setResolvedInfo(null);
                    setIsAudioMode(false);
                  }}
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
                >
                  {membersWithPhone.map((m) => (
                    <option key={m.user_id} value={m.phone ?? ""}>
                      {m.full_name} ({m.role === "CHURCH_ADMIN" ? "ADM" : "Membro"}) —{" "}
                      {m.phone}
                    </option>
                  ))}
                  <option value="__custom__">Outro número (digitar manualmente)</option>
                </select>
              </div>

              {useCustomPhone ? (
                <div className="space-y-1">
                  <label
                    htmlFor="sim-custom-phone"
                    className="text-xs font-medium text-slate-700"
                  >
                    Telefone WhatsApp (DDD + número)
                  </label>
                  <input
                    id="sim-custom-phone"
                    type="text"
                    placeholder="11999990000"
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
              ) : (
                <div className="flex items-end">
                  <p className="text-xs text-slate-500">
                    Envie uma imagem sem legenda para testar o fluxo{" "}
                    <strong>Photo-First</strong> ou duas seguidas para testar a{" "}
                    <strong>rajada</strong>.
                  </p>
                </div>
              )}
            </div>

            {/* Chat viewport */}
            <div className="min-h-[340px] max-h-[440px] overflow-y-auto rounded-xl bg-[#efeae2] p-4 space-y-3 border border-slate-200">
              {chatHistory.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-600 space-y-1">
                  <p className="font-medium text-slate-700">
                    Conversa pronta para simular
                  </p>
                  <p>
                    Anexe um comprovante abaixo (com ou sem legenda) ou use os
                    atalhos rápidos.
                  </p>
                </div>
              ) : (
                chatHistory.map((bubble) => (
                  <div
                    key={bubble.id}
                    className={`flex ${
                      bubble.sender === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                        bubble.sender === "user"
                          ? "bg-[#d9fdd3] text-slate-900 rounded-br-none"
                          : "bg-white text-slate-900 rounded-bl-none border border-slate-200"
                      }`}
                    >
                      {bubble.attachmentName && (
                        <div className="mb-1 inline-flex items-center gap-1 rounded bg-black/5 px-2 py-0.5 text-xs font-medium">
                          <Paperclip className="h-3 w-3" />
                          {bubble.attachmentName}
                        </div>
                      )}
                      {bubble.isAudio && (
                        <div className="mb-1 inline-flex items-center gap-1 rounded bg-emerald-700/10 px-2 py-0.5 text-xs font-medium text-emerald-900">
                          <Mic className="h-3 w-3" />
                          Áudio transcrito
                        </div>
                      )}
                      <FormattedWhatsAppText text={bubble.text} />

                      {bubble.reply &&
                        (bubble.reply.buttons.length > 0 ||
                          bubble.reply.list_items.length > 0) && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                            {bubble.reply.buttons.map((btn) => (
                              <button
                                key={btn.id}
                                type="button"
                                disabled={sendMutation.isPending}
                                onClick={() =>
                                  sendMutation.mutate({
                                    actionId: btn.id,
                                    actionLabel: btn.title,
                                  })
                                }
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
                              >
                                {btn.title}
                              </button>
                            ))}
                            {bubble.reply.list_items
                              .filter(
                                (item) =>
                                  !bubble.reply?.buttons.some(
                                    (btn) => btn.id === item.id
                                  )
                              )
                              .map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  disabled={sendMutation.isPending}
                                  onClick={() =>
                                    sendMutation.mutate({
                                      actionId: item.id,
                                      actionLabel: item.title,
                                    })
                                  }
                                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                                >
                                  {item.title}
                                </button>
                              ))}
                          </div>
                        )}
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {simError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {simError}
              </div>
            )}

            {/* Quick command chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 mr-1">
                Atalhos:
              </span>
              {[
                "oi",
                "250 dizimo",
                "extrato",
                "resumo",
                "saida energia 420",
                "trocar igreja",
              ].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => setMessageText(cmd)}
                  className="rounded-full bg-slate-100 hover:bg-slate-200 px-2.5 py-0.5 text-xs text-slate-700 transition cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Composer */}
            <form onSubmit={handleSend} className="space-y-2">
              {selectedFile && (
                <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-900">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Paperclip className="h-3.5 w-3.5" />
                    {selectedFile.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-emerald-700 hover:text-emerald-950"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Paperclip className="h-4 w-4" />
                  Anexar Foto/PDF
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setIsAudioMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    isAudioMode
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : "border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  <Mic className="h-4 w-4" />
                  Simular Áudio
                </button>

                <input
                  type="text"
                  aria-label="Mensagem WhatsApp"
                  placeholder={
                    isAudioMode
                      ? "Digite o texto transcrito do áudio..."
                      : "Mensagem ou legenda opcional (ex.: 250 dizimo)..."
                  }
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="flex-1 min-w-[180px] h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                />

                <Button
                  type="submit"
                  disabled={
                    sendMutation.isPending ||
                    !activePhone ||
                    (!messageText.trim() && !selectedFile)
                  }
                >
                  <Send className="h-4 w-4" />
                  {sendMutation.isPending ? "Enviando..." : "Enviar"}
                </Button>
              </div>
            </form>
          </Card>

          {/* Tenant Activity Logs */}
          <Card className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-semibold text-slate-900 text-sm">
                  Log de Atividades do Bot
                </h2>
                <p className="text-xs text-slate-500">
                  Últimas interações registradas em {config.name}
                </p>
              </div>
              <Button variant="outline" onClick={() => refetchLogs()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Atualizar
              </Button>
            </div>

            <div className="max-h-[520px] overflow-y-auto space-y-2.5 pr-1">
              {!logs || logs.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Nenhuma interação registrada para esta igreja ainda.
                </p>
              ) : (
                logs.map((item) => (
                  <div
                    key={item.log_id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {item.phone_e164}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            item.direction === "INBOUND" ? "default" : "success"
                          }
                        >
                          {item.direction === "INBOUND" ? "Recebida" : "Enviada"}
                        </Badge>
                        <span className="text-[10px] uppercase text-slate-400">
                          {item.message_type}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-3 whitespace-pre-line">
                      {item.content_text || "—"}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}
