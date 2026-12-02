"""Read the public catalog and dispatch art commands from the AV launcher."""

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    registry = json.loads((ROOT / "REGISTRY.yaml").read_text(encoding="utf-8"))
    entries = registry["tools"] + registry["skills"]
    art_tools = {tool["id"]: tool["entrypoint"] for tool in registry["tools"] if tool["category"] == "art"}

    parser = argparse.ArgumentParser(prog="dostal-tools")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("list", help="list catalog entries")
    find = commands.add_parser("find", help="search the catalog")
    find.add_argument("query")
    art = commands.add_parser("art", help="run an art tool")
    art.add_argument("tool", choices=art_tools)
    art.add_argument("args", nargs=argparse.REMAINDER)
    args = parser.parse_args()

    if args.command == "art":
        os.execv(sys.executable, [sys.executable, str(ROOT / art_tools[args.tool]), *args.args])

    if args.command == "find":
        query = args.query.casefold().split()
        entries = [
            entry for entry in entries
            if all(word in " ".join([
                entry["id"], entry["name"], entry["category"], entry["path"],
                entry["entrypoint"], entry["summary"], *entry["tags"],
            ]).casefold() for word in query)
        ]
        if not entries:
            parser.exit(1, f"No catalog entries match {args.query!r}.\n")

    for entry in entries:
        print(f"{entry['id']} [{entry['category']}]  {entry['name']}")
        print(f"  {entry['summary']}")
        print(f"  {entry['entrypoint']}")


if __name__ == "__main__":
    main()
