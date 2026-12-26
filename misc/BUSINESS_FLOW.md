# Ticketing System: Business and Technical Flow (Auth & Onboarding Module)

**Status:** design for review. Scope covers SSO Login, User Registration, Role Assignment, and Admin Approval.

Users authenticate exclusively via Google SSO. New users submit their Employee ID and Department/Role via a popup and wait for Admin approval. Approved users are routed directly to their role-specific dashboard (`Admin`, `Employee`, or `Support`).

## 1. Business Flow

```mermaid
flowchart TD
    subgraph USER["1. User SSO & Registration"]
        U1["Click Sign in with Google"] --> U2["Google verifies identity<br/>(Name & Email)"]
        U2 --> U3{"User email exists<br/>in database?"}
        U3 -- "No" --> U4["Show Registration Popup<br/>(Enter Employee ID & Select Role)"]
        U4 --> U5["Validate unique Employee ID<br/>& non-Admin Role"]
        U5 --> U6["Save User as PENDING<br/>(is_active = FALSE)"]
        U6 --> U7["Show 'Waiting for admin approval'"]
        U3 -- "Yes" --> U8{"Check approval_status<br/>& is_active"}
        U8 -- "PENDING" --> U7
        U8 -- "REJECTED / Inactive" --> U9["Access Denied Screen"]
        U8 -- "APPROVED & Active" --> U10["Redirect to Role Dashboard<br/>(Admin / Employee / Support)"]
    end

    subgraph ADMIN["2. Admin Approval Flow"]
        A1["Admin logs into Admin Dashboard"] --> A2["View list of PENDING users"]
        A2 --> A3{"Approve or Reject?"}
        A3 -- "Approve" --> A4["Update status = APPROVED<br/>& is_active = TRUE"]
        A4 --> A5["Send approval confirmation<br/>email to User"]
        A3 -- "Reject" --> A7["Enter rejection reason"]
        A7 --> A6["Update status = REJECTED<br/>& is_active = FALSE<br/>Save reason in feedbacks"]
        A6 --> A8["Send rejection feedback<br/>email to User"]
    end

    A5 -. "User retries SSO login" .-> U1
```

- **SSO Only:** Passwords are never collected or stored.
- **Strict Role Filtering:** During registration, the role dropdown dynamically loads active roles from the `Roles` table excluding `'Admin'`.
- **Single Source of Truth:** The initial Admin is seeded directly into the database. All other roles (`Employee`, `Support`, or future roles) are managed via rows in the `Roles` table.

## 2. How the System is Put Together

```mermaid
flowchart LR
    B["Browser<br/>React"] --> R["Router<br/>/api/v1/..."]
    R --> D["Dependencies<br/>Session valid? Active? Admin?"]
    D --> S["Service<br/>Registration & Approval logic"]
    S --> P["Repository<br/>SQLAlchemy queries"]
    P --> DB[("Database<br/>Users, Roles & Feedbacks")]
    S --> M["Email Service<br/>Approval & Rejection Notifications"]
    S -. "any error" .-> E["Global Error Handler<br/>Standard JSON error"]
    E -.-> B
```

Every API request follows the `/api/v1` prefix. On every authenticated request, the backend re-verifies the user's `is_active` status from the database so deactivated users are blocked immediately.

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

    alt User exists & APPROVED (is_active = TRUE)
        B-->>F: Set signed session cookie + Redirect to Dashboard
    else User exists & PENDING (is_active = FALSE)
        B-->>F: Redirect to "Waiting for admin approval" screen
    else User does NOT exist
        B-->>F: Temporary registration token + Open Registration Popup
        F->>B: GET /api/v1/roles/registrable (excludes Admin)
        B-->>F: Return [Employee, Support, ...]
        U->>F: Submit Employee ID + Selected Role
        F->>B: POST /api/v1/auth/register
        B->>D: Check duplicate email / employee_id & validate role != Admin
        B->>D: Insert User (approval_status='PENDING', is_active=FALSE)
        B-->>F: Show "Waiting for admin approval" screen
    end
```

### Registration Validation Rules
1. **Unique Email:** Enforced at both the application layer and database `UNIQUE` constraint.
2. **Unique Employee ID:** Trimmed and checked for uniqueness before insert; returns a `409 Conflict` error if already claimed.
3. **Allowed Roles Only:** The backend explicitly rejects any registration request attempting to pass the `Admin` `role_id`, ensuring users cannot bypass the frontend dropdown.

## 4. Admin Approval & Email Notification Flow

```mermaid
flowchart TD
    M1["Admin opens Pending Approvals"] --> M2["Clicks Approve on a user"]
    M2 --> M3["Backend verifies Admin session"]
    M3 --> M4["Update Users table:<br/>approval_status = 'APPROVED'<br/>is_active = TRUE<br/>modified_by = Admin's email"]
    M4 --> M5["Trigger approval email via SMTP"]
    M5 --> M6{"Email sent<br/>successfully?"}
    M6 -- "Yes" --> M7["Return 200 OK to Admin UI"]
    M6 -- "No" --> M8["Log email failure & warn Admin<br/>(Approval remains saved in DB)"]
```

- **Audit Tracking:** When an Admin approves or rejects a user, `modified_by` is updated with the Admin's email and `modified_at` updates automatically.
- **Next Login:** Once approved, the user clicks **Sign in with Google** again. Because their email now exists with `is_active = TRUE`, they bypass registration and land directly on their assigned dashboard (`/employee/dashboard` or `/support/dashboard`).

### Rejection Feedback

```mermaid
flowchart TD
    R1["Clicks Reject on a user"] --> R2["Modal asks for the rejection reason"]
    R2 --> R3["Backend verifies Admin session & reason"]
    R3 --> R4["Save together:<br/>Users: approval_status = 'REJECTED', is_active = FALSE<br/>Feedbacks: feedback_type = 'REJECTION', message = reason"]
    R4 --> R5["Send rejection email with the reason via SMTP"]
    R5 --> R6{"Email sent<br/>successfully?"}
    R6 -- "Yes" --> R7["Return 200 OK to Admin UI"]
    R6 -- "No" --> R8["Log email failure & warn Admin<br/>(Rejection remains saved in DB)"]
```

- **Reason Required:** Blank reasons and reasons over 1000 characters are refused.
- **Visibility:** Admins see the latest reason in the `REJECTED` and `ALL` tabs. If the user is later approved, the reason is hidden but stays in `feedbacks`.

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
| Unapproved user tries to access dashboard API | `403` | `ACCOUNT_PENDING_APPROVAL` |
| Rejected or deactivated user tries to log in | `403` | `ACCOUNT_INACTIVE` |
| Admin rejects an already rejected user | `400` | `USER_ALREADY_REJECTED` |
| Rejection reason is missing, blank, or too long | `422` | `VALIDATION_ERROR` |
