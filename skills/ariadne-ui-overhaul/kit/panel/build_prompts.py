"""build_prompts.py <packDir> <product> <surface>: writes prompt-cohort-1..6.md into the pack from PROMPT.md + cohorts.json.
Each judge reads its prompt, looks at the pack, and saves its JSON to <packDir>/cohort-N.json."""
import json, os, sys
pack, product, surface = os.path.abspath(sys.argv[1]), sys.argv[2], sys.argv[3]
here = os.path.dirname(os.path.abspath(__file__))
tpl = open(here + '/PROMPT.md').read()
for c in json.load(open(here + '/cohorts.json')):
    p = (tpl.replace('{{PRODUCT}}', product).replace('{{SURFACE}}', surface).replace('{{PACK}}', pack)
            .replace('{{COHORT}}', f"{c['n']}. {c['name']}").replace('{{PERSONAS}}', '\n'.join('- ' + x for x in c['personas'])))
    p += f"\nAlso save exactly that JSON to {pack}/cohort-{c['n']}.json (write the file), then reply with the same JSON.\n"
    open(f"{pack}/prompt-cohort-{c['n']}.md", 'w').write(p)
print('wrote 6 prompts in', pack)
