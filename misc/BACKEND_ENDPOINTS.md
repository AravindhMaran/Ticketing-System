# API Endpoints

**Base URL:** `/api/v1`  
**Authentication:** HTTP-only signed session cookie (`session_id`) managed by FastAPI + `itsdangerous`.

The two Google sign-in endpoints redirect the browser. Ticket images are returned as files. All other endpoints return JSON. Errors follow the standard format in section 7.

**Who can sign in:** only users with `account_status = 'APPROVED'`. `is_active` is the soft-delete flag and is `false` only for `DELETED` users.

**Common errors on endpoints that need a session:**

| HTTP Code | `error_code` | When |
|---|---|---|
| `401` | `NOT_AUTHENTICATED` | No session cookie |
| `401` | `INVALID_SESSION` | Session cookie is expired or invalid |
| `401` | `USER_NOT_FOUND` | The session's user no longer exists |
| `403` | `ACCOUNT_INACTIVE` | User is pending, rejected, or deleted |
| `403` | `ADMIN_REQUIRED` | Endpoint is for Admins only |
| `403` | `EMPLOYEE_REQUIRED` | Endpoint is for Employees only |
| `403` | `SUPPORT_REQUIRED` | Endpoint is for Support only |

---

## 1. Authentication & Onboarding (`/auth`)

### `GET /api/v1/auth/google/login`
Redirects the user's browser to Google's OAuth consent screen to begin SSO sign-in.

- **Auth required:** No
- **Response:** `302 Found` (Redirects to Google OAuth URL)

---

### `GET /api/v1/auth/google/callback`
Handles the OAuth callback from Google, verifies the user's identity (`name` and `email`), checks the SQLite database, and routes the user accordingly.

- **Auth required:** No (Receives `code` and `state` query params from Google)
- **Behavior & Redirects:**
  - **Existing & Approved (`account_status = 'APPROVED'`):** Sets signed session cookie and redirects to `/dashboard` (frontend routes to `/admin`, `/support`, or `/employee`).
  - **Existing & Pending (`account_status = 'PENDING'`):** Redirects to `/pending-approval`.
  - **Existing & Rejected (`account_status = 'REJECTED'`):** Sets a signed `access_denied_info` cookie (5 minutes) so the page can show the reason, and redirects to `/access-denied`.
  - **Existing & Deleted (`account_status = 'DELETED'`):** Clears any `access_denied_info` cookie and redirects to `/access-denied`.
  - **New User (Email not in DB):** Sets a short-lived signed `pending_registration` cookie (holding verified Google `name` and `email`) and redirects to `/register` (triggers the registration popup).
  - **Google sign-in failed:** Redirects to `/login?error=oauth_failed`, or `/login?error=missing_email` if Google returned no email.

---

### `POST /api/v1/auth/register`
Completes registration for a first-time Google SSO user by saving their `employee_id` and selected `role_id` with `account_status = 'PENDING'`. In the same save, every approved Admin gets a "New registration" notification.

- **Auth required:** Temporary `pending_registration` cookie (from Google callback)
- **Request Body:**
  ```json
  {
    "employee_id": "EMP1042",
    "role_id": 2
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "message": "Registration submitted. Waiting for admin approval.",
    "user": {
      "user_id": 5,
      "name": "Jane Doe",
      "email": "jane.doe@company.com",
      "employee_id": "EMP1042",
      "role_id": 2,
      "role_name": "Employee",
      "account_status": "PENDING",
      "is_active": true
    }
  }
  ```
