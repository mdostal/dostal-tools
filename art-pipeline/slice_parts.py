#!/usr/bin/env python3
"""Clean and slice a character sheet into PNG parts and a rig-skin manifest."""

import argparse
import json
import math
import re
from pathlib import Path

import numpy as np
from PIL import Image

from clean_sprite import (
    add_background_options,
    background_colors,
    clean_background,
    connected_components,
    load_image,
    nonnegative_int,
    trim_pad,
    validate_background_options,
)


def read_manifest(path, size):
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list) or not data:
        raise ValueError("manifest must be a nonempty JSON array")
    width, height = size
    seen = set()
    for index, part in enumerate(data, start=1):
        identifier = part.get("id") if isinstance(part, dict) else None
        if not isinstance(identifier, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", identifier):
            raise ValueError(f"part {index} needs an id made of letters, digits, underscores or hyphens")
        if identifier.casefold() in seen:
            raise ValueError(f"duplicate part id {identifier!r}")
        seen.add(identifier.casefold())

        bbox = part.get("bbox")
        if not isinstance(bbox, list) or len(bbox) != 4 or any(type(coord) is not int for coord in bbox):
            raise ValueError(f"part {identifier!r} needs a four-integer bbox")
        left, top, right, bottom = bbox
        if not (0 <= left < right <= width and 0 <= top < bottom <= height):
            raise ValueError(f"part {identifier!r} has a bbox outside the sheet or with zero area")

        pivot = (part.get("ox"), part.get("oy"))
        if any(type(coord) not in (int, float) or not math.isfinite(coord) for coord in pivot):
            raise ValueError(f"part {identifier!r} needs finite numeric ox and oy pivots")
        yield identifier, bbox, pivot


def manifest_parts(sheet, manifest, colors, args):
    for identifier, bbox, pivot in read_manifest(manifest, sheet.size):
        image = clean_background(sheet.crop(bbox), colors, args.tolerance, args.feather)
        yield identifier, image, pivot


def auto_parts(sheet, colors, args):
    cleaned = clean_background(sheet, colors, args.tolerance, args.feather)
    labels, components = connected_components(np.asarray(cleaned.getchannel("A")))
    for component in components:
        left, top, right, bottom = component.bbox
        pixels = np.array(cleaned.crop(component.bbox))
        pixels[labels[top:bottom, left:right] != component.label] = 0
        image = Image.fromarray(pixels)
        yield f"part-{component.label:02d}", image, (image.width / 2, image.height / 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("--manifest", type=Path, help="JSON array of part ids, boxes and pixel pivots")
    add_background_options(parser)
    parser.add_argument("--pad", type=nonnegative_int, default=2, metavar="PIXELS", help="padding (default: 2)")
    parser.add_argument("--extrude", action="store_true", help="extend edge RGB into transparent padding")
    args = parser.parse_args()
    validate_background_options(parser, args)

    try:
        sheet = load_image(args.input)
        colors = background_colors(sheet, args.bg, args.tolerance)
        if args.manifest:
            parts = manifest_parts(sheet, args.manifest, colors, args)
        else:
            parts = auto_parts(sheet, colors, args)

        source_paths = {path.resolve() for path in (args.input, args.manifest) if path}
        rig_path = args.output_dir / "rig-skin.json"
        outputs = []
        entries = []
        for identifier, image, (ox, oy) in parts:
            if not image.getchannel("A").getbbox():
                raise ValueError(f"part {identifier!r} has no visible pixels")
            image, (left, top) = trim_pad(image, trim=True, pad=args.pad, extrude=args.extrude)
            output = args.output_dir / f"{identifier}.png"
            outputs.append((output, image))
            entries.append({
                "id": identifier,
                "image": output.name,
                "width": image.width,
                "height": image.height,
                "ox": (ox - left + args.pad) / image.width,
                "oy": (oy - top + args.pad) / image.height,
            })
        if not entries:
            raise ValueError("no visible parts found")
        if rig_path.resolve() in source_paths or any(path.resolve() in source_paths for path, _ in outputs):
            raise ValueError("part outputs must have different paths from the input and manifest")

        args.output_dir.mkdir(parents=True, exist_ok=True)
        for path, image in outputs:
            image.save(path, format="PNG")
        rig = {"width": sheet.width, "height": sheet.height, "parts": entries}
        rig_path.write_text(json.dumps(rig, indent=2) + "\n", encoding="utf-8")
    except (OSError, ValueError, OverflowError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
