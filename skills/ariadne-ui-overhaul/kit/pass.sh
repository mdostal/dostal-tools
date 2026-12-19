#!/usr/bin/env bash
# pass.sh <config.json> <label> [measure.json]
# One measured pass: crawl desktop, resume the set for mobile, then contrast, digest, measure and
# chart both runs, and append a metrics row. Run it with `ariadne` from the checkout at $ARIADNE_REPO.
# Env: KIT_SCRATCH (required; runs/ and metrics.jsonl live here), ARIADNE_REPO (Ariadne checkout, default /pantheon/code/ariadne; not ARIADNE_HOME, which env.sh sets to its data folder),
#      KIT_STATES (default 160), KIT_SESSION_LIMIT seconds (default 1500).
set -uo pipefail
C=$(realpath "$1"); L=$2; M=${3:+$(realpath "$3")}
: "${KIT_SCRATCH:?set KIT_SCRATCH}"; A=${ARIADNE_REPO:-/pantheon/code/ariadne}; KIT=$(cd "$(dirname "$0")" && pwd)
export ARIADNE_RUNS=$KIT_SCRATCH/runs ARIADNE_LOCK=$KIT_SCRATCH/ariadne.lock TMPDIR=${TMPDIR:-/pantheon/scratch/tmp}
mkdir -p "$KIT_SCRATCH/runs" "$KIT_SCRATCH/logs"
# The config's outDir may be the placeholder ${KIT_RUNS}; render a concrete copy.
RC=$KIT_SCRATCH/logs/$(basename "$C" .json).rendered.json
sed "s#\${KIT_RUNS}#$KIT_SCRATCH/runs#g" "$C" > "$RC"
T=$(python3 -c "import json,sys;c=json.load(open(sys.argv[1]));print(c['target']+'-'+c['role']['name'])" "$RC")
cd "$A"
ARGS=(--mode full --flows-first --session-limit "${KIT_SESSION_LIMIT:-1500}" --total-states "${KIT_STATES:-160}" --app-version "$L")
scripts/env.sh node bin/ariadne.js crawl --config "$RC" --viewports desktop,mobile "${ARGS[@]}" > "$KIT_SCRATCH/logs/crawl-$L.log" 2>&1
SET=$(grep -o "crawl set [A-Za-z0-9._-]*-set-[0-9TZ]*" "$KIT_SCRATCH/logs/crawl-$L.log" | head -1 | awk '{print $3}')
if [ -n "$SET" ]; then
  scripts/env.sh node bin/ariadne.js crawl --config "$RC" --resume-set "$SET" --member mobile "${ARGS[@]}" > "$KIT_SCRATCH/logs/crawl-$L-mobile.log" 2>&1
fi
RUNS=()
for vp in desktop mobile; do
  R=$(find "$KIT_SCRATCH/runs" -maxdepth 1 -type d -name "$T-$vp-*" -newer "$RC" | sort | tail -n 1)
  [ -n "$R" ] || { echo "no $vp run for $T"; continue; }
  scripts/env.sh node bin/ariadne.js contrast --config "$RC" "$R" --out "$R/contrast.json" > /dev/null 2>&1
  scripts/env.sh node bin/ariadne.js digest --config "$RC" "$R" --contrast "$R/contrast.json" --out "$R/measures.json" --md "$R/measures.md" > /dev/null 2>&1
  if [ -n "$M" ]; then scripts/env.sh node bin/ariadne.js measure "$R" --measure-config "$M" --json > "$R/scores.json" 2>/dev/null
  else scripts/env.sh node bin/ariadne.js measure "$R" --json > "$R/scores.json" 2>/dev/null; fi
  scripts/env.sh node bin/ariadne.js chart "$R" --out "$R/chart" > /dev/null 2>&1
  echo "done $R"; RUNS+=("$R")
done
[ ${#RUNS[@]} -gt 0 ] && python3 "$KIT/summarize.py" "$L" "${RUNS[@]}" --save
echo pass-done
