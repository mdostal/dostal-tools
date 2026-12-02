# Public agent skills

A skill packages instructions and examples an agent can reuse across projects. Give each skill
its own `skills/<id>/` directory and put the entrypoint in `SKILL.md`. Keep the prerequisites,
inputs, steps, outputs and verification in that file. Put longer examples or references in files
next to it and link to them using relative paths.

Use YAML front matter with a short name and a description that tells an agent when to use the skill.

```yaml
---
name: example-skill
description: Describe the task and when this skill applies.
---
```

Add an entry to the `skills` array in the root [catalog](../REGISTRY.yaml). The catalog uses
JSON-compatible YAML so the CLI can read it with Python's standard library. Each entry needs
the same fields as a tool.

```json
{
  "id": "example-skill",
  "name": "Example Skill",
  "category": "skill",
  "path": "skills/example-skill/",
  "entrypoint": "skills/example-skill/SKILL.md",
  "summary": "Describe what the skill helps an agent accomplish.",
  "tags": ["example"]
}
```

Use synthetic or publicly licensed examples and keep paths relative to the repository. Use placeholders
for local settings and credentials. After adding the skill, run `bin/dostal-tools find example-skill`
to confirm the entry is discoverable.
