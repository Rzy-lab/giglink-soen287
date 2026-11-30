from functools import wraps
import bcrypt
from flask import jsonify, session


def hash_password(plaintext: str) -> str:
    """Hash a plaintext password using bcrypt with 12 work-factor rounds."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(plaintext.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def check_password(plaintext: str, hashed: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    if not plaintext or not hashed:
        return False
    try:
        return bcrypt.checkpw(plaintext.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


def safe_user(user: dict) -> dict:
    """Return user fields safe for session storage and API responses."""
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "created_at": user["created_at"],
    }


def _check_auth(required_role=None):
    """Verify session login and optional role; return an error response tuple or None."""
    user = session.get("user")
    if not user:
        return jsonify({"error": "Authentication required"}), 401
    if required_role is not None and user.get("role") != required_role:
        return jsonify({"error": "Forbidden: insufficient role"}), 403
    return None


def login_required(f):
    """Ensure a signed-in user exists in the Flask session."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_error = _check_auth()
        if auth_error is not None:
            return auth_error
        return f(*args, **kwargs)

    return decorated_function


def employer_required(f):
    """Ensure a signed-in employer exists in the Flask session."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_error = _check_auth("employer")
        if auth_error is not None:
            return auth_error
        return f(*args, **kwargs)

    return decorated_function


def seeker_required(f):
    """Ensure a signed-in job seeker exists in the Flask session."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_error = _check_auth("seeker")
        if auth_error is not None:
            return auth_error
        return f(*args, **kwargs)

    return decorated_function
