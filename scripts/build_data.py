#!/usr/bin/env python3
"""
Rebuilds data/data.json from scripts/recyclers_source.csv

HOW TO UPDATE THE DIRECTORY
1. Open scripts/recyclers_source.csv in Excel / Google Sheets / a text editor.
2. Keep the same column layout:
      S.No. | States | Name of Recyclers | What They Accept | Website/ Contact
   - Put a state name only on the FIRST row for that state (leave it blank
     on the rows that follow, same as the original sheet).
   - Put a recycler's name only on rows that introduce a NEW recycler.
     A row with a blank name but something in "Website/ Contact" is treated
     as an extra contact line for the recycler directly above it.
3. Save the file as CSV (keep the filename recyclers_source.csv).
4. Run:  python3 scripts/build_data.py
5. Commit + push data/data.json (and the CSV) to GitHub. Done — the live
   site reads data/data.json directly, no build step needed on GitHub Pages.
"""
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "scripts" / "recyclers_source.csv"
OUT_PATH = ROOT / "data" / "data.json"


def clean(s):
    return re.sub(r"\s+", " ", (s or "").strip())


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def parse_name(name):
    """Split '@handle (City)' into base name, instagram handle, location."""
    m = re.match(r"^(.*?)\s*\(([^)]+)\)\s*$", name)
    base, location = (m.group(1).strip(), m.group(2).strip()) if m else (name, "")
    handle = base[1:] if base.startswith("@") else None
    return base, handle, location


def parse_contact(contact):
    """Pull a website URL and a phone number out of the free-text contact field."""
    website = phone = None
    notes = []
    if not contact:
        return website, phone, notes
    for part in re.split(r"\s*\|\s*", contact):
        buf = []
        for token in part.split(" "):
            if re.match(r"^(https?://|www\.)", token):
                website = website or token
            elif re.match(r"^[0-9+][0-9\-\s]{7,}$", token):
                phone = phone or token
            else:
                buf.append(token)
        leftover = " ".join(buf).strip()
        if leftover:
            notes.append(leftover)
    return website, phone, notes


def main():
    with open(CSV_PATH, newline="", encoding="utf-8") as f:
        rows = list(csv.reader(f))

    # Locate the header row (contains "States" and "Name of Recyclers")
    start = 0
    for i, r in enumerate(rows):
        if "States" in r and "Name of Recyclers" in r:
            start = i + 1
            break

    states_order, states = [], {}
    current_state, current_entry = None, None

    for r in rows[start:]:
        r = r + [""] * (6 - len(r)) if len(r) < 6 else r
        _, _sno, state, name, accept, contact = r[:6]
        state, name, accept, contact = clean(state), clean(name), clean(accept), clean(contact)

        if not any([state, name, accept, contact]):
            continue

        if state:
            current_state = state
            if state not in states:
                states[state] = []
                states_order.append(state)

        if name:
            entry = {"name": name, "accepts": accept, "contact": contact}
            states[current_state].append(entry)
            current_entry = entry
        elif current_entry is not None:
            if contact:
                current_entry["contact"] = (
                    current_entry["contact"] + " | " + contact if current_entry["contact"] else contact
                )
            if accept:
                current_entry["accepts"] = (
                    current_entry["accepts"] + " | " + accept if current_entry["accepts"] else accept
                )

    records = []
    rid = 1
    for state in states_order:
        for e in states[state]:
            base, handle, location = parse_name(e["name"])
            website, phone, notes = parse_contact(e["contact"])
            records.append(
                {
                    "id": rid,
                    "state": state,
                    "state_slug": slugify(state),
                    "name": base,
                    "instagram": handle,
                    "location": location,
                    "accepts": e["accepts"],
                    "website": website,
                    "phone": phone,
                    "notes": " | ".join(notes),
                }
            )
            rid += 1

    states_meta = [
        {"name": s, "slug": slugify(s), "count": len(states[s])} for s in states_order
    ]

    out = {
        "generated_note": "Data compiled from a community-maintained list of plastic & dry-waste recyclers in India.",
        "states": states_meta,
        "recyclers": records,
    }

    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(records)} recyclers across {len(states_meta)} states to {OUT_PATH}")


if __name__ == "__main__":
    main()
