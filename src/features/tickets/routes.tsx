import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const TicketsPage = lazy(() =>
  import("./pages/TicketsPage").then((m) => ({ default: m.TicketsPage }))
);

export const ticketsRoutes: RouteObject[] = [
  { path: "/admin/tickets", element: <TicketsPage /> },
];
