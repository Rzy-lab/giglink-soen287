from datetime import datetime, timedelta, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import employer_required
from utils.file_store import find_by_id, read_json, write_json
from utils.ghost_check import RESPONSE_WINDOW_DAYS, enforce_two_week_rule
from utils.validators import validate_category_for_type, validate_listing

listings_bp = Blueprint("listings", __name__, url_prefix="/api/listings")


def _get_posted_at(item: dict) -> str:
    return item.get("posted_at", "")


@listings_bp.get("")
def list_open_listings():
    all_listings = enforce_two_week_rule()
    open_listings = []
    for lst in all_listings:
        if lst.get("status") == "open":
            open_listings.append(lst)
    open_listings.sort(key=_get_posted_at, reverse=True)
    return jsonify({"listings": open_listings}), 200


@listings_bp.get("/mine")
@employer_required
def list_my_listings():
    user = session["user"]
    all_listings = enforce_two_week_rule()
    mine = []
    for lst in all_listings:
        if lst.get("employer_id") == user["id"]:
            mine.append(lst)
    mine.sort(key=_get_posted_at, reverse=True)
    return jsonify({"listings": mine}), 200


@listings_bp.post("")
@employer_required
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
@employer_required
def update_listing(listing_id: str):
    user = session["user"]
    enforce_two_week_rule()

    listings = read_json("listings.json")
    target = find_by_id(listings, listing_id)
    if not target:
        return jsonify({"error": "Listing not found."}), 404

    if target.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    if target.get("status") == "expired":
        return jsonify({"error": "Expired listings cannot be edited or re-opened."}), 400

    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_listing(data, is_update=True)
        effective_type = cleaned.get("listing_type", target.get("listing_type"))
        effective_category = cleaned.get("category", target.get("category"))
        validate_category_for_type(effective_type, effective_category)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    target.update(cleaned)
    write_json("listings.json", listings)

    refreshed = enforce_two_week_rule()
    updated_view = find_by_id(refreshed, listing_id) or dict(target)
    return jsonify({"listing": updated_view}), 200


@listings_bp.delete("/<listing_id>")
@employer_required
def delete_listing(listing_id: str):
    user = session["user"]
    listings = read_json("listings.json")

    target = find_by_id(listings, listing_id)
    if not target:
        return jsonify({"error": "Listing not found."}), 404

    if target.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    remaining_listings = []
    for item in listings:
        if item.get("id") != listing_id:
            remaining_listings.append(item)
    write_json("listings.json", remaining_listings)

    applications = read_json("applications.json")
    remaining_apps = []
    for app in applications:
        if app.get("listing_id") != listing_id:
            remaining_apps.append(app)
    if len(remaining_apps) != len(applications):
        write_json("applications.json", remaining_apps)

    return jsonify({"message": "Listing deleted"}), 200