- **Error Responses:**
  - `401 Unauthorized` (`INVALID_REGISTRATION_SESSION`): Missing or expired Google SSO registration cookie.
  - `403 Forbidden` (`INVALID_ROLE_SELECTION`): User attempted to register with the `Admin` role or an inactive role.
  - `409 Conflict` (`DUPLICATE_EMPLOYEE_ID`): `employee_id` already exists in the database.
  - `409 Conflict` (`DUPLICATE_EMAIL`): `email` already exists in the database. This includes deleted users, who cannot register again.
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`): `employee_id` or `role_id` is missing or invalid.

---

### `GET /api/v1/auth/me`
Returns the currently authenticated user's profile and role so the frontend can route them to the proper dashboard.

- **Auth required:** Yes (`account_status = 'APPROVED'`)
- **Success Response (`200 OK`):**
  ```json
  {
    "user_id": 5,
    "name": "Jane Doe",
    "email": "jane.doe@company.com",
    "employee_id": "EMP1042",
    "role_id": 2,
    "role_name": "Employee",
    "account_status": "APPROVED",
    "is_active": true
  }
  ```
- **Error Responses:**
  - `401 Unauthorized` (`NOT_AUTHENTICATED` or `INVALID_SESSION`): Session cookie is missing, expired, or invalid.
  - `403 Forbidden` (`ACCOUNT_INACTIVE`): User is not approved, for example deleted after logging in.

---

### `GET /api/v1/auth/access-denied-reason`
Returns the rejection reason for the Access Denied page.

- **Auth required:** No (Uses the `access_denied_info` cookie set by the Google callback)
- **Success Response (`200 OK`):**
  ```json
  {
    "status": "REJECTED",
    "rejection_reason": "Employee ID does not match our records."
  }
  ```
- If the cookie is missing, expired, or invalid, or the user is no longer `REJECTED`, it returns `"status": "OTHER"` with `"rejection_reason": null`.

---

### `POST /api/v1/auth/logout`
Clears the session cookie and logs the user out.

- **Auth required:** No (works even if the session has expired)
- **Success Response (`200 OK`):**
  ```json
  {
    "message": "Logged out successfully."
  }
  ```

---

## 2. Roles (`/roles`)

### `GET /api/v1/roles/registrable`
Fetches all active roles excluding `'Admin'` to populate the department/role dropdown in the registration popup.

- **Auth required:** Temporary `pending_registration` cookie
- **Success Response (`200 OK`):**
  ```json
  [
    {
      "role_id": 2,
      "role_name": "Employee"
    },
    {
      "role_id": 3,
      "role_name": "Support"
    }
  ]
  ```
- **Error Responses:**
  - `401 Unauthorized` (`INVALID_REGISTRATION_SESSION`): Missing or expired Google SSO registration cookie.

---

## 3. Admin User Management (`/admin`)

All `/admin/*` endpoints require a session belonging to an approved user with `role_name == 'Admin'`.

### `GET /api/v1/admin/users`
Lists non-Admin users, newest first, optionally filtered by `account_status` (`PENDING`, `APPROVED`, `REJECTED`).

- **Auth required:** Yes (`Admin` only)
- **Query Parameters:**
  - `status` (optional): `PENDING` | `APPROVED` | `REJECTED` (returns all of them when omitted)
- Deleted users are never listed.
- **Success Response (`200 OK`):**
  ```json
  [
    {
      "user_id": 5,
      "name": "Jane Doe",
      "email": "jane.doe@company.com",
      "employee_id": "EMP1042",
      "role_id": 2,
      "role_name": "Employee",
      "account_status": "PENDING",
      "is_active": true,
      "created_at": "2026-12-24T09:15:00Z",
      "modified_at": "2026-12-24T09:15:00Z",
      "modified_by": "jane.doe@company.com",
      "rejection_reason": null,
      "has_active_ticket": false
    }
  ]
  ```
- `rejection_reason` is the user's latest `REJECTION` feedback. It is `null` unless the user's current status is `REJECTED`.
- `has_active_ticket` is `true` for a Support user who has an `ASSIGNED` ticket. The delete popup uses it to warn the Admin.

---

### `PATCH /api/v1/admin/users/{user_id}/approve`
Approves a pending or rejected user (`account_status = 'APPROVED'`), updates `modified_by` with the Admin's email, and sends an approval confirmation email via Google SMTP. The approval remains saved if the email fails (`email_sent: false`).

A newly approved Support user is immediately assigned the oldest waiting ticket, if there is one.

- **Auth required:** Yes (`Admin` only)
- **Path Parameters:** `user_id` (integer)
- **Success Response (`200 OK`):**
  ```json
  {
    "message": "User approved and notification email sent.",
    "email_sent": true,
    "user": {
      "user_id": 5,
      "name": "Jane Doe",
      "email": "jane.doe@company.com",
      "employee_id": "EMP1042",
      "role_id": 2,
      "role_name": "Employee",
      "account_status": "APPROVED",
      "is_active": true
    }
  }
  ```
- **Error Responses:**
  - `404 Not Found` (`USER_NOT_FOUND`): User does not exist, is deleted, or is an Admin.
  - `400 Bad Request` (`USER_ALREADY_APPROVED`): User is already approved.

---

### `PATCH /api/v1/admin/users/{user_id}/reject`
Rejects a pending registration (`account_status = 'REJECTED'`), updates `modified_by`, saves the reason in `feedbacks`, and emails it to the user via Google SMTP. The rejection remains saved if the email fails (`email_sent: false`).

- **Auth required:** Yes (`Admin` only)
- **Path Parameters:** `user_id` (integer)
- **Request Body:** `reason` is required (1 to 1000 characters after trimming).
  ```json
  {
    "reason": "Employee ID does not match our records."
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "message": "User rejected and notification email sent.",
    "email_sent": true,
    "user_id": 5,
    "account_status": "REJECTED",
    "rejection_reason": "Employee ID does not match our records."
  }
  ```
- **Error Responses:**
  - `404 Not Found` (`USER_NOT_FOUND`): User does not exist, is deleted, or is an Admin.
  - `400 Bad Request` (`USER_ALREADY_APPROVED`): Approved users cannot be rejected. Delete them instead.
  - `400 Bad Request` (`USER_ALREADY_REJECTED`): User is already rejected.
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`): `reason` is missing, blank, or longer than 1000 characters.

---

### `DELETE /api/v1/admin/users/{user_id}`
Soft-deletes a user (`account_status = 'DELETED'`, `is_active = FALSE`) and updates `modified_by`. The record stays in the database, but the user loses access immediately, disappears from the user list, and cannot register again.

Their tickets are handled in the same save:
- **Support user:** their `ASSIGNED` ticket moves to the longest-idle free Support user, or returns to the queue as `PENDING` if everyone is busy. The timer restarts and any overdue reason is cleared.
- **Employee:** their `PENDING` tickets are cancelled (`is_active = FALSE`). `ASSIGNED` tickets stay with Support.

- **Auth required:** Yes (`Admin` only)
- **Path Parameters:** `user_id` (integer)
- **Success Response (`200 OK`):**
  ```json
  {
    "message": "User deleted successfully",
    "user_id": 5
  }
  ```
- **Error Responses:**
  - `404 Not Found` (`USER_NOT_FOUND`): User does not exist, is already deleted, or is an Admin.

---

## 4. Notifications (`/notifications`)

All `/notifications` endpoints are for any approved user. Each user sees and updates only their own notifications.

### `GET /api/v1/notifications`
Returns the user's latest 50 notifications, newest first, and their total unread count. The frontend calls this every 30 seconds.

- **Auth required:** Yes (any approved user)
- **Success Response (`200 OK`):**
  ```json
  {
    "unread_count": 1,
    "notifications": [
      {
        "notification_id": 12,
        "title": "New registration",
        "message": "Jane Doe (jane.doe@company.com) is waiting for approval as Employee.",
        "is_read": false,
        "created_at": "2026-12-28T09:15:00Z"
      }
    ]
  }
  ```

---

### `PATCH /api/v1/notifications/{notification_id}/read`
Marks one notification as read and returns it. Calling it again has no further effect.

- **Auth required:** Yes (any approved user)
- **Path Parameters:** `notification_id` (integer)
- **Success Response (`200 OK`):** The updated notification, in the same shape as above.
- **Error Responses:**
  - `404 Not Found` (`NOTIFICATION_NOT_FOUND`): Notification does not exist or belongs to another user.

---

### `PATCH /api/v1/notifications/read-all`
Marks all of the user's unread notifications as read.

- **Auth required:** Yes (any approved user)
- **Success Response (`200 OK`):**
  ```json
  {
    "message": "All notifications marked as read.",
    "updated_count": 3
  }
  ```

---

## 5. Categories (`/categories`)

### `GET /api/v1/categories`
Lists active ticket categories for the Raise a Ticket form.

- **Auth required:** Yes (any approved user)
- **Success Response (`200 OK`):**
  ```json
  [
    {
      "category_id": 1,
      "name": "Access & Accounts"
    }
  ]
  ```
- The time limit of each category (`sla_minutes`) is not returned.

---

## 6. Tickets (`/tickets`)

Ticket times are in UTC and are returned without a timezone suffix.

### `POST /api/v1/tickets`
Raises a ticket. It is assigned immediately to the free Support user who has been idle the longest. If everyone is busy, it waits as `PENDING`.

- **Auth required:** Yes (`Employee` only)
- **Request Body (`multipart/form-data`):**

  | Field | Required | Rules |
  |---|---|---|
  | `subject` | Yes | 1 to 100 characters after trimming |
  | `description` | Yes | 1 to 1000 characters after trimming |
  | `category_id` | Yes | An active category |
  | `image` | No | JPEG, PNG, or WebP, up to 5 MB |

- **Success Response (`201 Created`):**
  ```json
  {
    "ticket_id": 12,
    "subject": "Laptop won't start",
    "description": "The screen stays black after I press the power button.",
    "category_id": 4,
    "category_name": "Hardware",
    "status": "ASSIGNED",
    "has_image": true,
    "created_at": "2026-12-29T09:15:00",
    "assigned_at": "2026-12-29T09:15:00",
    "assignee_name": "Ravi Kumar",
    "assignee_email": "ravi.kumar@company.com",
    "resolved_at": null,
    "resolution_comment": null
  }
  ```
- If assigned, the employee and the Support user are both notified.
- **Error Responses:**
  - `400 Bad Request` (`INVALID_TICKET_SUBJECT` or `INVALID_TICKET_DESCRIPTION`): Text is blank or too long.
  - `400 Bad Request` (`INVALID_IMAGE_TYPE`, `EMPTY_IMAGE_FILE`, or `IMAGE_TOO_LARGE`): Image is not accepted.
  - `404 Not Found` (`CATEGORY_NOT_FOUND`): Category does not exist or is inactive.
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`): A required field is missing or invalid.

---

### `GET /api/v1/tickets/my`
Lists the employee's own tickets, newest first, in the same shape as above. SLA and overdue details are never included.

- **Auth required:** Yes (`Employee` only)

---

### `GET /api/v1/tickets/assigned`
Returns the Support user's active ticket and their resolved tickets, latest first. The frontend calls this every 30 seconds.

- **Auth required:** Yes (`Support` only)
- **Success Response (`200 OK`):**
  ```json
  {
    "active_ticket": {
      "ticket_id": 12,
      "subject": "Laptop won't start",
      "description": "The screen stays black after I press the power button.",
      "category_id": 4,
      "category_name": "Hardware",
      "employee_name": "Jane Doe",
      "employee_email": "jane.doe@company.com",
      "status": "ASSIGNED",
      "sla_status": "OVERDUE",
      "has_image": true,
      "created_at": "2026-12-29T09:15:00",
      "assigned_at": "2026-12-29T09:15:00",
      "due_at": "2026-12-29T17:15:00",
      "resolved_at": null,
      "resolution_comment": null,
      "overdue_reason": null,
      "needs_overdue_reason": true
    },
    "resolved_tickets": []
  }
  ```
- `active_ticket` is `null` when the Support user is free. `resolved_tickets` contains tickets in the same shape.
- While `needs_overdue_reason` is `true`, the frontend shows a popup that stays open until the reason is submitted.

---

### `PATCH /api/v1/tickets/{ticket_id}/resolve`
Resolves the ticket, notifies the employee, and assigns the oldest waiting ticket to the same Support user.

- **Auth required:** Yes (`Support` only)
- **Path Parameters:** `ticket_id` (integer)
- **Request Body:** `resolution_comment` is required (1 to 2000 characters after trimming).
  ```json
  {
    "resolution_comment": "Replaced the battery and tested it."
  }
  ```
- **Success Response (`200 OK`):** `resolved_ticket` and `next_assigned_ticket`, each in the shape of `active_ticket` above. `next_assigned_ticket` is `null` when no ticket is waiting.
- **Error Responses:**
  - `404 Not Found` (`TICKET_NOT_FOUND`): Ticket does not exist or was cancelled.
  - `403 Forbidden` (`TICKET_NOT_ASSIGNED_TO_USER`): Ticket belongs to someone else.
  - `400 Bad Request` (`TICKET_NOT_ASSIGNED`): Ticket is already resolved.
  - `409 Conflict` (`OVERDUE_REASON_REQUIRED`): Ticket is past its deadline and the overdue reason has not been submitted.
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`): Comment is missing, blank, or too long.

---

### `PATCH /api/v1/tickets/{ticket_id}/overdue-reason`
Saves why an active ticket went overdue and notifies every approved Admin. It can be submitted once.

- **Auth required:** Yes (`Support` only)
- **Path Parameters:** `ticket_id` (integer)
- **Request Body:** `overdue_reason` is required (1 to 2000 characters after trimming).
  ```json
  {
    "overdue_reason": "The replacement part arrived late."
  }
  ```
- **Success Response (`200 OK`):** The updated ticket, in the shape of `active_ticket` above.
- **Error Responses:**
  - `404 Not Found` (`TICKET_NOT_FOUND`): Ticket does not exist or was cancelled.
  - `403 Forbidden` (`TICKET_NOT_ASSIGNED_TO_USER`): Ticket belongs to someone else.
  - `400 Bad Request` (`OVERDUE_REASON_NOT_NEEDED`): Ticket is not overdue, is already resolved, or already has a reason.
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`): Reason is missing, blank, or too long.

---

### `GET /api/v1/tickets/overdue`
Lists active and resolved tickets that went overdue, latest due time first. The frontend calls this every 30 seconds.

- **Auth required:** Yes (`Admin` only)
- **Success Response (`200 OK`):**
  ```json
  [
    {
      "ticket_id": 12,
      "subject": "Laptop won't start",
      "category_name": "Hardware",
      "employee_name": "Jane Doe",
      "employee_email": "jane.doe@company.com",
      "support_name": "Ravi Kumar",
      "support_email": "ravi.kumar@company.com",
      "status": "ASSIGNED",
      "due_at": "2026-12-29T17:15:00",
      "overdue_reason": "The replacement part arrived late.",
      "needs_overdue_reason": false
    }
  ]
  ```

---

### `GET /api/v1/tickets/{ticket_id}/image`
Returns the ticket's image file.

- **Auth required:** Yes (the employee who raised the ticket, its assigned Support user, or an Admin)
- **Path Parameters:** `ticket_id` (integer)
- **Error Responses:**
  - `404 Not Found` (`TICKET_NOT_FOUND`): Ticket does not exist or was cancelled.
  - `403 Forbidden` (`TICKET_IMAGE_FORBIDDEN`): User is not involved in the ticket.
  - `404 Not Found` (`TICKET_IMAGE_NOT_FOUND`): Ticket has no image, or the file is missing.

---

## 7. Standard Error Format

Every error response across all endpoints follows this structure:

```json
{
  "request_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "timestamp": "2026-12-24T10:30:45Z",
  "code": 409,
  "error_code": "DUPLICATE_EMPLOYEE_ID",
  "message": "This Employee ID is already registered in the system.",
  "data": null
}
```
