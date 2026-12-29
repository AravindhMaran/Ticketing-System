# Database Diagram

**Database:** SQLite (`Backend/data/app.db`) managed through SQLAlchemy.

This document defines the schema for the User Onboarding, Role Management, Notifications, and Ticketing modules.

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ FEEDBACKS : "receives"
    USERS ||--o{ NOTIFICATIONS : "is notified by"
    CATEGORIES ||--o{ TICKETS : "groups"
    USERS ||--o{ TICKETS : "raises"
    USERS |o--o{ TICKETS : "is assigned"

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
        string account_status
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

    NOTIFICATIONS {
        int notification_id PK
        int recipient_id FK
        string title
        string message
        boolean is_read
        datetime created_at
        string created_by
        datetime modified_at
        string modified_by
        boolean is_active
    }

    CATEGORIES {
        int category_id PK
        string name UK
        int sla_minutes
        datetime created_at
        string created_by
        datetime modified_at
        string modified_by
        boolean is_active
    }

    TICKETS {
        int ticket_id PK
        string subject
        string description
        string image_path
        int category_id FK
        int employee_id FK
        int assigned_to FK
        string status
        string sla_status
        datetime assigned_at
        datetime due_at
        datetime resolved_at
        string resolution_comment
        string overdue_reason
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
Stores authenticated users, their employee details, assigned role, and account status.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `user_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the user |
| `name` | `VARCHAR(100)` | `NOT NULL` | — | Full name retrieved from Google SSO |
| `email` | `VARCHAR(100)` | `UNIQUE`, `NOT NULL` | — | Verified email retrieved from Google SSO |
| `employee_id` | `VARCHAR(50)` | `UNIQUE`, `NOT NULL` | — | Company employee ID entered during registration |
| `role_id` | `INTEGER` | `FOREIGN KEY (roles.role_id)`, `NOT NULL` | — | Links user to their dashboard role |
| `account_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK IN ('PENDING','APPROVED','REJECTED','DELETED')` | `'PENDING'` | Decides access: only `APPROVED` users can sign in |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Registration timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Creator identifier |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Email of the last person to change the record, such as the Admin who approved, rejected, or deleted the user |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | Soft-delete flag; `FALSE` only when `account_status = 'DELETED'` |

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

### `notifications`
Stores notifications shown in each user's bell. Every recipient gets their own row, so read status is tracked per person.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `notification_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the notification |
| `recipient_id` | `INTEGER` | `FOREIGN KEY (users.user_id)`, `NOT NULL`, indexed | — | User who receives the notification |
| `title` | `VARCHAR(100)` | `NOT NULL` | — | Short heading |
| `message` | `VARCHAR(1000)` | `NOT NULL` | — | Notification text |
| `is_read` | `BOOLEAN` | `NOT NULL` | `FALSE` | `TRUE` once the recipient marks it as read |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Record creation timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Email of the user who caused it, or `SYSTEM` for overdue alerts |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Last modifier identifier |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | Soft-delete flag |

### `categories`
Stores ticket categories and how long Support has to resolve each kind of ticket.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `category_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the category |
| `name` | `VARCHAR(100)` | `UNIQUE`, `NOT NULL` | — | Category name shown in the Raise a Ticket form |
| `sla_minutes` | `INTEGER` | `NOT NULL` | — | Time limit in minutes, used to set `tickets.due_at` |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Record creation timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Creator identifier |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Last modifier identifier |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | Soft-delete flag; inactive categories cannot be chosen |

### `tickets`
Stores tickets raised by employees and the Support work on them. All times are in UTC.

| Column | Type | Constraints | Default | Description |
|---|---|---|---|---|
| `ticket_id` | `INTEGER` | `PRIMARY KEY`, `AUTOINCREMENT` | — | Unique identifier for the ticket |
| `subject` | `VARCHAR(100)` | `NOT NULL` | — | Short summary of the issue |
| `description` | `VARCHAR(1000)` | `NOT NULL` | — | Details of the issue |
| `image_path` | `VARCHAR(255)` | — | `NULL` | Path of the optional image, relative to `Backend/` |
| `category_id` | `INTEGER` | `FOREIGN KEY (categories.category_id)`, `NOT NULL` | — | Ticket's category |
| `employee_id` | `INTEGER` | `FOREIGN KEY (users.user_id)`, `NOT NULL` | — | Employee who raised the ticket (a `user_id`, not the company employee ID) |
| `assigned_to` | `INTEGER` | `FOREIGN KEY (users.user_id)` | `NULL` | Current Support user; `NULL` while waiting |
| `status` | `VARCHAR(20)` | `NOT NULL`, `CHECK IN ('PENDING','ASSIGNED','RESOLVED')` | `'PENDING'` | Progress of the ticket |
| `sla_status` | `VARCHAR(20)` | `NOT NULL`, `CHECK IN ('ON_TIME','OVERDUE')` | `'ON_TIME'` | Whether the current assignment passed its deadline |
| `assigned_at` | `TIMESTAMP` | — | `NULL` | When the current Support user got the ticket |
| `due_at` | `TIMESTAMP` | — | `NULL` | Deadline: `assigned_at` + the category's `sla_minutes` |
| `resolved_at` | `TIMESTAMP` | — | `NULL` | When it was resolved |
| `resolution_comment` | `VARCHAR(2000)` | — | `NULL` | How it was resolved, written by Support |
| `overdue_reason` | `VARCHAR(2000)` | — | `NULL` | Why it went overdue, written by the current Support user |
| `created_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Record creation timestamp |
| `created_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Email of the employee who raised it |
| `modified_at` | `DATETIME` | `NOT NULL` | `CURRENT_TIMESTAMP` | Last update timestamp |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` | `'SYSTEM'` | Last modifier identifier |
| `is_active` | `BOOLEAN` | `NOT NULL` | `TRUE` | Soft-delete flag; `FALSE` when cancelled because the employee was deleted |

## 3. Relationships & Rules

- **One-to-Many (`roles` -> `users`):** One role can be assigned to zero or many users (`||--o{`). Every user must have exactly one `role_id`.
- **One-to-Many (`users` -> `feedbacks`):** One user can have zero or many feedback records. Every feedback record belongs to exactly one user.
- **One-to-Many (`users` -> `notifications`):** One user can have zero or many notifications. Every notification belongs to exactly one recipient.
- **One-to-Many (`categories` -> `tickets`):** One category can have zero or many tickets. Every ticket has exactly one category.
- **One-to-Many (`users` -> `tickets`, through `employee_id`):** One employee can raise zero or many tickets. Every ticket is raised by exactly one employee.
- **One-to-Many (`users` -> `tickets`, through `assigned_to`):** One Support user can have many tickets over time, but only one `ASSIGNED` at a time. A waiting ticket has no Support user. The one-at-a-time rule is applied by the backend, not by a database constraint.
- **SQLite Foreign Keys:** `PRAGMA foreign_keys = ON` must be enabled on every SQLite connection in SQLAlchemy so foreign key constraints are strictly enforced.
- **Lifecycle States:**
  - **New Registration:** `account_status = 'PENDING'`, `is_active = TRUE`, plus one row in `notifications` per approved Admin
  - **Admin Approved:** `account_status = 'APPROVED'`, `is_active = TRUE`
  - **Admin Rejected:** `account_status = 'REJECTED'`, `is_active = TRUE`, plus a `REJECTION` row in `feedbacks`
  - **Admin Deleted:** `account_status = 'DELETED'`, `is_active = FALSE`
- **Ticket States:**
  - **Waiting:** `status = 'PENDING'`; `assigned_to`, `assigned_at`, and `due_at` are `NULL`
  - **Assigned:** `status = 'ASSIGNED'`, `sla_status = 'ON_TIME'`; `assigned_to`, `assigned_at`, and `due_at` are set
  - **Overdue:** `status = 'ASSIGNED'`, `sla_status = 'OVERDUE'`. While `overdue_reason` is `NULL`, Support must give a reason.
  - **Resolved:** `status = 'RESOLVED'`; `resolved_at` and `resolution_comment` are set, and `sla_status` is kept
  - **Reassigned or back in the queue:** `sla_status` returns to `'ON_TIME'` and `overdue_reason` to `NULL`
  - **Cancelled:** `status = 'PENDING'`, `is_active = FALSE`

## 4. Seed Data (`database/seed.py`)

Runs at every startup and adds only what is missing:

- **`roles`:** `Admin`, `Employee`, `Support`
- **`users`:** Initial Admin record (`account_status = 'APPROVED'`, `is_active = TRUE`, `role_id = Admin`)
- **`categories`:** added only when the table is empty

  | `name` | `sla_minutes` | Time limit |
  |---|---|---|
  | Access & Accounts | 60 | 1 hour |
  | Network | 120 | 2 hours |
  | Software | 240 | 4 hours |
  | Hardware | 480 | 8 hours |
  | Other | 480 | 8 hours |
