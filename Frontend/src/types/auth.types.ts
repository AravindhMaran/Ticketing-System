export type AccountStatus = "PENDING" | "APPROVED" | "REJECTED" | "DELETED";

export interface Role {
  role_id: number;
  role_name: string;
}

export interface User {
  user_id: number;
  name: string;
  email: string;
  employee_id: string;
  role_id: number;
  role_name: string;
  account_status: AccountStatus;
  is_active: boolean;
}

export interface UserAdminListItem extends User {
  created_at: string;
  modified_at: string;
  modified_by: string;
  rejection_reason: string | null;
  has_active_ticket: boolean;
}

export interface UserRegisterPayload {
  employee_id: string;
  role_id: number;
}

export interface UserRegisterResponse {
  message: string;
  user: User;
}

export interface UserApproveResponse {
  message: string;
  email_sent: boolean;
  user: User;
}

export interface UserRejectPayload {
  reason: string;
}

export interface UserRejectResponse {
  message: string;
  email_sent: boolean;
  user_id: number;
  account_status: AccountStatus;
  rejection_reason: string;
}

export interface ApiErrorResponse {
  request_id: string;
  timestamp: string;
  code: number;
  error_code: string;
  message: string;
  data: unknown;
}

export interface UserDeleteResponse{
  message: string;
  user_id: number
}

export interface AccessDeniedReasonResponse {
  status: "REJECTED" | "OTHER";
  rejection_reason: string | null;
}
