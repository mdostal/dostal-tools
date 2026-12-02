#!/usr/bin/env python3
"""Remove a border-connected background and prepare an RGBA sprite."""

import argparse
import math
import re
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def load_image(path):
    with Image.open(path) as source:
        return source.convert("RGBA")


def hex_color(value):
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
        raise argparse.ArgumentTypeError("expected a color in #RRGGBB format")
    return tuple(int(value[start:start + 2], 16) for start in (1, 3, 5))


def nonnegative_int(value):
    number = int(value)
    if number < 0:
        raise argparse.ArgumentTypeError("expected a nonnegative integer")
    return number


def size_limit(value):
    match = re.fullmatch(r"([1-9][0-9]*)[xX]([1-9][0-9]*)", value)
    if not match:
        raise argparse.ArgumentTypeError("expected positive dimensions in WxH format")
    return tuple(map(int, match.groups()))


def add_background_options(parser):
    parser.add_argument("--bg", type=hex_color, help="background color in #RRGGBB format")
    parser.add_argument(
        "--tolerance", type=float, default=30,
        help="Euclidean RGB distance for background keying (default: 30)",
    )
    parser.add_argument(
        "--feather", type=nonnegative_int, default=1,
        help="width in pixels for edge alpha recovery and defringing (default: 1)",
    )


def validate_background_options(parser, args):
    if not math.isfinite(args.tolerance) or args.tolerance < 0:
        parser.error("--tolerance must be a finite nonnegative number")
    if args.extrude and not args.pad:
        parser.error("--extrude requires positive --pad")


def background_colors(image, explicit, tolerance):
    if explicit is not None:
        return [explicit]

    right, bottom = image.width - 1, image.height - 1
    corners = [image.getpixel(point) for point in ((0, 0), (right, 0), (0, bottom), (right, bottom))]
    if any(color[3] < 255 for color in corners):
        return []

    # A corner occupied by the sprite must not become a background key on its own.
    samples = [color[:3] for color in corners]
    return list(dict.fromkeys(
        color for color in samples
        if sum(math.dist(color, sample) <= tolerance for sample in samples) >= 2
    ))


def extend_rgb(rgb, known, steps):
    """Copy RGB from the nearest known pixels, one layer at a time."""
    colors = rgb.copy()
    neighbors = ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1))
    for _ in range(steps):
        expanded = known.copy()
        for dy, dx in neighbors:
            source = (slice(max(0, dy), None if dy >= 0 else dy),
                      slice(max(0, dx), None if dx >= 0 else dx))
            target = (slice(max(0, -dy), None if dy <= 0 else -dy),
                      slice(max(0, -dx), None if dx <= 0 else -dx))
            newly_known = known[source] & ~expanded[target]
            colors[target][newly_known] = colors[source][newly_known]
            expanded[target] |= newly_known
        if np.array_equal(expanded, known):
            break
        known = expanded
    return colors, known


def border_mask(candidates):
    # A one-pixel exterior lets a single flood reach every side of the canvas.
    mask = Image.fromarray(np.pad(candidates.astype(np.uint8), 1, constant_values=1)).copy()
    ImageDraw.floodfill(mask, (0, 0), 2)
    return np.asarray(mask)[1:-1, 1:-1] == 2


def recover_edges(pixels, rgb, removed, nearest, palette, tolerance, feather):
    # Apply matte recovery only to opaque pixels adjacent to the keyed exterior.
    mask = Image.fromarray(removed.astype(np.uint8))
    near_matte = np.asarray(mask.filter(ImageFilter.MaxFilter(2 * feather + 1))) != 0
    opaque = pixels[..., 3] == 255
    references, has_reference = extend_rgb(rgb, opaque & ~near_matte, feather)
    edge = near_matte & ~removed & opaque & has_reference

    background = palette[nearest[edge]]
    observed = rgb[edge] - background
    foreground = references[edge] - background

    # Estimate alpha by projecting the observed color onto the local matte-to-ink line.
    strength = np.sum(foreground ** 2, axis=1)
    projection = np.sum(observed * foreground, axis=1)
    alpha = np.divide(projection, strength, out=np.ones_like(projection), where=strength > 0)
    alpha = alpha.clip(0, 1)
    residual = np.linalg.norm(observed - alpha[:, None] * foreground, axis=1)
    alpha[residual > max(8, tolerance)] = 1

    # The recovered RGB must fit the color gamut. Invert the matte composite to remove spill.
    limits = np.where(observed < 0, background, 255 - background)
    minimum_alpha = np.divide(
        np.abs(observed), limits, out=np.zeros_like(observed), where=limits > 0,
    ).max(axis=1)
    alpha = np.maximum(alpha, minimum_alpha)
    alpha_bytes = np.rint(alpha * 255).clip(1, 255).astype(np.uint8)
    restored = background + observed / (alpha_bytes[:, None].astype(np.float32) / 255)
    pixels[edge, :3] = np.rint(restored).clip(0, 255).astype(np.uint8)
    pixels[edge, 3] = alpha_bytes


