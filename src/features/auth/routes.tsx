import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const OnboardingPage = lazy(() =>
  import("./pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage }))
);

export const authRoutes: RouteObject[] = [
  { path: "/", element: <LoginPage /> },
  { path: "/onboarding", element: <OnboardingPage /> },
];
