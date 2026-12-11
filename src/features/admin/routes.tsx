import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const AdminDashboardPage = lazy(() =>
  import("./pages/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminInflowsPage = lazy(() =>
  import("./pages/AdminInflowsPage").then((m) => ({
    default: m.AdminInflowsPage,
  }))
);
const AdminOutflowsPage = lazy(() =>
  import("./pages/AdminOutflowsPage").then((m) => ({
    default: m.AdminOutflowsPage,
  }))
);
const AdminBalanceSheetPage = lazy(() =>
  import("./pages/AdminBalanceSheetPage").then((m) => ({
    default: m.AdminBalanceSheetPage,
  }))
);

export const adminRoutes: RouteObject[] = [
  { path: "/admin", element: <AdminDashboardPage /> },
  { path: "/admin/entradas", element: <AdminInflowsPage /> },
  { path: "/admin/saidas", element: <AdminOutflowsPage /> },
  { path: "/admin/balancete", element: <AdminBalanceSheetPage /> },
];
