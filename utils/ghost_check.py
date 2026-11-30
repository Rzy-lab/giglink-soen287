from datetime import datetime, timedelta, timezone
import math
from utils.file_store import read_json, write_json

RESPONSE_WINDOW_DAYS = 14


def parse_iso(ts: str) -> datetime:
    """Parse an ISO-8601 timestamp string into a timezone-aware UTC datetime."""
    parsed = datetime.fromisoformat(ts)
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def enforce_two_week_rule() -> list[dict]:
    """Expire open listings that exceed the 14-day accountability window and attach countdown metadata."""
    listings = read_json("listings.json")
    applications = read_json("applications.json")
    now_utc = datetime.now(timezone.utc)
    changed = False
    enriched_listings = []

    for listing in listings:
        listing_id = listing.get("id")
        pending_apps = []
        for app in applications:
            if app.get("listing_id") == listing_id and app.get("status") == "pending":
                pending_apps.append(app)

        pending_count = len(pending_apps)

        if pending_apps:
            oldest = parse_iso(pending_apps[0]["applied_at"])
            for app in pending_apps[1:]:
                candidate = parse_iso(app["applied_at"])
                if candidate < oldest:
                    oldest = candidate
            anchor = oldest
        else:
            anchor = parse_iso(listing["posted_at"])

        deadline = anchor + timedelta(days=RESPONSE_WINDOW_DAYS)
        seconds_left = (deadline - now_utc).total_seconds()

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

        item = dict(listing)
        item["days_remaining"] = days_remaining
        item["deadline_at"] = deadline.isoformat()
        item["pending_count"] = pending_count
        enriched_listings.append(item)

    if changed:
        write_json("listings.json", listings)

    return enriched_listings
