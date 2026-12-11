import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { FEATURE_ROUTES } from "@/features/routes";
import { AuthProvider } from "@/shared/auth/AuthContext";
import { TenantThemeProvider } from "@/shared/theme/TenantThemeContext";
import { FeatureErrorBoundary } from "@/shared/ui/FeatureErrorBoundary";

const queryClient = new QueryClient();

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
      Carregando...
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TenantThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {FEATURE_ROUTES.map((route) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={
                    <FeatureErrorBoundary>
                      <Suspense fallback={<PageLoader />}>
                        {route.element}
                      </Suspense>
                    </FeatureErrorBoundary>
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </TenantThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
