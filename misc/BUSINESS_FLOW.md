# Ticketing System: Business and Technical Flow (Auth & Onboarding Module)

**Status:** implemented. Scope covers SSO Login, User Registration, Role Assignment, Admin Approval and Rejection, User Deletion, and Admin Notifications.

Users authenticate exclusively via Google SSO. New users submit their Employee ID and Department/Role via a popup and wait for Admin approval. Approved users are routed directly to their role-specific dashboard (`Admin`, `Employee`, or `Support`).

## 1. Business Flow

```mermaid
flowchart TD
    subgraph USER["1. User SSO & Registration"]
        U1["Click Sign in with Google"] --> U2["Google verifies identity<br/>(Name & Email)"]
        U2 --> U3{"User email exists<br/>in database?"}
        U3 -- "No" --> U4["Show Registration Popup<br/>(Enter Employee ID & Select Role)"]
        U4 --> U5["Validate unique Employee ID<br/>& non-Admin Role"]
        U5 --> U6["Save User as PENDING<br/>& notify Admins"]
        U6 --> U7["Show 'Waiting for admin approval'"]
        U3 -- "Yes" --> U8{"Check account_status"}
        U8 -- "PENDING" --> U7
        U8 -- "REJECTED" --> U9["Access Denied Screen<br/>with rejection reason"]
        U8 -- "DELETED" --> U11["Access Denied Screen"]
        U8 -- "APPROVED" --> U10["Redirect to Role Dashboard<br/>(Admin / Employee / Support)"]
    end

    subgraph ADMIN["2. Admin Approval Flow"]
        A1["Admin logs into Admin Dashboard"] --> A2["View list of PENDING users"]
        A2 --> A3{"Approve or Reject?"}
        A3 -- "Approve" --> A4["Update status = APPROVED"]
        A4 --> A5["Send approval confirmation<br/>email to User"]
        A3 -- "Reject" --> A7["Enter rejection reason"]
        A7 --> A6["Update status = REJECTED<br/>Save reason in feedbacks"]
        A6 --> A8["Send rejection feedback<br/>email to User"]
    end

    U6 -. "Notification bell" .-> A1
    A5 -. "User retries SSO login" .-> U1
```

- **SSO Only:** Passwords are never collected or stored.
- **Strict Role Filtering:** During registration, the role dropdown dynamically loads active roles from the `Roles` table excluding `'Admin'`.
- **Single Source of Truth:** The initial Admin is seeded directly into the database. All other roles (`Employee`, `Support`, or future roles) are managed via rows in the `Roles` table.

### Account Status

| `account_status` | `is_active` | Can sign in? |
|---|---|---|
| `PENDING` | `TRUE` | No |
| `APPROVED` | `TRUE` | Yes |
| `REJECTED` | `TRUE` | No |
| `DELETED` | `FALSE` | No |

`account_status` alone decides who can sign in. `is_active` is only the soft-delete flag, as in every other table.

## 2. How the System is Put Together

```mermaid
flowchart LR
    B["Browser<br/>React"] --> R["Router<br/>/api/v1/..."]
    R --> D["Dependencies<br/>Session valid? Approved? Admin?"]
    D --> S["Service<br/>Registration, Approval<br/>& Notification logic"]
    S --> P["Repository<br/>SQLAlchemy queries"]
    P --> DB[("Database<br/>Users, Roles, Feedbacks<br/>& Notifications")]
    S --> M["Email Service<br/>Approval & Rejection Emails"]
    S -. "any error" .-> E["Global Error Handler<br/>Standard JSON error"]
    E -.-> B
```

Every API request follows the `/api/v1` prefix. On every authenticated request, the backend re-checks the user's `account_status` in the database, so deleted users are blocked immediately.

## 3. SSO Login & Registration Sequence

```mermaid
sequenceDiagram
    actor U as User
    participant F as Frontend
    participant B as Backend
    participant G as Google
    participant D as Database

    U->>F: Click Sign in with Google
    F->>B: GET /api/v1/auth/google/login
    B->>G: Redirect to Google OAuth
    U->>G: Authenticate with Google account
    G->>B: Callback with authorization code
    B->>G: Exchange code for Name & Email
    G-->>B: Verified Name & Email
    B->>D: Query Users by email

    alt User exists & APPROVED
        B-->>F: Set signed session cookie + Redirect to Dashboard
    else User exists & PENDING
        B-->>F: Redirect to "Waiting for admin approval" screen
    else User exists & REJECTED
        B-->>F: Set 5-minute access_denied_info cookie + Redirect to Access Denied
        F->>B: GET /api/v1/auth/access-denied-reason
        B-->>F: Return rejection reason
    else User exists & DELETED
        B-->>F: Redirect to Access Denied (no reason shown)
    else User does NOT exist
        B-->>F: Temporary registration token + Open Registration Popup
        F->>B: GET /api/v1/roles/registrable (excludes Admin)
        B-->>F: Return [Employee, Support, ...]
        U->>F: Submit Employee ID + Selected Role
        F->>B: POST /api/v1/auth/register
        B->>D: Check duplicate email / employee_id & validate role != Admin
        B->>D: Insert User (account_status='PENDING') & a notification per Admin
        B-->>F: Show "Waiting for admin approval" screen
    end
```

