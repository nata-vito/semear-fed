import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera, CheckCircle2, FileText, Sparkles, Upload } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  createContribution,
  extractReceiptWithAI,
  listIncomeCategories,
} from "@/features/member/api";
import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthContext";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Input";

const PAYMENT_METHODS = [
  { value: "PIX", label: "PIX" },
  { value: "TRANSFER", label: "Transferência Bancária" },
  { value: "CASH_ENVELOPE", label: "Dinheiro (Envelope)" },
  { value: "CARD", label: "Cartão" },
  { value: "OTHER", label: "Outro" },
];

const ATTACHMENT_TYPES = [
  { value: "RECEIPT", label: "Comprovante PIX / Transferência" },
  { value: "ENVELOPE_PHOTO", label: "Foto do Envelope" },
];

export function NewContributionPage() {
  const { session, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const todayStr = new Date().toISOString().slice(0, 10);

  const { data: categories, isLoading: catsLoading } = useQuery({
    queryKey: ["income-categories"],
    queryFn: listIncomeCategories,
    enabled: Boolean(session),
  });

  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [competenceDate, setCompetenceDate] = useState(todayStr);
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [attachmentType, setAttachmentType] = useState("RECEIPT");
  const [description, setDescription] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryId && categories && categories.length > 0) {
      setCategoryId(categories[0].category_id);
    }
  }, [categories, categoryId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const mutation = useMutation({
    mutationFn: createContribution,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-contributions"] });
      queryClient.invalidateQueries({ queryKey: ["my-evolution"] });
    },
  });

  const aiMutation = useMutation({
    mutationFn: extractReceiptWithAI,
    onSuccess: (res) => {
      let filledCount = 0;
      if (res.amount) {
        setAmount(String(res.amount));
        filledCount += 1;
      }
      if (res.competence_date) {
        setCompetenceDate(res.competence_date);
        filledCount += 1;
      }
      if (res.payment_method) {
        setPaymentMethod(res.payment_method);
        setAttachmentType(
          res.payment_method === "CASH_ENVELOPE" ? "ENVELOPE_PHOTO" : "RECEIPT"
        );
        filledCount += 1;
      }
      if (res.category_id) {
        setCategoryId(res.category_id);
        filledCount += 1;
      }
      const pct = Math.round(res.confidence * 100);
      setAiMessage(
        filledCount > 0
          ? `IA preencheu ${filledCount} campo(s) automaticamente (confiança ${pct}%). Confira antes de enviar.`
          : res.notes || "Não foi possível extrair os dados automaticamente — preencha manualmente."
      );
    },
    onError: (err) => {
      setAiMessage(
        err instanceof ApiError
          ? err.message
          : "Não foi possível analisar o comprovante agora."
      );
    },
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/" replace />;
  if (session.is_first_access) return <Navigate to="/onboarding" replace />;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setReceiptFile(file);
    setAiMessage(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (file && file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!receiptFile || !categoryId) return;

    const normalizedAmount = amount.replace(",", ".").trim();
    mutation.mutate({
      category_id: categoryId,
      amount: normalizedAmount,
      competence_date: competenceDate,
      payment_method: paymentMethod,
      attachment_type: attachmentType,
      description: description.trim() || undefined,
      receipt: receiptFile,
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-lg space-y-6">
        <Link
          to="/membro"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para o Portal do Membro
        </Link>

        {mutation.isSuccess ? (
          <Card className="space-y-5 text-center py-8">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-slate-900">
                Lançamento enviado para conferência!
              </h1>
              <p className="text-sm text-slate-600">
                Seu lançamento de <strong>{mutation.data.category_name}</strong> já está
                registrado no seu histórico com status <strong>Pendente</strong> até o
                financeiro confirmar o comprovante.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  mutation.reset();
                  setAmount("");
                  setDescription("");
                  setReceiptFile(null);
                  setPreviewUrl(null);
                }}
              >
                Fazer outro lançamento
              </Button>
              <Button className="flex-1" onClick={() => navigate("/membro")}>
                Ver meu extrato
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="space-y-5">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Novo Dízimo ou Oferta
              </h1>
              <p className="text-sm text-slate-600">
                Anexe a foto do envelope ou o comprovante de transferência/PIX para
                validação do financeiro.
              </p>
            </div>

            {mutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                <p className="font-medium">
                  {mutation.error instanceof ApiError
                    ? mutation.error.message
                    : "Não foi possível enviar o lançamento."}
                </p>
                {mutation.error instanceof ApiError && mutation.error.hint && (
                  <p className="mt-1 text-xs">{mutation.error.hint}</p>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Tipo de Lançamento
                </label>
                {catsLoading ? (
                  <p className="text-xs text-slate-500">Carregando categorias...</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {categories?.map((cat) => (
                      <button
                        key={cat.category_id}
                        type="button"
                        onClick={() => setCategoryId(cat.category_id)}
                        className={`h-11 rounded-xl border text-sm font-medium transition cursor-pointer ${
                          categoryId === cat.category_id
                            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-sm"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="contribution-amount"
                  label="Valor (R$)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="150.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                <Input
                  id="contribution-date"
                  label="Data"
                  type="date"
                  value={competenceDate}
                  onChange={(e) => setCompetenceDate(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="payment-method"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Forma de Entrega
                  </label>
                  <select
                    id="payment-method"
                    value={paymentMethod}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPaymentMethod(val);
                      setAttachmentType(
                        val === "CASH_ENVELOPE" ? "ENVELOPE_PHOTO" : "RECEIPT"
                      );
                    }}
                    className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.value} value={pm.value}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="attachment-type"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Tipo de Comprovante
                  </label>
                  <select
                    id="attachment-type"
                    value={attachmentType}
                    onChange={(e) => setAttachmentType(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    {ATTACHMENT_TYPES.map((at) => (
                      <option key={at.value} value={at.value}>
                        {at.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Comprovante / Foto do Envelope (Obrigatório)
                </label>
                <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center cursor-pointer hover:border-[var(--brand-primary)] transition">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                    required
                  />
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Preview do comprovante"
                      className="max-h-48 rounded-xl object-contain border border-slate-200 bg-white"
                    />
                  ) : receiptFile ? (
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                      <FileText className="h-5 w-5 text-[var(--brand-primary)]" />
                      {receiptFile.name}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 text-[var(--brand-primary)]">
                        <Camera className="h-5 w-5" />
                        <Upload className="h-5 w-5" />
                      </div>
                      <span className="text-sm font-medium text-slate-700">
                        Tirar foto ou escolher arquivo
                      </span>
                      <span className="text-xs text-slate-500">
                        JPG, PNG, WEBP ou PDF (máx. 5 MB)
                      </span>
                    </>
                  )}
                </label>

                {receiptFile && (
                  <div className="pt-1 space-y-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => aiMutation.mutate(receiptFile)}
                      disabled={aiMutation.isPending}
                    >
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      {aiMutation.isPending
                        ? "Analisando comprovante..."
                        : "Ler Comprovante com IA"}
                    </Button>
                    {aiMessage && (
                      <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        {aiMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <Input
                id="contribution-desc"
                label="Observação (opcional)"
                placeholder="Ex: Dízimo referente ao mês de março"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={mutation.isPending || !receiptFile || !categoryId}
              >
                {mutation.isPending ? "Enviando comprovante..." : "Registrar Lançamento"}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </main>
  );
}
