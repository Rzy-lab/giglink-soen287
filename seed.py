# File role: Standalone script (`python seed.py`) that resets `data/*.json` with realistic Concordia demo records.
from datetime import datetime, timedelta, timezone
from utils.auth_helpers import hash_password
from utils.file_store import write_json


# Builds fresh demo users, listings, and applications anchored to today's UTC clock so countdowns always work live.
def seed() -> None:
    # Custom var `now`: current UTC time via Python's `datetime.now(timezone.utc)`; `timedelta` shifts dates backward.
    now = datetime.now(timezone.utc)

    # Custom list `users`: 2 employers and 2 student seekers (all passwords hashed via `hash_password`).
    users = [
        {
            "id": "usr_emp_1",
            "name": "Concordia Student Events",
            "email": "events@concordia.ca",
            "password_hash": hash_password("Concordia287!"),
            "role": "employer",
            "created_at": (now - timedelta(days=30)).isoformat(),
        },
        {
            "id": "usr_emp_2",
            "name": "Montreal Weekend Movers",
            "email": "jobs@mtlmovers.ca",
            "password_hash": hash_password("Movers287!"),
            "role": "employer",
            "created_at": (now - timedelta(days=25)).isoformat(),
        },
        {
            "id": "usr_seek_1",
            "name": "Alex Tremblay",
            "email": "alex@concordia.ca",
            "password_hash": hash_password("Student287!"),
            "role": "seeker",
            "created_at": (now - timedelta(days=20)).isoformat(),
        },
        {
            "id": "usr_seek_2",
            "name": "Maya Patel",
            "email": "maya@concordia.ca",
            "password_hash": hash_password("Student287!"),
            "role": "seeker",
            "created_at": (now - timedelta(days=18)).isoformat(),
        },
    ]

    # Custom list `listings`: 6 positions (`lst_102` = 1 day left warning; `lst_103` = >14 days old, auto-expires!).
    listings = [
        {
            "id": "lst_101",
            "employer_id": "usr_emp_1",
            "employer_name": "Concordia Student Events",
            "title": "Hall Building Event Setup Crew",
            "description": "Help set up tables, welcome booths, and directional signage in the Hall Building atrium for student club day.",
            "listing_type": "gig",
            "category": "One-Time Gig",
            "pay": "$22/hr",
            "location": "SGW Campus (Hall Building)",
            "student_friendly": True,
            "is_partner": True,
            "status": "open",
            "expired_reason": None,
            "posted_at": (now - timedelta(days=2)).isoformat(),
        },
        {
            "id": "lst_102",
            "employer_id": "usr_emp_1",
            "employer_name": "Concordia Student Events",
            "title": "Library Desk Student Assistant",
            "description": "Assist students with study room check-ins, reserve book returns, and evening desk inquiries at Webster Library.",
            "listing_type": "job",
            "category": "Part-Time",
            "pay": "$18/hr",
            "location": "SGW Campus (Webster Library)",
            "student_friendly": True,
            "is_partner": True,
            "status": "open",
            "expired_reason": None,
            "posted_at": (now - timedelta(days=13, hours=4)).isoformat(),
        },
        {
            "id": "lst_103",
            "employer_id": "usr_emp_1",
            "employer_name": "Concordia Student Events",
            "title": "Campus IT Helpdesk Support",
            "description": "Provide walk-in technical support for campus Wi-Fi, classroom projectors, and student account resets.",
            "listing_type": "job",
            "category": "Full-Time",
            "pay": "$25/hr",
            "location": "SGW Campus (EV Building)",
            "student_friendly": False,
            "is_partner": True,
            "status": "open",
            "expired_reason": None,
            "posted_at": (now - timedelta(days=16)).isoformat(),
        },
        {
            "id": "lst_104",
            "employer_id": "usr_emp_2",
            "employer_name": "Montreal Weekend Movers",
            "title": "Saturday Apartment Moving Helper",
            "description": "Assist a two-person crew carrying boxes and light furniture for student apartment moves near McGill and Concordia.",
            "listing_type": "gig",
            "category": "One-Time Gig",
            "pay": "$140 flat",
            "location": "Plateau Mont-Royal",
            "student_friendly": True,
            "is_partner": False,
            "status": "open",
            "expired_reason": None,
            "posted_at": (now - timedelta(days=3)).isoformat(),
        },
        {
            "id": "lst_105",
            "employer_id": "usr_emp_2",
            "employer_name": "Montreal Weekend Movers",
            "title": "Weekend Delivery Van Assistant",
            "description": "Help load, organize, and unload small local furniture deliveries on Saturdays and Sundays with flexible shifts.",
            "listing_type": "job",
            "category": "Casual",
            "pay": "$20/hr",
            "location": "Downtown Montreal",
            "student_friendly": True,
            "is_partner": False,
            "status": "open",
            "expired_reason": None,
            "posted_at": (now - timedelta(days=4)).isoformat(),
        },
        {
            "id": "lst_106",
            "employer_id": "usr_emp_2",
            "employer_name": "Montreal Weekend Movers",
            "title": "Warehouse Dispatch Coordinator",
            "description": "Coordinate daily truck schedules, confirm customer time windows, and track moving equipment inventory.",
            "listing_type": "job",
            "category": "Full-Time",
            "pay": "$26/hr",
            "location": "Saint-Laurent",
            "student_friendly": False,
            "is_partner": False,
            "status": "open",
            "expired_reason": None,
            "posted_at": (now - timedelta(days=5)).isoformat(),
        },
    ]

    # Custom list `applications`: 4 sample applications (`app_202` = 13d+2h pending; `app_203` = 15d pending).
    applications = [
        {
            "id": "app_201",
            "listing_id": "lst_101",
            "seeker_id": "usr_seek_1",
            "seeker_name": "Alex Tremblay",
            "contact_email": "alex@concordia.ca",
            "availability": "Weekdays after 2 PM and weekends",
            "pitch": "Second-year SOEN student with campus event setup and club fair experience.",
            "status": "pending",
            "applied_at": (now - timedelta(days=1)).isoformat(),
            "responded_at": None,
        },
        {
            "id": "app_202",
            "listing_id": "lst_102",
            "seeker_id": "usr_seek_2",
            "seeker_name": "Maya Patel",
            "contact_email": "maya@concordia.ca",
            "availability": "Mon/Wed/Fri mornings and Sunday afternoons",
            "pitch": "Detail-oriented Concordia student familiar with Webster Library study room systems.",
            "status": "pending",
            "applied_at": (now - timedelta(days=13, hours=2)).isoformat(),
            "responded_at": None,
        },
        {
            "id": "app_203",
            "listing_id": "lst_103",
            "seeker_id": "usr_seek_1",
            "seeker_name": "Alex Tremblay",
            "contact_email": "alex@concordia.ca",
            "availability": "Full-time weekdays 9 AM to 5 PM",
            "pitch": "Experienced troubleshooting Windows, macOS, and campus network connectivity for students.",
            "status": "pending",
            "applied_at": (now - timedelta(days=15)).isoformat(),
            "responded_at": None,
        },
        {
            "id": "app_204",
            "listing_id": "lst_104",
            "seeker_id": "usr_seek_2",
            "seeker_name": "Maya Patel",
            "contact_email": "maya@concordia.ca",
            "availability": "All day Saturday starting 8 AM",
            "pitch": "Reliable, punctual, and experienced helping classmates move apartments in Plateau.",
            "status": "interview",
            "applied_at": (now - timedelta(days=2)).isoformat(),
            "responded_at": (now - timedelta(days=1)).isoformat(),
        },
    ]

    # Save all three lists into `data/users.json`, `data/listings.json`, and `data/applications.json`.
    write_json("users.json", users)
    write_json("listings.json", listings)
    write_json("applications.json", applications)
    print(f"Seeded {len(users)} users, {len(listings)} listings, and {len(applications)} applications.")


if __name__ == "__main__":
    seed()
