"""Refresh the public IIITDM Jabalpur faculty directory and optimized portraits."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import re
from time import sleep
from urllib.parse import quote, unquote, urljoin, urlsplit
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "http://faculty.iiitdmj.ac.in/"
DEPARTMENTS = {
    "section-2": ("cse", "Computer Science & Engineering"),
    "section-3": ("design", "Design"),
    "section-4": ("ece", "Electronics & Communication Engineering"),
    "section-5": ("me", "Mechanical Engineering"),
    "section-6": ("sciences", "Natural Sciences"),
    "section-7": ("arts", "Liberal Arts"),
}


def fetch(url):
    url = quote(url, safe=":/?#[]@!$&'()*+,;=%")
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "Profinder directory importer/1.0"}), timeout=25) as response:
                return response.read()
        except OSError as error:
            if attempt == 2 or getattr(error, "code", 500) < 500:
                raise
            sleep(attempt + 1)


def get_text(node):
    return " ".join(node.get_text(" ", strip=True).split()) if node else ""


def web_link(value, base=SOURCE):
    if not value or value.startswith("#"):
        return None
    url = urljoin(base, value.strip())
    return url if urlsplit(url).scheme in {"http", "https"} else None


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def read_directory(html):
    soup = BeautifulSoup(html, "html.parser")
    faculty = {}
    for section in soup.select("#tabs > .content > section"):
        department = DEPARTMENTS.get(section.get("id"))
        for card in section.select("div.col-md-4 > div.box_style_1"):
            name = get_text(card.h4)
            if not name:
                continue
            key = slug(name)
            if key not in faculty:
                paragraphs = [get_text(p) for p in card.find_all("p", recursive=False) if not p.img]
                faculty[key] = {
                    "id": key,
                    "name": name,
                    "department": paragraphs[0] if paragraphs else "",
                    "departments": [],
                    "title": get_text(card.small),
                    "interests": paragraphs[1] if len(paragraphs) > 1 else "",
                    "profileUrl": web_link(card.a.get("href")) if card.a else None,
                    "imageSource": web_link(card.img.get("src")) if card.img else None,
                    "image": None,
                }
            if department and department[0] not in faculty[key]["departments"]:
                faculty[key]["departments"].append(department[0])

    for person in faculty.values():
        if person["departments"]:
            continue
        label = person["department"].lower()
        for words, department in [("computer", "cse"), ("design", "design"), ("electronics", "ece"),
                                  ("mechanical", "me"), ("physics", "sciences"), ("mathematics", "sciences"),
                                  ("natural science", "sciences"), ("english", "arts"), ("liberal", "arts")]:
            if words in label:
                person["departments"].append(department)
    if not faculty:
        raise ValueError("No faculty entries found. Check whether the source directory changed.")
    return sorted(faculty.values(), key=lambda person: slug(re.sub(r"^(Dr\.?|Prof\.?)\s+", "", person["name"], flags=re.I)))


def public_profile(url):
    soup = BeautifulSoup(fetch(url), "html.parser")
    tabs = soup.select("#tabs > .content > section")
    if not tabs:
        raise ValueError("The page did not contain a faculty profile")
    sidebar = {}
    for row in soup.select("aside li"):
        value = row.find("strong")
        if not value:
            continue
        label = get_text(row).removesuffix(get_text(value)).strip()
        link = web_link(row.a.get("href"), url) if row.a else None
        field = link or get_text(value)
        if label and field and (not row.a or link):
            sidebar[label] = field

    sections = []
    for tab in tabs:
        nav = soup.select_one(f'#tabs > nav a[href="#{tab.get("id")}"]')
        name = get_text(nav) or get_text(tab.h3)
        if name == "Contact":
            # The sidebar carries contact fields. Supplement it with published social links.
            for paragraph in tab.select(".wrapper_indent p"):
                value = get_text(paragraph)
                if value.startswith(("http://", "https://")):
                    sidebar["LinkedIn" if "linkedin.com" in value else "Social link"] = value
            continue
        if name == "Gallery":
            links = [web_link(a.get("href"), url) for a in tab.select(".magnific-gallery a")]
            if gallery := list(dict.fromkeys(link for link in links if link)):
                sections.append({"name": name, "links": gallery})
            continue
        intro = [get_text(p) for p in tab.select(".indent_title_in p")]
        entries = []
        for panel in tab.select(".panel"):
            heading = get_text(panel.select_one(".panel-title"))
            body = panel.select_one(".panel-body")
            content = get_text(body)
            if not content:
                continue
            items = [get_text(item) for item in body.select("li") if not item.find_parent("li")]
            links = [{"label": get_text(a), "url": link} for a in body.select("a[href]")
                     if (link := web_link(a.get("href"), url))]
            entries.append({"heading": heading, "items": [item for item in items if item] or [content], "links": links})
        if not entries and name in {"Courses", "Research"}:
            body = tab.select_one(".wrapper_indent")
            if content := get_text(body):
                entries.append({"heading": name, "items": [content], "links": []})
        intro = [value for value in intro if value]
        if intro or entries:
            sections.append({"name": name, "intro": intro, "entries": entries})
    return {"contact": sidebar, "sections": sections}


def enrich(person, portraits):
    photo = portraits / f'{person["id"]}.webp'
    if person["imageSource"]:
        try:
            with Image.open(BytesIO(fetch(person["imageSource"]))) as image:
                image = ImageOps.exif_transpose(image).convert("RGB")
                image.thumbnail((600, 720), Image.Resampling.LANCZOS)
                pending = photo.with_suffix(".tmp")
                image.save(pending, "WEBP", quality=85)
                pending.replace(photo)
        except (OSError, ValueError) as error:
            print(f'Portrait unavailable for {person["name"]}: {error}', flush=True)
    if photo.is_file():
        person["image"] = f"/faculty/{photo.name}"

    url = person["profileUrl"]
    if url and urlsplit(url).hostname == urlsplit(SOURCE).hostname:
        try:
            person["details"] = public_profile(url)
        except (OSError, ValueError) as error:
            print(f'Profile unavailable for {person["name"]}: {error}', flush=True)
    return person


def write_json(path, data):
    pending = path.with_suffix(".tmp")
    pending.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    pending.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory-html", type=Path, help="Use a saved copy of the directory index")
    args = parser.parse_args()
    html = args.directory_html.read_bytes() if args.directory_html else fetch(SOURCE)
    faculty = read_directory(html)
    portraits = ROOT / "public" / "faculty"
    portraits.mkdir(parents=True, exist_ok=True)
    data = ROOT / "data"
    data.mkdir(exist_ok=True)
    print(f"Importing {len(faculty)} directory entries", flush=True)
    with ThreadPoolExecutor(max_workers=5) as pool:
        faculty = list(pool.map(lambda person: enrich(person, portraits), faculty))
    details = {person["id"]: person.pop("details") for person in faculty if "details" in person}
    write_json(data / "faculty.json", {
        "source": SOURCE,
        "departments": [{"id": key, "name": name} for key, name in DEPARTMENTS.values()],
        "faculty": faculty,
    })
    write_json(data / "faculty-details.json", details)
    print(f"Imported {len(faculty)} faculty, {sum(bool(person['image']) for person in faculty)} portraits and {len(details)} detailed profiles.")


if __name__ == "__main__":
    main()
