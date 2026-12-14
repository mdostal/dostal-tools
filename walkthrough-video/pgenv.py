#!/usr/bin/env python3
"""Print `export PG*=...` lines for a Postgres URL read from a file (never from argv), so psql can run with no secret in argv.
Usage: eval "$(python3 -I pgenv.py /path/to/portunus-tempfile)"; rm -f /path/to/portunus-tempfile; psql -Atc "..."
"""
import sys, urllib.parse as u, shlex
url = open(sys.argv[1]).read().strip()
p = u.urlsplit(url)
vals = {"PGHOST": p.hostname or "", "PGPORT": str(p.port or 5432), "PGUSER": u.unquote(p.username or ""),
        "PGPASSWORD": u.unquote(p.password or ""), "PGDATABASE": p.path.lstrip("/"), "PGSSLMODE": "require"}
print(" ".join(f"export {k}={shlex.quote(v)};" for k, v in vals.items()))