def clean_background(image, colors, tolerance, feather):
    if not colors:
        return image.copy()

    pixels = np.array(image)
    rgb = pixels[..., :3].astype(np.float32)
    palette = np.asarray(colors, dtype=np.float32)
    distance = np.full(rgb.shape[:2], np.inf, dtype=np.float32)
    nearest = np.zeros(rgb.shape[:2], dtype=np.uint8)
    for index, color in enumerate(palette):
        squared = np.sum((rgb - color) ** 2, axis=2)
        closer = squared < distance
        distance[closer] = squared[closer]
        nearest[closer] = index

    removed = border_mask((pixels[..., 3] == 0) | (np.sqrt(distance) <= tolerance))
    if feather and removed.any():
        recover_edges(pixels, rgb, removed, nearest, palette, tolerance, feather)
    pixels[removed] = 0
    return Image.fromarray(pixels)


def trim_pad(image, *, trim=False, pad=0, extrude=False):
    """Return the prepared image and the crop's origin in the input."""
    left, top = 0, 0
    if trim:
        bbox = image.getchannel("A").getbbox() or (0, 0, 1, 1)
        left, top = bbox[:2]
        image = image.crop(bbox)

    if pad:
        padded = Image.new("RGBA", (image.width + 2 * pad, image.height + 2 * pad))
        padded.paste(image, (pad, pad))
        image = padded
        if extrude:
            pixels = np.array(image)
            occupied = pixels[..., 3] > 0
            pixels[..., :3], _ = extend_rgb(pixels[..., :3], occupied, pad)
            image = Image.fromarray(pixels)
    return image, (left, top)


def silhouette(image, background=None):
    result = Image.new("RGBA", image.size, (*background, 255) if background else (0, 0, 0, 0))
    mask = image.getchannel("A").point([0] + [255] * 255)
    result.paste((0, 0, 0, 255), (0, 0, image.width, image.height), mask)
    return result


@dataclass(frozen=True)
class Component:
    label: int
    bbox: tuple
    size: int
    has_opaque: bool


def connected_components(alpha):
    """Label eight-connected regions of nonzero alpha in reading order."""
    height, width = alpha.shape
    stride = width + 2
    offsets = (-stride - 1, -stride, -stride + 1, -1, 1, stride - 1, stride, stride + 1)
    remaining = bytearray(np.pad(alpha > 0, 1).tobytes())
    labels = np.zeros(alpha.shape, dtype=np.int32)
    components = []

    for seed in np.flatnonzero(np.frombuffer(remaining, dtype=np.uint8)):
        seed = int(seed)
        if not remaining[seed]:
            continue
        points = [seed]
        remaining[seed] = 0
        for point in points:
            for offset in offsets:
                neighbor = point + offset
                if remaining[neighbor]:
                    remaining[neighbor] = 0
                    points.append(neighbor)
        rows, cols = np.divmod(points, stride)
        rows -= 1
        cols -= 1
        label = len(components) + 1
        labels[rows, cols] = label
        components.append(Component(
            label, (int(cols.min()), int(rows.min()), int(cols.max()) + 1, int(rows.max()) + 1),
            len(points), bool((alpha[rows, cols] == 255).any()),
        ))
    return labels, components


def quality_issues(image, max_size=None):
    alpha = np.asarray(image.getchannel("A"))
    edges = (alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1])
    issues = []
    if any((edge == 255).any() for edge in edges):
        issues.append("opaque pixels touch the canvas edge")

    _, components = connected_components(alpha)
    if components:
        main = max(components, key=lambda part: (part.has_opaque, part.size))
        if any(part != main and not part.has_opaque for part in components):
            issues.append("isolated semi-transparent pixels lie outside the main component")

    if max_size and (image.width > max_size[0] or image.height > max_size[1]):
        issues.append(f"dimensions {image.width}x{image.height} exceed {max_size[0]}x{max_size[1]}")
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path, nargs="?", help="cleaned PNG")
    add_background_options(parser)
    parser.add_argument("--silhouette", type=Path, metavar="PNG", help="write a solid black silhouette")
    parser.add_argument("--silhouette-bg", type=hex_color, help="opaque silhouette backdrop in #RRGGBB format")
    parser.add_argument("--trim", action="store_true")
    parser.add_argument("--pad", type=nonnegative_int, default=0, metavar="PIXELS")
    parser.add_argument("--extrude", action="store_true", help="extend edge RGB into transparent padding")
    parser.add_argument("--check", action="store_true", help="validate the input or prepared sprite")
    parser.add_argument("--max-size", type=size_limit, metavar="WxH", help="dimension limit for --check")
    args = parser.parse_args()
    validate_background_options(parser, args)
    if not (args.output or args.silhouette or args.check):
        parser.error("specify an output PNG, --silhouette, or --check")
    if args.max_size and not args.check:
        parser.error("--max-size requires --check")
    if args.silhouette_bg and not args.silhouette:
        parser.error("--silhouette-bg requires --silhouette")
    if args.output and args.silhouette and args.output.resolve() == args.silhouette.resolve():
        parser.error("sprite and silhouette must have different output paths")

    try:
        image = load_image(args.input)
        if args.output or args.silhouette or args.bg is not None or args.trim or args.pad:
            colors = background_colors(image, args.bg, args.tolerance)
            image = clean_background(image, colors, args.tolerance, args.feather)
            image, _ = trim_pad(image, trim=args.trim, pad=args.pad, extrude=args.extrude)
        if args.check:
            issues = quality_issues(image, args.max_size)
            if issues:
                parser.exit(1, "\n".join(issues) + "\n")
        if args.output:
            image.save(args.output, format="PNG")
        if args.silhouette:
            silhouette(image, args.silhouette_bg).save(args.silhouette, format="PNG")
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
