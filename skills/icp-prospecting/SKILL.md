---
name: icp-prospecting
description: Find and qualify real buyers for a product or consulting offer with an explicit ICP spec, DealFrame's free preview tools, noise filtering, and human-approved outreach. Use when looking for customers, clients, or discovery interviews — not when applying to job listings.
---

# ICP prospecting

Job-search contacts are not product buyers. Searching a mixed inbox or CRM by loose keywords returns recruiters,
staffing agencies, and prospective employers who should never receive a product pitch. This skill separates
buyer discovery from job hunting and uses DealFrame's free preview steps before spending actions.

## 1. Write the ICP spec first (separate from job listings)

Copy [`dealframe/icp-template.json`](../../dealframe/icp-template.json) into your project's research folder
(never commit private customer lists to a public repo). Fill in:

- **`offer`**: one plain sentence on the finished job being offered or tested.
- **`company`**: target industries, employee bands, keywords, tech stack, and explicit `excludedDomains` / `excludedIndustries`.
- **`personas`**: exact `jobTitles`, broader `titleKeywords`, `seniority`, and `excludedTitles`.
- **`qualification.minScore`**: default `50`. Keep it high enough that loose word matches fail cleanly.
- **`outreach`**: keep `requireHumanApproval: true`, `skipProspectiveEmployers: true`, and `skipOpenConversations: true`.

Validate it offline:

```sh
node dealframe/dealframe.mjs icps validate my-icp.json
```

## 2. Check workspace state and use free DealFrame tools first

Set `DEALFRAME_API_KEY_FILE` (from your secrets manager into a temp file that you delete afterward; never print
or commit the key).

```sh
node dealframe/dealframe.mjs whoami
node dealframe/dealframe.mjs balance
node dealframe/dealframe.mjs filters industry "software"
node dealframe/dealframe.mjs icps suggest-titles "Platform Engineering Lead"
node dealframe/dealframe.mjs icps push my-icp.json            # preview diff; add --apply to sync
```

Before spending actions on company or contact pulls:
- Check `balance` and the live rate card.
- Use `filters` to resolve canonical DealFrame values instead of guessing industry/tech strings.
- Use `icps preview --account <id>` (`count_icp_matches`, 0 actions) or `search-people` without `--spend`
  (`dry_run: true`, 0 actions) to check audience size first.

## 3. Spend actions only with an explicit cap

When the free preview shows real matches, run with both `--spend` and a tight `--max-actions` ceiling:

```sh
node dealframe/dealframe.mjs search-companies --icp my-icp.json --limit 20 --spend --max-actions 1
node dealframe/dealframe.mjs search-people --domain example.com --titles "Head of Platform Engineering" --limit 5 --spend --max-actions 0.5
```

Keep DealFrame's server-side **Daily action cap** enabled on the API key as a second guardrail.

## 4. Qualify deterministically and accept "nothing fits"

Run every candidate batch — whether from DealFrame, an event list, or an internal CRM export — through the
offline qualifier:

```sh
node dealframe/dealframe.mjs qualify my-icp.json --input raw-candidates.json --out qualified.json
```

`qualify` hard-drops:
- Scam, spam, or do-not-contact flagged rows.
- Prospective employers and job-application contacts.
- Anyone with an open conversation or active meeting conflict.
- Recruiters, staffing agencies, interns, and persona-excluded titles.
- Weak loose keyword hits below `minScore`.

If `verdict` is `"nothing_fits"`, **stop and revise the ICP or source** instead of relaxing the bar to force
names onto a list.

## 5. Human-approved, honest outreach and learning loop

- **Never auto-send.** This toolkit hard-blocks DealFrame's outbound email, cadence, and dialer tools.
- Draft one short message per qualified person. Ask 1–3 concrete questions before pitching, state who is writing
  (including AI disclosure when an agent writes), and do not follow up uninvited.
- After 5–10 replies (or bounces/silences), update the ICP spec's `excludedTitles`, `company` bounds, or `offer`
  with what actually resonated.

## Pitfalls

- **Mixing job contacts with buyers:** recruiters and hiring managers match words like "engineering" and "AI".
  Always keep `skipProspectiveEmployers: true` and `allowRecruiters: false` unless selling to recruiting teams.
- **Treating unknown company size as a match:** `qualify` flags `company_size_unknown` as a warning (or rejects it
  if `requireKnownSize: true`). Verify company size before spending enrichment actions.
- **Skipping `dry_run`:** `search_people` supports native `dry_run: true`, and `count_icp_matches` is free.
  Always preview before pulling contacts or enriching emails.
