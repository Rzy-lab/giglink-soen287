from datetime import datetime, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import role_required
from utils.file_store import read_json, write_json
from utils.ghost_check import enforce_two_week_rule
from utils.validators import validate_application, validate_application_status

applications_bp = Blueprint("applications", __name__)


@applications_bp.post("/api/applications")
@role_required("seeker")
def submit_application():
    user = session["user"]
    listings = enforce_two_week_rule()

    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_application(data, is_update=False)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    target_listing = None
    for item in listings:
        if item.get("id") == cleaned["listing_id"]:
            target_listing = item
            break

    if not target_listing:
        return jsonify({"error": "Listing not found."}), 404

    if target_listing.get("status") != "open":
        return jsonify({"error": "Cannot apply to a closed or expired listing."}), 400

    applications = read_json("applications.json")
    for existing in applications:
        if (
            existing.get("listing_id") == cleaned["listing_id"]
            and existing.get("seeker_id") == user["id"]
        ):
            return jsonify({"error": "You have already applied to this listing."}), 409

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


@applications_bp.get("/api/applications/mine")
@role_required("seeker")
def get_my_applications():
    user = session["user"]
    listings = enforce_two_week_rule()
    listing_map = {lst.get("id"): lst for lst in listings}

    applications = read_json("applications.json")
    mine = []
    for app in applications:
        if app.get("seeker_id") == user["id"]:
            parent = listing_map.get(app.get("listing_id"), {})
            enriched = dict(app)
            enriched["listing_title"] = parent.get("title", "Removed Listing")
            enriched["employer_name"] = parent.get("employer_name", "Unknown Employer")
            enriched["listing_status"] = parent.get("status", "closed")
            enriched["pay"] = parent.get("pay", "")
            enriched["location"] = parent.get("location", "")
            mine.append(enriched)

    mine.sort(key=lambda item: item.get("applied_at", ""), reverse=True)
    return jsonify({"applications": mine}), 200


@applications_bp.put("/api/applications/<app_id>")
@role_required("seeker")
def update_my_application(app_id: str):
    user = session["user"]
    applications = read_json("applications.json")

    target = None
    for app in applications:
        if app.get("id") == app_id:
            target = app
            break

    if not target:
        return jsonify({"error": "Application not found."}), 404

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


@applications_bp.delete("/api/applications/<app_id>")
@role_required("seeker")
def withdraw_my_application(app_id: str):
    user = session["user"]
    applications = read_json("applications.json")

    target = None
    for app in applications:
        if app.get("id") == app_id:
            target = app
            break

    if not target:
        return jsonify({"error": "Application not found."}), 404

    if target.get("seeker_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your application."}), 403

    remaining = [app for app in applications if app.get("id") != app_id]
    write_json("applications.json", remaining)

    return jsonify({"message": "Application withdrawn"}), 200


@applications_bp.get("/api/listings/<listing_id>/applications")
@role_required("employer")
def get_listing_applications(listing_id: str):
    user = session["user"]
    listings = enforce_two_week_rule()

    target_listing = None
    for item in listings:
        if item.get("id") == listing_id:
            target_listing = item
            break

    if not target_listing:
        return jsonify({"error": "Listing not found."}), 404

    if target_listing.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    applications = read_json("applications.json")
    for_listing = [app for app in applications if app.get("listing_id") == listing_id]
    for_listing.sort(key=lambda item: item.get("applied_at", ""), reverse=True)

    return jsonify({"applications": for_listing}), 200


@applications_bp.patch("/api/applications/<app_id>/status")
@role_required("employer")
def respond_to_application(app_id: str):
    user = session["user"]
    listings = enforce_two_week_rule()
    listing_map = {lst.get("id"): lst for lst in listings}

    applications = read_json("applications.json")
    target_app = None
    for app in applications:
        if app.get("id") == app_id:
            target_app = app
            break

    if not target_app:
        return jsonify({"error": "Application not found."}), 404

    parent_listing = listing_map.get(target_app.get("listing_id"))
    if not parent_listing:
        return jsonify({"error": "Parent listing not found."}), 404

    if parent_listing.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    data = request.get_json(silent=True) or {}
    try:
        new_status = validate_application_status(data)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    target_app["status"] = new_status
    target_app["responded_at"] = datetime.now(timezone.utc).isoformat()
    write_json("applications.json", applications)

    return jsonify({"application": target_app}), 200
