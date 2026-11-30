# File role: Listings API Blueprint (`/api/listings`) — public board feed + employer CRUD with 403 ownership isolation.
from datetime import datetime, timedelta, timezone
import uuid
from flask import Blueprint, jsonify, request, session
from utils.auth_helpers import employer_required
from utils.file_store import find_by_id, read_json, write_json
from utils.ghost_check import RESPONSE_WINDOW_DAYS, enforce_two_week_rule
from utils.validators import validate_category_for_type, validate_listing

# `listings_bp` = custom Blueprint var mounting all routes below under `/api/listings`.
listings_bp = Blueprint("listings", __name__, url_prefix="/api/listings")


# Sort helper: returns a listing's `"posted_at"` timestamp string so `.sort(key=_get_posted_at)` orders newest first.
def _get_posted_at(item: dict) -> str:
    return item.get("posted_at", "")


# GET `/api/listings` (Public): runs 14-day check and returns ONLY `"open"` listings (no login required).
@listings_bp.get("")
def list_open_listings():
    # Custom vars: `all_listings` (all listings after expiration check), `open_listings` (filtered list), `lst` (loop var).
    all_listings = enforce_two_week_rule()
    open_listings = []
    for lst in all_listings:
        if lst.get("status") == "open":
            open_listings.append(lst)
    open_listings.sort(key=_get_posted_at, reverse=True)
    return jsonify({"listings": open_listings}), 200


# GET `/api/listings/mine` (Employer only): returns ONLY listings owned by the logged-in employer (`open`, `closed`, `expired`).
@listings_bp.get("/mine")
@employer_required
def list_my_listings():
    # Custom vars: `user` (logged-in employer from Flask `session`), `mine` (employer's own listings), `lst` (loop var).
    user = session["user"]
    all_listings = enforce_two_week_rule()
    mine = []
    for lst in all_listings:
        if lst.get("employer_id") == user["id"]:
            mine.append(lst)
    mine.sort(key=_get_posted_at, reverse=True)
    return jsonify({"listings": mine}), 200


# POST `/api/listings` (Employer only): validates form fields and creates a new open listing tied to `user["id"]`.
@listings_bp.post("")
@employer_required
def create_listing():
    # Custom vars: `user` (session employer), `data` (raw JSON), `cleaned` (validated fields), `now_utc` (current time).
    user = session["user"]
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_listing(data, is_update=False)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    now_utc = datetime.now(timezone.utc)
    # Custom var `new_listing`: forces `employer_id` from session (prevents spoofing) and `is_partner = False`.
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

    # Custom var `response_item`: copy of `new_listing` with initial 14-day countdown metadata attached for the UI.
    response_item = dict(new_listing)
    response_item["days_remaining"] = RESPONSE_WINDOW_DAYS
    response_item["deadline_at"] = (now_utc + timedelta(days=RESPONSE_WINDOW_DAYS)).isoformat()
    response_item["pending_count"] = 0
    return jsonify({"listing": response_item}), 201


# PUT `/api/listings/<listing_id>` (Employer only): edits or closes/re-opens a listing after verifying 403 ownership.
@listings_bp.put("/<listing_id>")
@employer_required
def update_listing(listing_id: str):
    # `listing_id` = URL parameter from Flask; `target` = custom var holding the matching dict in `listings.json`.
    user = session["user"]
    enforce_two_week_rule()

    listings = read_json("listings.json")
    target = find_by_id(listings, listing_id)
    if not target:
        return jsonify({"error": "Listing not found."}), 404

    # Security check (IDOR defense): block Employer B from modifying Employer A's listing.
    if target.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    # Accountability rule: once auto-removed (`expired`), a listing cannot be edited or manually re-opened.
    if target.get("status") == "expired":
        return jsonify({"error": "Expired listings cannot be edited or re-opened."}), 400

    # Custom vars: `cleaned` (validated updates), `effective_type` & `effective_category` (merged type + category).
    data = request.get_json(silent=True) or {}
    try:
        cleaned = validate_listing(data, is_update=True)
        effective_type = cleaned.get("listing_type", target.get("listing_type"))
        effective_category = cleaned.get("category", target.get("category"))
        validate_category_for_type(effective_type, effective_category)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400

    # `.update(cleaned)` = built-in Python dict method that overwrites matching keys in `target`.
    target.update(cleaned)
    write_json("listings.json", listings)

    refreshed = enforce_two_week_rule()
    updated_view = find_by_id(refreshed, listing_id) or dict(target)
    return jsonify({"listing": updated_view}), 200


# DELETE `/api/listings/<listing_id>` (Employer only): deletes an employer's own listing and cleans up its applications.
@listings_bp.delete("/<listing_id>")
@employer_required
def delete_listing(listing_id: str):
    user = session["user"]
    listings = read_json("listings.json")

    target = find_by_id(listings, listing_id)
    if not target:
        return jsonify({"error": "Listing not found."}), 404

    # Security check (IDOR defense): verify logged-in employer owns this listing before deleting.
    if target.get("employer_id") != user["id"]:
        return jsonify({"error": "Forbidden: not your listing."}), 403

    # Custom vars: `remaining_listings` & `remaining_apps` keep all records except the deleted `listing_id`.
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
