#!/usr/bin/env python3
"""Build a portable HTML contact sheet and a selection notes template."""

import argparse
import base64
import html
import io
import json
from dataclasses import dataclass
from pathlib import Path

from clean_sprite import load_image, silhouette

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tif", ".tiff"}

PAGE = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <style>
    * {{ box-sizing: border-box; }}
    body {{ margin: 0 auto; padding: 2rem clamp(1rem, 4vw, 3rem); max-width: 100rem;
            background: #f2f1ee; color: #202523; font: 1rem/1.5 system-ui, sans-serif; }}
    h1 {{ margin: 0 0 .5rem; font-size: clamp(1.75rem, 4vw, 2.75rem); }}
    h2 {{ margin: 2rem 0 .75rem; font-size: 1.25rem; }}
    a {{ color: #205b54; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
             gap: 1rem; margin-top: 1rem; }}
    .strip {{ display: flex; flex-wrap: wrap; gap: .75rem; }}
    .strip figure {{ width: 8rem; }}
    figure {{ margin: 0; min-width: 0; border: 1px solid #cfcec7; background: #fff; }}
    img {{ display: block; width: 100%; height: 12rem; padding: .75rem; object-fit: contain;
           background: repeating-conic-gradient(#fafafa 0% 25%, #ececea 0% 50%) 0 0 / 1rem 1rem; }}
    .strip img {{ height: 7rem; background: #fff; }}
    figcaption {{ padding: .5rem .75rem; overflow-wrap: anywhere; border-top: 1px solid #cfcec7; }}
  </style>
</head>
<body>
  <main>
    <h1>{title}</h1>
    <a download="selected.yaml" href="{notes_url}">Download selection template</a>
    <div class="grid">{candidates}
    </div>{silhouettes}
  </main>
</body>
</html>
"""


@dataclass(frozen=True)
class Candidate:
    identifier: str
    image: Path
    silhouette: Path | None = None


def read_candidates(source):
    if source.is_dir():
        paths = sorted(
            (path for path in source.iterdir() if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS),
            key=lambda path: (path.name.casefold(), path.name),
        )
        return "Art contact sheet", [Candidate(path.name, path) for path in paths]

    spec = json.loads(source.read_text(encoding="utf-8"))
    title = "Art contact sheet"
    if isinstance(spec, dict):
        title = spec.get("title", title)
        spec = spec.get("candidates")
    if not isinstance(title, str) or not title.strip():
        raise ValueError("contact sheet title must be a nonempty string")
    if not isinstance(spec, list):
        raise ValueError("spec must contain a JSON array of candidates")

    candidates = []
    seen = set()
    for index, entry in enumerate(spec, start=1):
        if not isinstance(entry, dict) or not isinstance(entry.get("image"), str) or not entry["image"]:
            raise ValueError(f"candidate {index} needs an image path")
        image = source.parent / entry["image"]
        identifier = entry.get("id", image.stem)
        if not isinstance(identifier, str) or not identifier.strip() or identifier in seen:
            raise ValueError(f"candidate {index} needs a unique, nonempty id")
        seen.add(identifier)
        mask = entry.get("silhouette")
        if mask is not None and (not isinstance(mask, str) or not mask):
            raise ValueError(f"candidate {identifier!r} needs a silhouette path")
        candidates.append(Candidate(identifier, image, source.parent / mask if mask else None))
    return title, candidates


def data_url(content, media_type):
    return f"data:{media_type};base64,{base64.b64encode(content).decode('ascii')}"


def figure(image, identifier, is_silhouette=False):
    encoded = io.BytesIO()
    image.save(encoded, format="PNG")
    url = data_url(encoded.getvalue(), "image/png")
    label = html.escape(identifier)
    alt = f"Silhouette of {label}" if is_silhouette else label
    return f'\n      <figure><img src="{url}" alt="{alt}"><figcaption>{label}</figcaption></figure>'


def selection_template(candidates):
    entries = ['selected: null', 'notes: ""', 'candidates:']
    for candidate in candidates:
        # JSON string quoting also works for YAML double-quoted strings.
        entries.extend((f"  - id: {json.dumps(candidate.identifier, ensure_ascii=False)}", '    notes: ""'))
    return "\n".join(entries) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="image directory or JSON spec")
    parser.add_argument("output", type=Path, help="standalone HTML file")
    parser.add_argument("--silhouettes", action="store_true", help="include a silhouette strip")
    args = parser.parse_args()

    try:
        title, candidates = read_candidates(args.source)
        if not candidates:
            raise ValueError("no candidate images found")
        notes_path = args.output.with_name("selected.yaml")
        source_paths = {args.source.resolve()}
        for candidate in candidates:
            source_paths.add(candidate.image.resolve())
            if candidate.silhouette:
                source_paths.add(candidate.silhouette.resolve())
        if args.output.resolve() == notes_path.resolve() or args.output.resolve() in source_paths:
            raise ValueError("HTML output must have a different path from its inputs and selected.yaml")

        show_silhouettes = args.silhouettes or any(candidate.silhouette for candidate in candidates)
        figures = []
        masks = []
        for candidate in candidates:
            image = load_image(candidate.image)
            figures.append(figure(image, candidate.identifier))
            if show_silhouettes:
                mask = load_image(candidate.silhouette) if candidate.silhouette else silhouette(image)
                masks.append(figure(mask, candidate.identifier, is_silhouette=True))

        strip = ""
        if masks:
            strip = '\n    <h2>Silhouettes</h2>\n    <div class="strip">' + "".join(masks) + '\n    </div>'
        template = selection_template(candidates)
        page = PAGE.format(
            title=html.escape(title),
            candidates="".join(figures),
            silhouettes=strip,
            notes_url=data_url(template.encode("utf-8"), "text/yaml;charset=utf-8"),
        )
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(page, encoding="utf-8")
        try:
            with notes_path.open("x", encoding="utf-8") as notes:
                notes.write(template)
        except FileExistsError:
            pass
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
