import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Isolates runtime render errors inside a single feature so other modules keep working.
 */
export class FeatureErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Feature render error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
          <Card className="max-w-md w-full text-center space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Algo deu errado nesta tela
            </h2>
            <p className="text-sm text-slate-600">
              O erro foi isolado neste módulo. Você pode tentar novamente ou voltar ao início.
            </p>
            <div className="flex justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => this.setState({ hasError: false })}
              >
                Tentar novamente
              </Button>
              <Button onClick={() => (window.location.href = "/")}>
                Ir para o início
              </Button>
            </div>
          </Card>
        </main>
      );
    }

    return this.props.children;
  }
}
