# File role: Reads, writes, and searches our plain UTF-8 JSON files inside the `data/` folder.
import json
import os

# Custom constant `DATA_DIR`: builds the full folder path to `.../data` using Python's `os.path` commands.
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")


# Reads a JSON list from disk (returns an empty list `[]` if the file is missing or corrupted).
def read_json(filename: str) -> list:
    # `filename` = custom parameter (e.g. "listings.json"); `os.makedirs` = Python command to create folder if needed.
    os.makedirs(DATA_DIR, exist_ok=True)
    # `path` = custom var holding full file path; `f` = temporary file handle; `data` = parsed Python object.
    path = os.path.join(DATA_DIR, filename)
    try:
        # `open(...)` and `json.load(...)` are built-in Python commands to read UTF-8 text and parse JSON.
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return data
            return []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


# Saves a Python list back into `data/<filename>` formatted with 2-space indentation.
def write_json(filename: str, data: list) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    # `path` = custom var for target file path; `json.dump(...)` = Python command that writes JSON to `f`.
    path = os.path.join(DATA_DIR, filename)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


# Searches a list of dicts and returns the first dict whose `"id"` matches `record_id` (or `None`).
def find_by_id(records: list, record_id: str):
    # `records` & `record_id` = custom inputs; `item` = placeholder loop var for each dict in the list.
    for item in records:
        # `.get("id")` is Python's safe dict lookup command (returns None instead of crashing if key is missing).
        if item.get("id") == record_id:
            return item
    return None
