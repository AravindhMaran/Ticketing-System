export type TicketStatus = "PENDING" | "ASSIGNED" | "RESOLVED";
export type SlaStatus = "ON_TIME" | "OVERDUE";

export interface Category {
  category_id: number;
  name: string;
}

export interface EmployeeTicket {
  ticket_id: number;
  subject: string;
  description: string;
  category_id: number;
  category_name: string;
  status: TicketStatus;
  has_image: boolean;
  created_at: string;
  assigned_at: string | null;
  assignee_name: string | null;
  assignee_email: string | null;
  resolved_at: string | null;
  resolution_comment: string | null;
}

export interface SupportTicket {
  ticket_id: number;
  subject: string;
  description: string;
  category_id: number;
  category_name: string;
  employee_name: string;
  employee_email: string;
  status: TicketStatus;
  sla_status: SlaStatus;
  has_image: boolean;
  created_at: string;
  assigned_at: string | null;
  due_at: string | null;
  resolved_at: string | null;
  resolution_comment: string | null;
  overdue_reason: string | null;
  needs_overdue_reason: boolean;
}

export interface OverdueTicket {
  ticket_id: number;
  subject: string;
  category_name: string;
  employee_name: string;
  employee_email: string;
  support_name: string | null;
  support_email: string | null;
  status: TicketStatus;
  due_at: string | null;
  overdue_reason: string | null;
  needs_overdue_reason: boolean;
}

export interface SupportAssignedTicketsResponse {
  active_ticket: SupportTicket | null;
  resolved_tickets: SupportTicket[];
}

export interface ResolveTicketResponse {
  resolved_ticket: SupportTicket;
  next_assigned_ticket: SupportTicket | null;
}
