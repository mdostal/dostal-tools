#!/usr/bin/env bash
# judge.sh <passDir> [model]
# Run the 6 blind cohort judges for one pass, each as its own fresh `claude -p` process, in parallel.
# <passDir> holds prompt-cohort-1..6.md from build_prompts.py; writes cohort-N.json next to them.
# Use this instead of spawning sub-agents: Codex sub-agents (spawn_agent) fail on ChatGPT-subscription
# providers, and a separate process keeps each judge blind to the agent that made the changes.
# The judge may only Read files (the pack); it cannot browse or write. Default model: sonnet.
set -uo pipefail
dir=$(cd "$1" && pwd); model=${2:-sonnet}
export TMPDIR=${TMPDIR:-/pantheon/scratch/tmp}
pack=$(grep -m1 -oE 'Evidence pack directory: .*' "$dir/prompt-cohort-1.md" | sed 's/Evidence pack directory: //')
[ -d "$pack" ] || { echo "judge.sh: pack dir not found from prompt: $pack" >&2; exit 2; }
npng=$(find "$pack" -name '*.png' | wc -l)
[ "$npng" -gt 0 ] || { echo "judge.sh: no PNG screenshots under $pack; judges would score blind. Rebuild the pack." >&2; exit 2; }
run() {
  local n=$1 out="$dir/cohort-$1.json" raw="$dir/.judge-$1.raw"
  for attempt in 1 2; do
    ( cd "$pack" && claude -p "$(cat "$dir/prompt-cohort-$n.md")" --model "$model" \
        --allowedTools Read --add-dir "$pack" --output-format text ) > "$raw" 2>"$raw.err"
    if python3 - "$raw" "$out" "$n" <<'PY'
import json, re, sys
s = open(sys.argv[1]).read()
m = re.search(r'\{.*\}', s, re.S)
j = json.loads(m.group(0))
assert int(j['cohort']) == int(sys.argv[3]) and len(j['personas']) == 5, 'wrong cohort or persona count'
for p in j['personas']:
    for k in ['clarity','flow_efficiency','visual_craft_motion','accessibility','delight_fun','would_recommend']:
        assert 1 <= int(p[k]) <= 10, k
json.dump(j, open(sys.argv[2], 'w'))
PY
    then rm -f "$raw" "$raw.err"; echo "cohort $n ok"; return 0; fi
    echo "cohort $n attempt $attempt failed: $(tail -c 300 "$raw.err" "$raw" | tr '\n' ' ')" >&2
  done
  return 1
}
fail=0; for n in ${COHORTS:-1 2 3 4 5 6}; do run $n & done; for j in $(jobs -p); do wait $j || fail=1; done
exit $fail
