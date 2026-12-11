import type { RouteObject } from "react-router-dom";
import { adminRoutes } from "@/features/admin/routes";
import { authRoutes } from "@/features/auth/routes";
import { churchesRoutes } from "@/features/churches/routes";
import { memberRoutes } from "@/features/member/routes";
import { ticketsRoutes } from "@/features/tickets/routes";

/**
 * Registro central de features (Plug & Play).
 * Para adicionar uma nova feature sem tocar nas existentes:
 * 1. Crie sua pasta em `src/features/<minha-feature>/` com seu próprio `routes.tsx`
 * 2. Importe e adicione `...minhaFeatureRoutes` neste array.
 */
export const FEATURE_ROUTES: RouteObject[] = [
  ...authRoutes,
  ...churchesRoutes,
  ...memberRoutes,
  ...adminRoutes,
  ...ticketsRoutes,
];
