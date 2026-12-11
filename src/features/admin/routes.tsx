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
const AdminAnnualBalanceSheetPage = lazy(() =>
  import("./pages/AdminAnnualBalanceSheetPage").then((m) => ({
    default: m.AdminAnnualBalanceSheetPage,
  }))
);
const AdminCategoriesPage = lazy(() =>
  import("./pages/AdminCategoriesPage").then((m) => ({
    default: m.AdminCategoriesPage,
  }))
);
const AdminMembersPage = lazy(() =>
  import("./pages/AdminMembersPage").then((m) => ({
    default: m.AdminMembersPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import("./pages/AdminSettingsPage").then((m) => ({
    default: m.AdminSettingsPage,
  }))
);
const AdminWhatsAppBotPage = lazy(() =>
  import("./pages/AdminWhatsAppBotPage").then((m) => ({
    default: m.AdminWhatsAppBotPage,
  }))
);
const AdminGovernancePage = lazy(() =>
  import("./pages/AdminGovernancePage").then((m) => ({
    default: m.AdminGovernancePage,
  }))
);
const AdminAuditPage = lazy(() =>
  import("./pages/AdminAuditPage").then((m) => ({
    default: m.AdminAuditPage,
  }))
);

export const adminRoutes: RouteObject[] = [
  { path: "/admin", element: <AdminDashboardPage /> },
  { path: "/admin/entradas", element: <AdminInflowsPage /> },
  { path: "/admin/saidas", element: <AdminOutflowsPage /> },
  { path: "/admin/balancete", element: <AdminBalanceSheetPage /> },
  { path: "/admin/balancete-anual", element: <AdminAnnualBalanceSheetPage /> },
  { path: "/admin/categorias", element: <AdminCategoriesPage /> },
  { path: "/admin/membros", element: <AdminMembersPage /> },
  { path: "/admin/configuracoes", element: <AdminSettingsPage /> },
  { path: "/admin/whatsapp-bot", element: <AdminWhatsAppBotPage /> },
  { path: "/admin/governanca", element: <AdminGovernancePage /> },
  { path: "/admin/auditoria", element: <AdminAuditPage /> },
];
