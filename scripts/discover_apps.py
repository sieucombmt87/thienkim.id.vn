"""Discover standalone apps for the App Center review list."""
import json
from pathlib import Path
import re


def discover(root):
    apps = root / "apps"
    modules = (root / "config/modules.js").read_text(encoding="utf-8")
    reserved = set(re.findall(r'\bkey:\s*"([^"]+)"', modules)) | {"giai-tri", "edu-lab", "create-video", "random-race"}
    suggestions = []
    for app in sorted(apps.iterdir()):
        if not app.is_dir() or app.is_symlink() or (hasattr(app, "is_junction") and app.is_junction()):
            continue
        if app.name in reserved or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", app.name):
            continue
        if (app / "index.html").is_file():
            suggestions.append(app.name)

    target = apps / "suggested-apps.json"
    content = json.dumps(suggestions, indent=2) + "\n"
    if not target.exists() or target.read_text(encoding="utf-8") != content:
        target.write_text(content, encoding="utf-8")


if __name__ == "__main__":
    discover(Path(__file__).resolve().parent.parent)
