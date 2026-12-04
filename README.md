# GigLink — Verified Student Gigs & Anti-Ghost-Job Marketplace

**Course:** SOEN 287 — Web Programming (Fall 2026 Solo-Founder MVP)  
**Project Title:** GigLink  
**Team Member:** Serge Bodigian (40320254)

GigLink is a job and student-gig marketplace built around a core accountability rule: **employers must respond to pending applicants (interview, accept, or reject) within 14 days, or their listing automatically expires off the public board.**

---

## Tech Stack

* **Front End:** Semantic HTML5, responsive CSS3 (Flexbox, Grid, phone-width `@media` breakpoint), vanilla ES6 JavaScript (`fetch()` + safe DOM creation via `document.createElement` and `.textContent`).
* **Back End:** Python 3, Flask Blueprints, signed `HttpOnly` cookie sessions (`flask.session`), `bcrypt` password hashing, and `waitress` production WSGI server.
* **Persistence:** Plain UTF-8 JSON documents in `data/` (`users.json`, `listings.json`, `applications.json`) with strict server-side input validation.

---

## Key Features

1. **Public Job & Gig Bounty Board (`/`):** Browse verified open positions without an account, filter live in the DOM by keyword, type (`Regular Jobs` vs. `Gigs`), category, and `Student-Friendly` flag, and inspect live 14-day response countdown badges.
2. **14-Day Ghost-Job Accountability (`utils/ghost_check.py`):** Evaluates open listings lazily against their oldest unanswered (`pending`) application timestamp (or `posted_at` when no pending applications exist). Overdue listings automatically flip to `expired`, disappearing from the public board while remaining visible (grayed-out) on the owning employer's dashboard.
3. **Session Auth & Password Security:** Registration and login for `"employer"` and `"seeker"` roles with `bcrypt` (12 salt rounds) and `HttpOnly` session cookies signed via `SECRET_KEY`.
4. **Role-Isolated CRUD Dashboards (`/dashboard`):**
   * **Employers:** Create, view, edit, close/re-open, and delete their own listings; view applicants on their own listings and set status to `interview`, `accepted`, or `rejected`.
   * **Job Seekers:** Apply to open listings (with duplicate-application guard), view live response statuses, edit pending applications, and withdraw applications.
5. **Security Defenses:** Strict per-user ownership checks (`403 Forbidden` against cross-user IDOR access), server-side validation on every endpoint, malformed JSON handling (`400 Bad Request`), and XSS-proof DOM rendering.

---

## Windows PowerShell Setup & Run Instructions

Open PowerShell inside this project directory and run:

```powershell
python -m venv venv
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python seed.py
$env:SECRET_KEY = python -c "import secrets; print(secrets.token_hex(32))"
waitress-serve --listen=127.0.0.1:8000 app:app
```

Then open **http://127.0.0.1:8000** in your browser.

*(Note: If `.env` is present in the project root with `SECRET_KEY` configured, `app.py` also loads it automatically.)*

---

## Pre-Seeded Demo Accounts (`python seed.py`)

Running `python seed.py` resets `data/*.json` to a reproducible Concordia demo state (including a 13-day urgent listing `lst_102` with 1 day left and a 15-day overdue listing `lst_103` that auto-expires on first load):

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| `employer` | Concordia Student Events | `events@concordia.ca` | `Concordia287!` |
| `employer` | Montreal Weekend Movers | `jobs@mtlmovers.ca` | `Movers287!` |
| `seeker` | Alex Tremblay | `alex@concordia.ca` | `Student287!` |
| `seeker` | Maya Patel | `maya@concordia.ca` | `Student287!` |
