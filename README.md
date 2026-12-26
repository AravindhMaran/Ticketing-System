# Ticketing System — Auth & Onboarding Module

A full-stack role-based user onboarding and authentication system built with **FastAPI**, **React (TypeScript + Vite)**, and **SQLite**. Users authenticate exclusively via **Google SSO**, submit a one-time registration with their Employee ID and Department/Role, and await **Admin approval** before accessing their respective dashboards (`Admin`, `Employee`, or `Support`).

---

## Features

- **Google SSO Only (OpenID Connect):** Passwordless sign-in via Google OAuth 2.0 using `Authlib` and signed `HttpOnly` session cookies (`itsdangerous`).
- **Dynamic Role Registration:** New SSO users complete a registration popup selecting their `Employee ID` and Department/Role (dynamically loaded from SQLite excluding `Admin`).
- **Strict Validation & Duplicate Prevention:** Enforces unique emails, unique Employee IDs, and prevents self-registration as an `Admin`.
- **Admin Approval Workflow:** Dedicated Admin dashboard to filter (`PENDING`, `APPROVED`, `REJECTED`, `ALL`), approve, or reject user requests.
- **Rejection Feedback:** Admins must give a reason when rejecting a user. It is saved in the `feedbacks` table, emailed to the user, and shown in the Admin table.
- **Automated Email Notifications:** Sends HTML approval and rejection emails asynchronously via Google SMTP (`aiosmtplib`).
- **Role-Based Dashboards:** Automatically routes authenticated users to `/admin`, `/support`, or `/employee`.

---

## Tech Stack

- **Backend:** Python 3.14, FastAPI, SQLAlchemy 2.1, Pydantic v2, Authlib, `itsdangerous`, `aiosmtplib`
- **Database:** SQLite (`Backend/data/app.db`) with foreign key enforcement (`PRAGMA foreign_keys=ON`) and automatic startup seeding
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query

---

## Project Structure

```text
Ticketing System/
├── Backend/
│   ├── config/          # Environment settings (Pydantic Settings)
│   ├── data/            # Local SQLite database (app.db)
│   ├── database/        # Engine setup & initial database seeder
│   ├── dependencies/    # Session cookie & Admin role guards
│   ├── emails/          # HTML email templates
│   ├── logs/            # Rotating application logs (app.log)
│   ├── models/          # SQLAlchemy ORM models (Base, Role, User, Feedback)
│   ├── repositories/    # Database query layer
│   ├── routers/         # FastAPI /api/v1 endpoints
│   ├── schemas/         # Pydantic request/response schemas
│   ├── services/        # Business logic & SMTP email service
│   ├── utils/           # Logger, cookie signer, and global exception handlers
│   ├── .env.example     # Environment variable template
│   ├── main.py          # FastAPI application factory
│   └── requirements.txt # Python dependencies
├── Frontend/
│   ├── src/
│   │   ├── app/         # App root, TanStack Query provider, and role-based router
│   │   ├── components/  # Shared UI components (Navbar)
│   │   ├── features/    # Auth/onboarding screens, Admin approval table, and Dashboards
│   │   ├── lib/         # Fetch API client with cookie credentials
│   │   ├── types/       # TypeScript interfaces
│   │   ├── index.css    # Tailwind CSS v4 entry
│   │   └── main.tsx     # React entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts   # Vite config & /api proxy to FastAPI
└── misc/                # Project documentation & ER diagram
```

---

## Prerequisites

- **Python 3.14+**
- **Node.js 22+**
- **Google Cloud OAuth Credentials:** Client ID and Client Secret with `http://localhost:8000/api/v1/auth/google/callback` added under *Authorised redirect URIs*.
- **Google SMTP Credentials:** A Gmail account with 2-Step Verification enabled and a 16-character App Password.

---

## Getting Started

### 1. Backend Setup

```bash
cd Backend

# Create and activate virtual environment
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and fill in GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SMTP_USER, SMTP_PASSWORD, and INITIAL_ADMIN_EMAIL

# Start the FastAPI server (automatically creates and seeds data/app.db on startup)
uvicorn main:app --reload
```

- Backend API runs at: `http://localhost:8000`
- Interactive Swagger docs: `http://localhost:8000/docs`

### 2. Frontend Setup

Open a second terminal:

```bash
cd Frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

- Frontend UI runs at: `http://localhost:5173`

---

## Resetting the Database

To start with a clean database:
1. Stop the FastAPI server (`CTRL+C`).
2. Delete `Backend/data/app.db`.
3. Restart `uvicorn main:app --reload` — the tables, default roles (`Admin`, `Employee`, `Support`), and initial Admin account will be recreated automatically.

---

## Documentation

- [`misc/TECH_STACK.md`](misc/TECH_STACK.md) — Libraries, versions, and licenses
- [`misc/BUSINESS_FLOW.md`](misc/BUSINESS_FLOW.md) — End-to-end authentication, registration, and approval diagrams
- [`misc/DATABASE_DIAGRAM.md`](misc/DATABASE_DIAGRAM.md) — SQLite schema, constraints, and seed rules
- [`misc/BACKEND_ENDPOINTS.md`](misc/BACKEND_ENDPOINTS.md) — REST API contracts under `/api/v1`
