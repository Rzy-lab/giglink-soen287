from datetime import datetime, timedelta, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import role_required
from utils.file_store import read_json, write_json
from utils.ghost_check import RESPONSE_WINDOW_DAYS, enforce_two_week_rule
from utils.validators import ALLOWED_GIG_CATEGORIES, ALLOWED_JOB_CATEGORIES, validate_listing

listings_bp = Blueprint("listings", __name__, url_prefix="/api/listings")


@listings_bp.get("")
def list_open_listings():
    all_listings = enforce_two_week_rule()
    open_listings = [lst for lst in all_listings if lst.get("status") == "open"]
    open_listings.sort(key=lambda item: item.get("posted_at", ""), reverse=True)
    return jsonify({"listings": open_listings}), 200


@listings_bp.get("/mine")
@role_required("employer")
def list_my_listings():
    user = session["user"]
    all_listings = enforce_two_week_rule()
    mine = [lst for lst in all_listings if lst.get("employer_id") == user["id"]]
    mine.sort(key=lambda item: item.get("posted_at", ""), reverse=True)
    return jsonify({"listings": mine}), 200


@listings_bp.post("")
@role_required("employer")
def create_listing():
    user = session["user"]
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_listing(data, is_update=False)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    now_utc = datetime.now(timezone.utc)
    new_listing = {
        "id": f"lst_{uuid.uuid4().hex[:10]}",
        "employer_id": user["id"],
        "employer_name": user["name"],
        "title": cleaned["title"],
        "description": cleaned["description"],
        "listing_type": cleaned["listing_type"],
        "category": cleaned["category"],
        "pay": cleaned["pay"],
        "location": cleaned["location"],
        "student_friendly": cleaned["student_friendly"],
        "is_partner": False,
        "status": "open",
        "expired_reason": None,
        "posted_at": now_utc.isoformat(),
    }

    listings = read_json("listings.json")
    listings.append(new_listing)
    write_json("listings.json", listings)

    response_item = dict(new_listing)
    response_item["days_remaining"] = RESPONSE_WINDOW_DAYS
    response_item["deadline_at"] = (now_utc + timedelta(days=RESPONSE_WINDOW_DAYS)).isoformat()
    response_item["pending_count"] = 0
    return jsonify({"listing": response_item}), 201


@listings_bp.put("/<listing_id>")
@role_required("employer")
def update_listing(listing_id: str):
    user = session["user"]
    enforce_two_week_rule()

    listings = read_json("listings.json")
    target = None
    for item in listings:
        if item.get("id") == listing_id:
            target = item
            break

    if not target:
        return jsonify({"error": "Listing not found."}), 404

    if target.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    if target.get("status") == "expired":
        return jsonify({"error": "Expired listings cannot be edited or re-opened."}), 400

    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_listing(data, is_update=True)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    effective_type = cleaned.get("listing_type", target.get("listing_type"))
    effective_category = cleaned.get("category", target.get("category"))
    if effective_type == "job" and effective_category not in ALLOWED_JOB_CATEGORIES:
        return jsonify({"error": "Regular jobs must use category Full-Time, Part-Time, or Casual."}), 400
    if effective_type == "gig" and effective_category not in ALLOWED_GIG_CATEGORIES:
        return jsonify({"error": "Gigs must use category One-Time Gig."}), 400

    allowed_fields = (
        "title",
        "description",
        "listing_type",
        "category",
        "pay",
        "location",
        "student_friendly",
        "status",
    )
    for key in allowed_fields:
        if key in cleaned:
            target[key] = cleaned[key]

    write_json("listings.json", listings)

    refreshed = enforce_two_week_rule()
    updated_view = next((x for x in refreshed if x.get("id") == listing_id), dict(target))
    return jsonify({"listing": updated_view}), 200


@listings_bp.delete("/<listing_id>")
@role_required("employer")
def delete_listing(listing_id: str):
    user = session["user"]
    listings = read_json("listings.json")

    target = None
    for item in listings:
        if item.get("id") == listing_id:
            target = item
            break

    if not target:
        return jsonify({"error": "Listing not found."}), 404

    if target.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    remaining_listings = [item for item in listings if item.get("id") != listing_id]
    write_json("listings.json", remaining_listings)

    applications = read_json("applications.json")
    remaining_apps = [app for app in applications if app.get("listing_id") != listing_id]
    if len(remaining_apps) != len(applications):
        write_json("applications.json", remaining_apps)

    return jsonify({"message": "Listing deleted"}), 200
