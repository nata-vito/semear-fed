import { apiFetch } from "@/shared/api/client";

export interface AdminTicketItem {
  ticket_id: string;
  tenant_id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requested_role: string;
  justification: string | null;
  requester_user_id: string;
  requester_name: string;
  requester_email: string;
  requester_phone: string | null;
  requester_congregation: string | null;
  review_notes: string | null;
  reviewed_by_user_id: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export function createAdminTicket(payload: { justification: string }) {
  return apiFetch<AdminTicketItem>("/api/v1/tickets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listAdminTickets(status?: "PENDING" | "APPROVED" | "REJECTED") {
  const qs = status ? `?status=${status}` : "";
  return apiFetch<AdminTicketItem[]>(`/api/v1/tickets${qs}`);
}

export function reviewAdminTicket(
  ticketId: string,
  payload: { decision: "APPROVED" | "REJECTED"; review_notes?: string }
) {
  return apiFetch<AdminTicketItem>(`/api/v1/tickets/${ticketId}/review`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
