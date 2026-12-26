# Database Diagram

**Database:** SQLite (`Backend/data/app.db`) managed through SQLAlchemy.

This document defines the schema for the User Onboarding & Role Management module.

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ FEEDBACKS : "receives"

    ROLES {
        int role_id PK
        string role_name UK
        datetime created_at
        string created_by
        datetime modified_at
        string modified_by
        boolean is_active
    }

    USERS {
        int user_id PK
        string name
        string email UK
        string employee_id UK
        int role_id FK
        string approval_status
        datetime created_at
        string created_by
        datetime modified_at
        string modified_by
        boolean is_active
    }

    FEEDBACKS {
        int feedback_id PK
        int user_id FK
        string feedback_type
        string message
        datetime created_at
        string created_by
        datetime modified_at
        string modified_by
        boolean is_active
    }
```

## 2. Tables

### `roles`
Stores all system user roles. Only `Admin` is restricted from self-registration; any other active role appears in the registration popup dropdown.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `role_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the role |
| `role_name` | `VARCHAR(50)` | `UNIQUE`, `NOT NULL` | — | Role name (e.g., `Admin`, `Employee`, `Support`) |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Record creation timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Creator identifier |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Last modifier identifier |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | Soft-delete flag for roles |

### `users`
Stores authenticated users, their employee details, assigned role, and admin approval state.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `user_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the user |
| `name` | `VARCHAR(100)` | `NOT NULL` | — | Full name retrieved from Google SSO |
| `email` | `VARCHAR(100)` | `UNIQUE`, `NOT NULL` | — | Verified email retrieved from Google SSO |
| `employee_id` | `VARCHAR(50)` | `UNIQUE`, `NOT NULL` | — | Company employee ID entered during registration |
| `role_id` | `INTEGER` | `FOREIGN KEY (roles.role_id)`, `NOT NULL` | — | Links user to their dashboard role |
| `approval_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK IN ('PENDING','APPROVED','REJECTED')` | `'PENDING'` | Tracks onboarding approval state |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Registration timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Creator identifier |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Email of the Admin who approved/rejected |
| `is_active` | `BOOLEAN` | `NOT NULL` | `FALSE` | `FALSE` until Admin approves; `FALSE` if later deactivated |

### `feedbacks`
Stores Admin feedback sent to users. Each rejection adds one row, so earlier feedback is kept.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `feedback_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the feedback |
| `user_id` | `INTEGER` | `FOREIGN KEY (users.user_id)`, `NOT NULL`, indexed | — | User who received the feedback |
| `feedback_type` | `VARCHAR(30)` | `NOT NULL` | `'REJECTION'` | Kind of feedback |
| `message` | `VARCHAR(1000)` | `NOT NULL` | — | Feedback text entered by the Admin |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Record creation timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Email of the Admin who gave the feedback |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Last modifier identifier |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | Soft-delete flag |

## 3. Relationships & Rules

- **One-to-Many (`roles` -> `users`):** One role can be assigned to zero or many users (`||--o{`). Every user must have exactly one `role_id`.
- **One-to-Many (`users` -> `feedbacks`):** One user can have zero or many feedback records. Every feedback record belongs to exactly one user.
- **SQLite Foreign Keys:** `PRAGMA foreign_keys = ON` must be enabled on every SQLite connection in SQLAlchemy so foreign key constraints are strictly enforced.
- **Lifecycle States:**
  - **New Registration:** `approval_status = 'PENDING'`, `is_active = FALSE`
  - **Admin Approved:** `approval_status = 'APPROVED'`, `is_active = TRUE`
  - **Admin Rejected:** `approval_status = 'REJECTED'`, `is_active = FALSE`, plus a `REJECTION` row in `feedbacks`
  - **Deactivated Employee:** `approval_status = 'APPROVED'`, `is_active = FALSE`

## 4. Seed Data (`database/seed.py`)

Run automatically on initial setup if tables are empty:

- **`roles`:** `Admin`, `Employee`, `Support`
- **`users`:** Initial Admin record (`approval_status = 'APPROVED'`, `is_active = TRUE`, `role_id = Admin`)
