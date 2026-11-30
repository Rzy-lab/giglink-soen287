ALLOWED_ROLES = {"employer", "seeker"}
ALLOWED_LISTING_TYPES = {"job", "gig"}
ALLOWED_JOB_CATEGORIES = {"Full-Time", "Part-Time", "Casual"}
ALLOWED_GIG_CATEGORIES = {"One-Time Gig"}
ALLOWED_MUTABLE_STATUSES = {"open", "closed"}
ALLOWED_RESPONSE_STATUSES = {"interview", "accepted", "rejected"}


def _require_str(data: dict, field: str, label: str, min_len: int, max_len: int) -> str:
    value = data.get(field)
    if not isinstance(value, str):
        raise ValueError(f"{label} must be a text string.")
    cleaned = value.strip()
    if len(cleaned) < min_len or len(cleaned) > max_len:
        raise ValueError(f"{label} must be between {min_len} and {max_len} characters.")
    return cleaned


def _require_email(data: dict, field: str) -> str:
    raw_email = data.get(field)
    if not isinstance(raw_email, str):
        raise ValueError("Email is required.")
    email = raw_email.strip().lower()
    if not email or len(email) > 120:
        raise ValueError("Please provide a valid email address.")
    for ch in email:
        if ch.isspace():
            raise ValueError("Please provide a valid email address.")
    if email.count("@") != 1:
        raise ValueError("Please provide a valid email address.")
    local, domain = email.split("@")
    if not local or not domain or "." not in domain:
        raise ValueError("Please provide a valid email address.")
    if domain.startswith(".") or domain.endswith(".") or ".." in domain:
        raise ValueError("Please provide a valid email address.")
    return email


def validate_registration(data: dict) -> dict:
    """Validate user registration fields and return normalized values."""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    name = _require_str(data, "name", "Name", 2, 80)
    email = _require_email(data, "email")

    password = data.get("password")
    if not isinstance(password, str) or len(password) < 8 or len(password) > 100:
        raise ValueError("Password must be between 8 and 100 characters.")

    raw_role = data.get("role")
    if not isinstance(raw_role, str) or raw_role.strip() not in ALLOWED_ROLES:
        raise ValueError("Role must be either 'employer' or 'seeker'.")

    return {
        "name": name,
        "email": email,
        "password": password,
        "role": raw_role.strip(),
    }


def validate_login(data: dict) -> dict:
    """Validate login credentials format."""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    raw_email = data.get("email")
    password = data.get("password")
    if not isinstance(raw_email, str) or not raw_email.strip():
        raise ValueError("Email is required.")
    if not isinstance(password, str) or not password:
        raise ValueError("Password is required.")

    return {
        "email": raw_email.strip().lower(),
        "password": password,
    }


def validate_category_for_type(listing_type: str, category: str) -> None:
    """Ensure category matches the allowed options for job vs. gig."""
    if listing_type == "job" and category not in ALLOWED_JOB_CATEGORIES:
        raise ValueError("Regular jobs must use category Full-Time, Part-Time, or Casual.")
    if listing_type == "gig" and category not in ALLOWED_GIG_CATEGORIES:
        raise ValueError("Gigs must use category One-Time Gig.")


def validate_listing(data: dict, is_update: bool = False) -> dict:
    """Validate listing creation or update payloads."""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    result = {}

    if not is_update or "title" in data:
        result["title"] = _require_str(data, "title", "Title", 3, 100)

    if not is_update or "description" in data:
        result["description"] = _require_str(data, "description", "Description", 10, 1500)

    if not is_update or "listing_type" in data:
        raw_type = data.get("listing_type")
        if not isinstance(raw_type, str) or raw_type.strip() not in ALLOWED_LISTING_TYPES:
            raise ValueError("Listing type must be 'job' or 'gig'.")
        result["listing_type"] = raw_type.strip()

    if not is_update or "category" in data:
        raw_cat = data.get("category")
        if not isinstance(raw_cat, str) or not raw_cat.strip():
            raise ValueError("Category is required.")
        result["category"] = raw_cat.strip()

    if "listing_type" in result and "category" in result:
        validate_category_for_type(result["listing_type"], result["category"])

    if not is_update or "pay" in data:
        result["pay"] = _require_str(data, "pay", "Pay", 2, 60)

    if not is_update or "location" in data:
        result["location"] = _require_str(data, "location", "Location", 2, 100)

    if not is_update or "student_friendly" in data:
        sf = data.get("student_friendly")
        if not isinstance(sf, bool):
            raise ValueError("student_friendly must be a boolean (true or false).")
        result["student_friendly"] = sf

    if is_update and "status" in data:
        raw_status = data.get("status")
        if not isinstance(raw_status, str) or raw_status.strip() not in ALLOWED_MUTABLE_STATUSES:
            raise ValueError("Status must be 'open' or 'closed'.")
        result["status"] = raw_status.strip()

    if is_update and not result:
        raise ValueError("No valid listing fields provided for update.")

    return result


def validate_application(data: dict, is_update: bool = False) -> dict:
    """Validate job seeker application creation or update payloads."""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    result = {}

    if not is_update:
        result["listing_id"] = _require_str(data, "listing_id", "Listing ID", 2, 64)

    result["contact_email"] = _require_email(data, "contact_email")
    result["availability"] = _require_str(data, "availability", "Availability", 3, 150)
    result["pitch"] = _require_str(data, "pitch", "Pitch", 10, 1000)

    return result


def validate_application_status(data: dict) -> str:
    """Validate employer response status updates."""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    raw_status = data.get("status")
    if not isinstance(raw_status, str) or raw_status.strip() not in ALLOWED_RESPONSE_STATUSES:
        raise ValueError("Status must be 'interview', 'accepted', or 'rejected'.")
    return raw_status.strip()
