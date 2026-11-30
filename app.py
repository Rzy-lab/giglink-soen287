import os
from flask import Flask, jsonify, render_template, request
from routes.applications import applications_bp
from routes.auth import auth_bp
from routes.listings import listings_bp


def _load_local_env() -> None:
    """Read key=value pairs from a local .env file if not already in os.environ."""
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

SECRET_KEY = os.environ.get("SECRET_KEY")
if not SECRET_KEY or not SECRET_KEY.strip():
    raise RuntimeError("SECRET_KEY environment variable is required")

app = Flask(__name__)
app.secret_key = SECRET_KEY
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024

app.register_blueprint(auth_bp)
app.register_blueprint(listings_bp)
app.register_blueprint(applications_bp)


@app.before_request
def reject_malformed_json():
    """Return 400 JSON immediately if a write request sends invalid JSON."""
    if request.method in ("POST", "PUT", "PATCH"):
        raw_body = request.get_data(cache=True)
        if raw_body and raw_body.strip():
            parsed = request.get_json(silent=True)
            if parsed is None or not isinstance(parsed, dict):
                return jsonify({"error": "Malformed JSON object in request body"}), 400
    return None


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


@app.errorhandler(400)
def handle_400(err):
    return jsonify({"error": "Bad request"}), 400


@app.errorhandler(401)
def handle_401(err):
    return jsonify({"error": "Authentication required"}), 401


@app.errorhandler(403)
def handle_403(err):
    return jsonify({"error": "Forbidden"}), 403


@app.errorhandler(404)
def handle_404(err):
    return jsonify({"error": "Resource not found"}), 404


@app.errorhandler(405)
def handle_405(err):
    return jsonify({"error": "Method not allowed"}), 405


@app.errorhandler(413)
def handle_413(err):
    return jsonify({"error": "Request payload too large"}), 413


@app.errorhandler(500)
def handle_500(err):
    return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
