import json
import os

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")


def read_json(filename: str) -> list:
    """Read a UTF-8 JSON array file from data/, returning [] if missing or invalid."""
    os.makedirs(DATA_DIR, exist_ok=True)
    path = os.path.join(DATA_DIR, filename)
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return data
            return []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def write_json(filename: str, data: list) -> None:
    """Write a list of records to data/<filename> formatted as UTF-8 JSON."""
    os.makedirs(DATA_DIR, exist_ok=True)
    path = os.path.join(DATA_DIR, filename)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def find_by_id(records: list, record_id: str):
    """Return the first dict in records whose 'id' matches record_id, or None."""
    for item in records:
        if item.get("id") == record_id:
            return item
    return None
