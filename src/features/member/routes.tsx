import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const MemberDashboardPage = lazy(() =>
  import("./pages/MemberDashboardPage").then((m) => ({
    default: m.MemberDashboardPage,
  }))
);
const NewContributionPage = lazy(() =>
  import("./pages/NewContributionPage").then((m) => ({
    default: m.NewContributionPage,
  }))
);
const MemberAnnualReceiptPage = lazy(() =>
  import("./pages/MemberAnnualReceiptPage").then((m) => ({
    default: m.MemberAnnualReceiptPage,
  }))
);

export const memberRoutes: RouteObject[] = [
  { path: "/membro", element: <MemberDashboardPage /> },
  { path: "/membro/novo-lancamento", element: <NewContributionPage /> },
  { path: "/membro/recibo-anual", element: <MemberAnnualReceiptPage /> },
];
