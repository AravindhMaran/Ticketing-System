# Tech Stack

Ticketing System: users sign in via Google SSO, complete a one-time registration with their Employee ID and Department/Role, and await Admin approval before accessing their respective dashboards. Employees raise tickets, Support resolves them, and Admins manage users and follow overdue tickets.

**Status:** in use. Backend versions are pinned in `Backend/requirements.txt`. Frontend versions are the ones installed from `Frontend/package-lock.json`.

## Overview

| Layer | Choice |
|---|---|
| Backend | Python 3.14, FastAPI |
| Frontend | React, TypeScript, Vite |
| Database | SQLite, through SQLAlchemy |
| Login | Google Sign-In (OpenID Connect / SSO) |
| Ticket images | Files in `Backend/uploads/tickets` |
| Email Notifications | Google SMTP / `aiosmtplib` (Approval confirmation and rejection feedback emails) |

## Backend

| Library | Version | License | Used for |
|---|---|---|---|
| FastAPI | 0.168.4 | MIT | REST API and routing |
| Uvicorn | 0.58.0 | BSD-3-Clause | Running the ASGI server |
| SQLAlchemy | 2.1.10 | MIT | Database models (`Users`, `Roles`, `Feedbacks`, `Notifications`, `Categories`, `Tickets`), relationships, and audit columns |
| Pydantic | 2.14.4 | MIT | Validating registration payloads, employee IDs, and API responses |
| pydantic-settings | 2.16.4 | MIT | Loading Google OAuth credentials, SMTP settings, and secrets from `.env` |
| python-multipart | 0.0.32 | Apache-2.0 | Reading the Raise a Ticket form and its image upload |
| email-validator | 2.2.0 | Unlicense | Checking email addresses in API responses (Pydantic `EmailStr`) |

### Login & Security

| Library | Version | License | Used for |
|---|---|---|---|
| Authlib | 1.10.0 | BSD-3-Clause | Google SSO authentication flow |
| HTTPX | 0.29.0 | BSD-3-Clause | Authlib's HTTP requests to Google; also used in API tests |
| itsdangerous | 2.2.0 | BSD | Signing secure HTTP-only session cookies |

### Email

| Library | Version | License | Used for |
|---|---|---|---|
| aiosmtplib | 3.0.2 | MIT | Sending asynchronous approval and rejection emails via Google SMTP |

### Development

| Library | Version | License | Used for |
|---|---|---|---|
| Ruff | 0.17.8 | MIT | Linting and formatting Python code |

## Frontend

| Library | Version | License | Used for |
|---|---|---|---|
| React and React DOM | 19.3.1 | MIT | User interface (SSO screen, Registration modal, Dashboards) |
| TypeScript | 5.9.3 | Apache-2.0 | Type checking |
| Vite | 6.4.6 | MIT | Development server and production builds |
| React Router | 8.5.5 | MIT | Role-based page navigation (`/admin`, `/support`, `/employee`) |
| TanStack Query | 5.108.9 | MIT | Fetching data from the backend, caching the signed-in user, and checking for new notifications and ticket updates every 30 seconds |
| Tailwind CSS | 4.3.5 | MIT | Styling |
| Public Sans (`@fontsource-variable/public-sans`) | 6.0.1 | OFL-1.1 | The app's font, bundled so it looks the same on every computer |

Supporting packages: `@vitejs/plugin-react`, `@tailwindcss/vite`, `@types/react`, and `@types/react-dom`.

## What You Need to Run It

- Python 3.14
- Node.js 22.22 or later (24 or 26 recommended)
- A Google OAuth Client ID and Secret (configured in Google Cloud Console)
- Google SMTP credentials (a Gmail address with 2-Step Verification and a 16-character App Password)
- Internet access for Google SSO and SMTP

SQLite comes built into Python, so there is no separate database server to install.
