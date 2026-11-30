# File role: Enforces GigLink's core 14-day employer response rule and computes countdown days remaining.
from datetime import datetime, timedelta, timezone
import math
from utils.file_store import read_json, write_json

# Custom constant `RESPONSE_WINDOW_DAYS`: number of days an employer has to respond before auto-removal.
RESPONSE_WINDOW_DAYS = 14


# Helper: converts an ISO date string (e.g. "2026-11-20T14:00:00+00:00") into a UTC `datetime` object.
def parse_iso(ts: str) -> datetime:
    # `ts` = custom input string; `parsed` = custom datetime var; `datetime.fromisoformat` = Python date parser.
    parsed = datetime.fromisoformat(ts)
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


# Checks all open listings, marks any >14-day unanswered ones `"expired"`, and returns listings with countdown info.
def enforce_two_week_rule() -> list[dict]:
    # Custom vars: `listings` & `applications` (JSON lists), `now_utc` (current UTC time),
    # `changed` (bool tracking if any listing expired so we save to disk), `enriched_listings` (output list).
    listings = read_json("listings.json")
    applications = read_json("applications.json")
    now_utc = datetime.now(timezone.utc)
    changed = False
    enriched_listings = []

    # Loop through each `listing` dict (placeholder loop var) in `listings`:
    for listing in listings:
        # Custom vars: `listing_id` (current ID), `pending_apps` (unanswered apps for this listing).
        listing_id = listing.get("id")
        pending_apps = []
        for app in applications:
            if app.get("listing_id") == listing_id and app.get("status") == "pending":
                pending_apps.append(app)

        pending_count = len(pending_apps)

        # Pick `anchor` start time: earliest pending application date, OR `posted_at` if 0 pending apps exist.
        if pending_apps:
            # Custom vars: `oldest` & `candidate` are `datetime` objects compared in a plain loop.
            oldest = parse_iso(pending_apps[0]["applied_at"])
            for app in pending_apps[1:]:
                candidate = parse_iso(app["applied_at"])
                if candidate < oldest:
                    oldest = candidate
            anchor = oldest
        else:
            anchor = parse_iso(listing["posted_at"])

        # Custom vars: `deadline` (anchor + 14 days via Python `timedelta`), `seconds_left` (time remaining).
        deadline = anchor + timedelta(days=RESPONSE_WINDOW_DAYS)
        seconds_left = (deadline - now_utc).total_seconds()

        # Flip open listings to `"expired"` when time runs out; otherwise round remaining days up with `math.ceil`.
        if listing.get("status") == "open":
            if seconds_left <= 0:
                listing["status"] = "expired"
                listing["expired_reason"] = "Auto-removed: no employer response within 14 days"
                changed = True
                days_remaining = 0
            else:
                days_remaining = max(0, math.ceil(seconds_left / 86400))
        else:
            days_remaining = 0

        # Custom var `item`: shallow copy (`dict(...)`) so computed badge fields aren't permanently written to disk.
        item = dict(listing)
        item["days_remaining"] = days_remaining
        item["deadline_at"] = deadline.isoformat()
        item["pending_count"] = pending_count
        enriched_listings.append(item)

    # Only rewrite `listings.json` if at least one open listing transitioned to `"expired"`.
    if changed:
        write_json("listings.json", listings)

    return enriched_listings
