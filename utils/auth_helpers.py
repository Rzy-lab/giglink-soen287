# File role: Password hashing (`bcrypt`) and Flask session/role route-protection decorators.
from functools import wraps
import bcrypt
from flask import jsonify, session


# Converts a plain password string into a salted bcrypt hash string for storage in `users.json`.
def hash_password(plaintext: str) -> str:
    # Custom vars: `plaintext` (input password), `salt` (random per-user salt), `hashed` (raw hashed bytes).
    # `bcrypt.gensalt` & `bcrypt.hashpw` are library commands; `.encode` / `.decode` convert str <-> UTF-8 bytes.
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(plaintext.encode("utf-8"), salt)
    return hashed.decode("utf-8")


# Compares a login password attempt against the saved bcrypt hash string; returns True or False.
def check_password(plaintext: str, hashed: str) -> bool:
    if not plaintext or not hashed:
        return False
    try:
        # `bcrypt.checkpw` is the library command that extracts the salt from `hashed` and compares safely.
        return bcrypt.checkpw(plaintext.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


# Copies only public user fields into a new dict so `password_hash` is never sent to the browser.
def safe_user(user: dict) -> dict:
    # `user` = custom input dict from `users.json`; keys on the left are our JSON property names.
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "created_at": user["created_at"],
    }


# Shared internal helper: checks if a user is logged into Flask `session` and optionally matches `required_role`.
def _check_auth(required_role=None):
    # `user` = custom var; `session` = Flask's signed cookie dict; `jsonify` = Flask command to build JSON response.
    user = session.get("user")
    if not user:
        return jsonify({"error": "Authentication required"}), 401
    if required_role is not None and user.get("role") != required_role:
        return jsonify({"error": "Forbidden: insufficient role"}), 403
    return None


# Decorator `@login_required`: blocks unauthenticated visitors (401) before running route function `f`.
def login_required(f):
    # `@wraps(f)` = Python stdlib command so Flask remembers the original route name; `auth_error` = custom var.
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_error = _check_auth()
        if auth_error is not None:
            return auth_error
        return f(*args, **kwargs)

    return decorated_function


# Decorator `@employer_required`: allows only signed-in users whose role is `"employer"` (401 or 403 otherwise).
def employer_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_error = _check_auth("employer")
        if auth_error is not None:
            return auth_error
        return f(*args, **kwargs)

    return decorated_function


# Decorator `@seeker_required`: allows only signed-in users whose role is `"seeker"` (401 or 403 otherwise).
def seeker_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_error = _check_auth("seeker")
        if auth_error is not None:
            return auth_error
        return f(*args, **kwargs)

    return decorated_function
