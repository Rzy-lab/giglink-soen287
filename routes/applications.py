# File role: Applications API Blueprint — seeker apply/edit/withdraw + employer view/respond with 403 isolation.
from datetime import datetime, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import employer_required, seeker_required
from utils.file_store import find_by_id, read_json, write_json
from utils.ghost_check import enforce_two_week_rule
from utils.validators import validate_application, validate_application_status

# `applications_bp` = custom Blueprint var (uses full `/api/...` route paths below).
applications_bp = Blueprint("applications", __name__)


# Sort helper: returns `"applied_at"` timestamp string so `.sort(key=_get_applied_at)` orders newest first.
def _get_applied_at(item: dict) -> str:
    return item.get("applied_at", "")


# POST `/api/applications` (Seeker only): submits an application to an open listing (blocks duplicates with 409).
@applications_bp.post("/api/applications")
@seeker_required
def submit_application():
    # Custom vars: `user` (logged-in seeker), `listings` (freshly checked listings), `data`/`cleaned` (form input).
    user = session["user"]
    listings = enforce_two_week_rule()

    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_application(data, is_update=False)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    # Custom var `target_listing`: verify listing exists (404) and is still `"open"` (400 if closed/expired).
    target_listing = find_by_id(listings, cleaned["listing_id"])
    if not target_listing:
        return jsonify({"error": "Listing not found."}), 404

    if target_listing.get("status") != "open":
        return jsonify({"error": "Cannot apply to a closed or expired listing."}), 400

    # Duplicate guard (`existing` = loop placeholder): reject if this seeker already applied to this `listing_id`.
    applications = read_json("applications.json")
    for existing in applications:
        if (
            existing.get("listing_id") == cleaned["listing_id"]
            and existing.get("seeker_id") == user["id"]
        ):
            return jsonify({"error": "You have already applied to this listing."}), 409

    # Custom var `new_app`: takes `seeker_id` & `seeker_name` strictly from `session["user"]`, never from request JSON.
    new_app = {
        "id": f"app_{uuid.uuid4().hex[:10]}",
        "listing_id": cleaned["listing_id"],
        "seeker_id": user["id"],
        "seeker_name": user["name"],
        "contact_email": cleaned["contact_email"],
        "availability": cleaned["availability"],
        "pitch": cleaned["pitch"],
        "status": "pending",
        "applied_at": datetime.now(timezone.utc).isoformat(),
        "responded_at": None,
    }
    applications.append(new_app)
    write_json("applications.json", applications)

    return jsonify({"application": new_app}), 201


# GET `/api/applications/mine` (Seeker only): returns ONLY the logged-in seeker's applications with listing info attached.
@applications_bp.get("/api/applications/mine")
@seeker_required
def get_my_applications():
    user = session["user"]
    listings = enforce_two_week_rule()
    applications = read_json("applications.json")
    users = read_json("users.json")

    # Custom vars: `mine` (seeker's own apps), `app` (loop var), `parent` (matching listing dict), `enriched` (merged copy).
    mine = []
    for app in applications:
        if app.get("seeker_id") == user["id"]:
            parent = find_by_id(listings, app.get("listing_id")) or {}
            enriched = dict(app)
            enriched["listing_title"] = parent.get("title", "Removed Listing")
            enriched["employer_name"] = parent.get("employer_name", "Unknown Employer")
            enriched["listing_status"] = parent.get("status", "closed")
            enriched["pay"] = parent.get("pay", "")
            enriched["location"] = parent.get("location", "")

            # Share `employer_email` with the seeker ONLY once status is `"interview"` or `"accepted"`:
            employer_email = None
            if app.get("status") in ("interview", "accepted"):
                employer_user = find_by_id(users, parent.get("employer_id"))
                if employer_user:
                    employer_email = employer_user.get("email")
            enriched["employer_email"] = employer_email
            mine.append(enriched)

    mine.sort(key=_get_applied_at, reverse=True)
    return jsonify({"applications": mine}), 200


