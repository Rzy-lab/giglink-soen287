from datetime import datetime, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import check_password, hash_password, login_required, safe_user
from utils.file_store import read_json, write_json
from utils.validators import validate_login, validate_registration

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_registration(data)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    users = read_json("users.json")
    for existing_user in users:
        if existing_user.get("email", "").lower() == cleaned["email"]:
            return jsonify({"error": "An account with this email already exists."}), 409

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

    public_user = safe_user(new_user)
    session.clear()
    session.permanent = True
    session["user"] = public_user
    return jsonify({"user": public_user}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_login(data)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    users = read_json("users.json")
    matched_user = None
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


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out"}), 200


@auth_bp.get("/me")
@login_required
def get_current_user():
    return jsonify({"user": session["user"]}), 200
