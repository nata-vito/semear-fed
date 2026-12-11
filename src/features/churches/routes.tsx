import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const RegisterChurchPage = lazy(() =>
  import("./pages/RegisterChurchPage").then((m) => ({
    default: m.RegisterChurchPage,
  }))
);

export const churchesRoutes: RouteObject[] = [
  { path: "/cadastrar-igreja", element: <RegisterChurchPage /> },
];
