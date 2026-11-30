# File role: Authentication API Blueprint (`/api/auth/register`, `/login`, `/logout`, `/me`).
from datetime import datetime, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import check_password, hash_password, login_required, safe_user
from utils.file_store import read_json, write_json
from utils.validators import validate_login, validate_registration

# `auth_bp` = custom Blueprint var; `Blueprint(...)` = Flask command grouping all `/api/auth/*` routes.
auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


# POST `/api/auth/register`: validates sign-up input, blocks duplicate emails (409), hashes password, and logs user in.
@auth_bp.post("/register")
def register():
    # Custom vars: `data` (raw JSON dict), `cleaned` (validated dict). `request.get_json` = Flask request reader.
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_registration(data)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    # Custom vars: `users` (all saved accounts), `existing_user` (loop placeholder checking for duplicate email).
    users = read_json("users.json")
    for existing_user in users:
        if existing_user.get("email", "").lower() == cleaned["email"]:
            return jsonify({"error": "An account with this email already exists."}), 409

    # Custom var `new_user`: new account dict; `uuid.uuid4().hex[:10]` generates a random 10-char ID string.
    new_user = {
        "id": f"usr_{uuid.uuid4().hex[:10]}",
        "name": cleaned["name"],
        "email": cleaned["email"],
        "password_hash": hash_password(cleaned["password"]),
        "role": cleaned["role"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    users.append(new_user)
    write_json("users.json", users)

    # Custom var `public_user`: stripped user dict; `session` = Flask's signed cookie object (5-day permanent).
    public_user = safe_user(new_user)
    session.clear()
    session.permanent = True
    session["user"] = public_user
    return jsonify({"user": public_user}), 201


# POST `/api/auth/login`: verifies email + bcrypt password (401 on mismatch) and starts a 5-day session.
@auth_bp.post("/login")
def login():
    # Custom vars: `data` (raw input), `cleaned` (normalized email + password), `matched_user` (found user or None).
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_login(data)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    users = read_json("users.json")
    matched_user = None
    # `candidate` = placeholder loop var for each user dict in `users`.
    for candidate in users:
        if candidate.get("email", "").lower() == cleaned["email"]:
            matched_user = candidate
            break

    if not matched_user or not check_password(cleaned["password"], matched_user.get("password_hash", "")):
        return jsonify({"error": "Invalid email or password"}), 401

    public_user = safe_user(matched_user)
    session.clear()
    session.permanent = True
    session["user"] = public_user
    return jsonify({"user": public_user}), 200


# POST `/api/auth/logout`: clears the Flask session cookie (`session.clear()`).
@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out"}), 200


# GET `/api/auth/me`: returns the currently signed-in user from `session["user"]` (or 401 via `@login_required`).
@auth_bp.get("/me")
@login_required
def get_current_user():
    return jsonify({"user": session["user"]}), 200
