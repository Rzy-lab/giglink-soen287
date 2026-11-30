# File role: Main Flask entry point — loads `.env`, configures session security, mounts Blueprints, and serves pages.
from datetime import timedelta
import os
from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException
from routes.applications import applications_bp
from routes.auth import auth_bp
from routes.listings import listings_bp


# Helper: reads `KEY=VALUE` lines from `.env` into Python's `os.environ` if not already set in the terminal.
def _load_local_env() -> None:
    # Custom vars: `env_path` (path to `.env`), `env_file` (file handle), `raw_line`/`line`, `key`/`value`.
    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.isfile(env_path):
        return
    try:
        with open(env_path, "r", encoding="utf-8") as env_file:
            for raw_line in env_file:
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = value
    except OSError:
        return


_load_local_env()

# Custom var `SECRET_KEY`: read from `os.environ`; raises `RuntimeError` immediately if missing (no hardcoded secret).
SECRET_KEY = os.environ.get("SECRET_KEY")
if not SECRET_KEY or not SECRET_KEY.strip():
    raise RuntimeError("SECRET_KEY environment variable is required")

# `app` = our Flask application instance; `app.config[...]` & `permanent_session_lifetime` are built-in Flask settings.
app = Flask(__name__)
app.secret_key = SECRET_KEY
app.permanent_session_lifetime = timedelta(days=5)
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024

# `app.register_blueprint(...)` = Flask command attaching route modules from `routes/`.
app.register_blueprint(auth_bp)
app.register_blueprint(listings_bp)
app.register_blueprint(applications_bp)

# Custom dict `ERROR_MESSAGES`: maps HTTP error codes to clean human-readable messages.
ERROR_MESSAGES = {
    400: "Bad request",
    401: "Authentication required",
    403: "Forbidden",
    404: "Resource not found",
    405: "Method not allowed",
    413: "Request payload too large",
}


# Flask `@app.before_request` hook: runs before every route to reject broken/non-object JSON payloads with 400.
@app.before_request
def reject_malformed_json():
    # `request.method`, `request.get_data`, and `request.get_json` are Flask commands; `raw_body`/`parsed` = custom vars.
    if request.method in ("POST", "PUT", "PATCH"):
        raw_body = request.get_data(cache=True)
        if raw_body and raw_body.strip():
            parsed = request.get_json(silent=True)
            if parsed is None or not isinstance(parsed, dict):
                return jsonify({"error": "Malformed JSON object in request body"}), 400
    return None


# --- HTML Page Routes (`render_template` is Flask's command to serve files from `templates/`) ---
@app.get("/")
def public_board_page():
    return render_template("index.html")


@app.get("/auth")
def auth_page():
    return render_template("auth.html")


@app.get("/dashboard")
def dashboard_page():
    return render_template("dashboard.html")


@app.get("/api/health")
def health_check():
    return jsonify({"ok": True}), 200


# --- Global JSON Error Handlers (ensures errors always return JSON, never raw HTML stack traces) ---
@app.errorhandler(HTTPException)
def handle_http_exception(err):
    # `err` = Werkzeug HTTP error object; `status_code` & `message` = custom vars for the JSON error reply.
    status_code = err.code or 500
    message = ERROR_MESSAGES.get(status_code, err.description)
    return jsonify({"error": message}), status_code


@app.errorhandler(500)
def handle_500(err):
    return jsonify({"error": "Internal server error"}), 500


# Runs Flask's local server only when executing `python app.py` directly (Waitress imports `app` directly in prod).
if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
