# API Endpoints

**Base URL:** `/api/v1`  
**Authentication:** HTTP-only signed session cookie (`session_id`) managed by FastAPI + `itsdangerous`.

All endpoints return JSON responses. Errors follow the standard `CustomAppException` format.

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
  - **Existing & Approved (`is_active = TRUE`):** Sets signed session cookie and redirects to `/dashboard` (frontend routes to `/admin`, `/support`, or `/employee`).
  - **Existing & Pending (`approval_status = 'PENDING'`):** Redirects to `/pending-approval`.
  - **Existing & Rejected/Inactive:** Redirects to `/access-denied`.
  - **New User (Email not in DB):** Sets a short-lived signed `pending_registration` cookie (holding verified Google `name` and `email`) and redirects to `/register` (triggers the registration popup).

---

### `POST /api/v1/auth/register`
Completes registration for a first-time Google SSO user by saving their `employee_id` and selected `role_id` with `approval_status = 'PENDING'` and `is_active = FALSE`.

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
      "role_name": "Employee",
      "approval_status": "PENDING",
      "is_active": false
    }
  }
  ```
- **Error Responses:**
  - `401 Unauthorized` (`INVALID_REGISTRATION_SESSION`): Missing or expired Google SSO registration cookie.
  - `403 Forbidden` (`INVALID_ROLE_SELECTION`): User attempted to register with the `Admin` role or an inactive role.
  - `409 Conflict` (`DUPLICATE_EMPLOYEE_ID`): `employee_id` already exists in the database.
  - `409 Conflict` (`DUPLICATE_EMAIL`): `email` already exists in the database.

---

### `GET /api/v1/auth/me`
Returns the currently authenticated user's profile and role so the frontend can route them to the proper dashboard.

- **Auth required:** Yes (Valid session cookie, `is_active = TRUE`)
- **Success Response (`200 OK`):**
  ```json
  {
    "user_id": 5,
    "name": "Jane Doe",
    "email": "jane.doe@company.com",
    "employee_id": "EMP1042",
    "role_id": 2,
    "role_name": "Employee",
    "approval_status": "APPROVED",
    "is_active": true
  }
  ```
- **Error Responses:**
  - `401 Unauthorized` (`NOT_AUTHENTICATED`): No active session cookie.
  - `403 Forbidden` (`ACCOUNT_INACTIVE`): User was deactivated after logging in.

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

- **Auth required:** Temporary `pending_registration` cookie (or Public)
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

---

## 3. Admin User Management (`/admin`)

All `/admin/*` endpoints require an active session belonging to a user with `role_name == 'Admin'`.

### `GET /api/v1/admin/users`
Lists users in the system, optionally filtered by `approval_status` (`PENDING`, `APPROVED`, `REJECTED`).

- **Auth required:** Yes (`Admin` only)
- **Query Parameters:**
  - `status` (optional): `PENDING` | `APPROVED` | `REJECTED` (defaults to returning all users or `PENDING` when specified)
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
      "approval_status": "PENDING",
      "is_active": false,
      "created_at": "2026-12-24T09:15:00Z",
      "modified_at": "2026-12-24T09:15:00Z",
      "modified_by": "jane.doe@company.com",
      "rejection_reason": null
    }
  ]
  ```
- `rejection_reason` is the user's latest `REJECTION` feedback. It is `null` unless the user's current status is `REJECTED`.

---

### `PATCH /api/v1/admin/users/{user_id}/approve`
Approves a pending user (`approval_status = 'APPROVED'`, `is_active = TRUE`), updates `modified_by` with the Admin's email, and sends an approval confirmation email via Google SMTP.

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
      "role_name": "Employee",
      "approval_status": "APPROVED",
      "is_active": true
    }
  }
  ```
- **Error Responses:**
  - `404 Not Found` (`USER_NOT_FOUND`): No user exists with the given `user_id`.
  - `400 Bad Request` (`USER_ALREADY_APPROVED`): User is already approved and active.

---

### `PATCH /api/v1/admin/users/{user_id}/reject`
Rejects a registration (`approval_status = 'REJECTED'`, `is_active = FALSE`), updates `modified_by`, saves the reason in `feedbacks`, and emails it to the user via Google SMTP. The rejection remains saved if the email fails (`email_sent: false`).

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
    "approval_status": "REJECTED",
    "rejection_reason": "Employee ID does not match our records."
  }
  ```
- **Error Responses:**
  - `404 Not Found` (`USER_NOT_FOUND`): No user exists with the given `user_id`.
  - `400 Bad Request` (`USER_ALREADY_REJECTED`): User is already rejected.
  - `422 Unprocessable Entity` (`VALIDATION_ERROR`): `reason` is missing, blank, or longer than 1000 characters.

---

## 4. Standard Error Format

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