### Registration Validation Rules
1. **Unique Email:** Enforced at both the application layer and database `UNIQUE` constraint.
2. **Unique Employee ID:** Trimmed and checked for uniqueness before insert; returns a `409 Conflict` error if already claimed.
3. **Allowed Roles Only:** The backend explicitly rejects any registration request attempting to pass the `Admin` `role_id`, ensuring users cannot bypass the frontend dropdown.

## 4. Admin Actions & Notifications

### Approval

```mermaid
flowchart TD
    M1["Admin opens Pending Approvals"] --> M2["Clicks Approve on a user"]
    M2 --> M3["Backend verifies Admin session"]
    M3 --> M4["Update Users table:<br/>account_status = 'APPROVED'<br/>modified_by = Admin's email"]
    M4 --> M5["Trigger approval email via SMTP"]
    M5 --> M6{"Email sent<br/>successfully?"}
    M6 -- "Yes" --> M7["Return 200 OK to Admin UI"]
    M6 -- "No" --> M8["Log email failure & warn Admin<br/>(Approval remains saved in DB)"]
```

- **Audit Tracking:** When an Admin approves, rejects, or deletes a user, `modified_by` is updated with the Admin's email and `modified_at` updates automatically.
- **Next Login:** Once approved, the user clicks **Sign in with Google** again. Because their account is now `APPROVED`, they bypass registration and land directly on their assigned dashboard (`/employee` or `/support`).

### Rejection Feedback

```mermaid
flowchart TD
    R1["Clicks Reject on a user"] --> R2["Modal asks for the rejection reason"]
    R2 --> R3["Backend verifies Admin session & reason"]
    R3 --> R4["Save together:<br/>Users: account_status = 'REJECTED'<br/>Feedbacks: feedback_type = 'REJECTION', message = reason"]
    R4 --> R5["Send rejection email with the reason via SMTP"]
    R5 --> R6{"Email sent<br/>successfully?"}
    R6 -- "Yes" --> R7["Return 200 OK to Admin UI"]
    R6 -- "No" --> R8["Log email failure & warn Admin<br/>(Rejection remains saved in DB)"]
```

- **Reason Required:** Blank reasons and reasons over 1000 characters are refused.
- **Pending Users Only:** Approved users cannot be rejected. To remove their access, the Admin deletes them.
- **Visibility:** Admins see the latest reason in the `REJECTED` and `ALL` tabs, and the user sees it on the Access Denied screen after signing in. If the user is later approved or deleted, the reason is hidden but stays in `feedbacks`.

### User Deletion

```mermaid
flowchart TD
    X1["Clicks Delete on a user"] --> X2["Confirms in the popup"]
    X2 --> X3["Backend verifies Admin session"]
    X3 --> X4["Update Users table:<br/>account_status = 'DELETED'<br/>is_active = FALSE<br/>modified_by = Admin's email"]
    X4 --> X5["User disappears from the Admin table<br/>& loses access immediately"]
```

- **Soft Delete:** The record is kept for history. No email is sent.
- **Permanent:** A deleted user cannot sign in or register again, and their Employee ID stays taken. Deleted users cannot be approved or rejected.
- **Admins Are Protected:** Admin accounts cannot be deleted.

### Notification Bell

```mermaid
flowchart TD
    N1["New user registers"] --> N2["Save together:<br/>PENDING user<br/>+ one unread notification per approved Admin"]
    N2 --> N3["Admin's bell checks for updates<br/>every 30 seconds"]
    N3 --> N4["Unread badge & Admin table update<br/>without a page refresh"]
    N4 --> N5["Admin marks one or all as read"]
```

- **Admins Only:** The bell appears only for Admins, and each Admin has their own read and unread notifications.
- **Background Tabs:** Checking pauses while the browser tab is hidden and resumes when it is opened again.

## 5. Error Handling

All expected business rule violations raise a `CustomAppException` formatted consistently:

```json
{
  "request_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "timestamp": "2026-12-24T10:30:45Z",
  "code": 409,
  "error_code": "DUPLICATE_EMPLOYEE_ID",
  "message": "This Employee ID is already registered in the system.",
  "data": null
}
```

| Scenario | HTTP Code | `error_code` |
|---|---|---|
| Employee ID already exists | `409` | `DUPLICATE_EMPLOYEE_ID` |
| Email already registered | `409` | `DUPLICATE_EMAIL` |
| Attempt to register with `Admin` role | `403` | `INVALID_ROLE_SELECTION` |
| Google registration session is missing or expired | `401` | `INVALID_REGISTRATION_SESSION` |
| No session cookie | `401` | `NOT_AUTHENTICATED` |
| Session cookie is expired or invalid | `401` | `INVALID_SESSION` |
| Pending, rejected, or deleted user calls a signed-in API | `403` | `ACCOUNT_INACTIVE` |
| Non-Admin calls an Admin API | `403` | `ADMIN_REQUIRED` |
| Admin acts on a missing, deleted, or Admin user | `404` | `USER_NOT_FOUND` |
| Admin approves or rejects an already approved user | `400` | `USER_ALREADY_APPROVED` |
| Admin rejects an already rejected user | `400` | `USER_ALREADY_REJECTED` |
| Request data is invalid (e.g. blank rejection reason) | `422` | `VALIDATION_ERROR` |
| Notification is missing or belongs to another Admin | `404` | `NOTIFICATION_NOT_FOUND` |
| Unexpected server error | `500` | `INTERNAL_SERVER_ERROR` |

During Google sign-in, pending, rejected, and deleted users are redirected to the matching screen instead of receiving a JSON error.