# PUT `/api/applications/<app_id>` (Seeker only): edits a seeker's own application while status is still `"pending"`.
@applications_bp.put("/api/applications/<app_id>")
@seeker_required
def update_my_application(app_id: str):
    # `app_id` = URL parameter; `target` = custom var holding the application dict from `applications.json`.
    user = session["user"]
    applications = read_json("applications.json")

    target = find_by_id(applications, app_id)
    if not target:
        return jsonify({"error": "Application not found."}), 404

    # Security check (IDOR defense): block Seeker B from editing Seeker A's application.
    if target.get("seeker_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your application."}), 403

    if target.get("status") != "pending":
        return jsonify({"error": "Only pending applications can be edited."}), 400

    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_application(data, is_update=True)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    target["contact_email"] = cleaned["contact_email"]
    target["availability"] = cleaned["availability"]
    target["pitch"] = cleaned["pitch"]
    write_json("applications.json", applications)

    return jsonify({"application": target}), 200


# DELETE `/api/applications/<app_id>` (Seeker only): withdraws (deletes) the seeker's own application.
@applications_bp.delete("/api/applications/<app_id>")
@seeker_required
def withdraw_my_application(app_id: str):
    user = session["user"]
    applications = read_json("applications.json")

    target = find_by_id(applications, app_id)
    if not target:
        return jsonify({"error": "Application not found."}), 404

    # Security check (IDOR defense): block Seeker B from deleting Seeker A's application.
    if target.get("seeker_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your application."}), 403

    # Custom var `remaining`: new list keeping every application except `app_id`.
    remaining = []
    for app in applications:
        if app.get("id") != app_id:
            remaining.append(app)
    write_json("applications.json", remaining)

    return jsonify({"message": "Application withdrawn"}), 200


# GET `/api/listings/<listing_id>/applications` (Employer only): lists applicants ONLY if this employer owns `listing_id`.
@applications_bp.get("/api/listings/<listing_id>/applications")
@employer_required
def get_listing_applications(listing_id: str):
    user = session["user"]
    listings = enforce_two_week_rule()

    target_listing = find_by_id(listings, listing_id)
    if not target_listing:
        return jsonify({"error": "Listing not found."}), 404

    # Security check (IDOR defense): Employer B gets 403 Forbidden if they request Employer A's applicant list.
    if target_listing.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    # Custom var `for_listing`: collects applications belonging to `listing_id`.
    applications = read_json("applications.json")
    for_listing = []
    for app in applications:
        if app.get("listing_id") == listing_id:
            for_listing.append(app)
    for_listing.sort(key=_get_applied_at, reverse=True)

    return jsonify({"applications": for_listing}), 200


# PATCH `/api/applications/<app_id>/status` (Employer only): sets status to `interview`, `accepted`, or `rejected`.
@applications_bp.patch("/api/applications/<app_id>/status")
@employer_required
def respond_to_application(app_id: str):
    user = session["user"]
    listings = enforce_two_week_rule()
    applications = read_json("applications.json")

    # Custom vars: `target_app` (application dict) and `parent_listing` (the listing it belongs to).
    target_app = find_by_id(applications, app_id)
    if not target_app:
        return jsonify({"error": "Application not found."}), 404

    parent_listing = find_by_id(listings, target_app.get("listing_id"))
    if not parent_listing:
        return jsonify({"error": "Parent listing not found."}), 404

    # Security check (IDOR defense): verify the logged-in employer owns `parent_listing`.
    if parent_listing.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    # Custom var `new_status`: validated decision (`"interview"`, `"accepted"`, or `"rejected"`).
    data = request.get_json(silent=True) or {}
    try:
        new_status = validate_application_status(data)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    target_app["status"] = new_status
    target_app["responded_at"] = datetime.now(timezone.utc).isoformat()
    write_json("applications.json", applications)

    return jsonify({"application": target_app}), 200
