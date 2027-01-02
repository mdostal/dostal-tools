// Offline ICP validation, DealFrame filter/ICP mapping, and strict candidate qualification.
// Designed so loose word matches, recruiters, staffing agencies, scams, and prospective employers
// never pollute a product buyer shortlist. Returns an explicit "nothing_fits" verdict when empty.

export const DEFAULT_NOISE_TITLES = [
  "recruiter",
  "recruiting",
  "talent acquisition",
  "talent partner",
  "sourcer",
  "staffing",
  "headhunter",
  "executive search",
  "hr coordinator",
  "human resources",
  "intern",
  "student",
  "assistant",
  "job seeker",
];

export const DEFAULT_NOISE_INDUSTRIES = [
  "staffing and recruiting",
  "staffing & recruiting",
  "recruiting",
  "executive search",
  "human resources services",
  "employment services",
];

export const VALID_EMPLOYEE_BANDS = new Set([
  "1-10",
  "11-50",
  "51-200",
  "201-500",
  "501-1000",
  "1001-5000",
  "5001-10000",
  "10001",
]);

function norm(value) {
  return String(value ?? "").trim().toLowerCase();
}

function normDomain(value) {
  const s = norm(value)
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split("?")[0];
  return s;
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function containsPhrase(haystack, needle) {
  const h = norm(haystack);
  const n = norm(needle);
  if (!h || !n) return false;
  const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
  return re.test(h);
}

export function validateIcp(spec) {
  const errors = [];
  const warnings = [];
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) {
    return { valid: false, errors: ["ICP spec must be a JSON object."], warnings };
  }
  if (!spec.id || typeof spec.id !== "string") errors.push("Missing required string field: id.");
  if (!spec.name || typeof spec.name !== "string") errors.push("Missing required string field: name.");
  if (!spec.offer || typeof spec.offer !== "string") errors.push("Missing required string field: offer (what is being sold or tested).");

  if (!Array.isArray(spec.personas) || spec.personas.length === 0) {
    errors.push("personas must be a non-empty array.");
  } else {
    spec.personas.forEach((p, idx) => {
      if (!p || typeof p !== "object") {
        errors.push(`personas[${idx}] must be an object.`);
        return;
      }
      if (!p.name || typeof p.name !== "string") errors.push(`personas[${idx}].name is required.`);
      const titles = asArray(p.jobTitles).filter((t) => typeof t === "string" && t.trim());
      if (titles.length === 0) errors.push(`personas[${idx}].jobTitles must include at least one title.`);
      if (!Array.isArray(p.excludedTitles) || p.excludedTitles.length === 0) {
        warnings.push(`personas[${idx}] has no excludedTitles; default recruiter/noise exclusions will still apply.`);
      }
    });
  }

  if (spec.company && typeof spec.company === "object") {
    const bands = asArray(spec.company.employeeBands);
    for (const band of bands) {
      if (!VALID_EMPLOYEE_BANDS.has(band)) {
        errors.push(`Invalid company.employeeBands value "${band}". Valid: ${[...VALID_EMPLOYEE_BANDS].join(", ")}.`);
      }
    }
    if (
      typeof spec.company.minEmployees === "number" &&
      typeof spec.company.maxEmployees === "number" &&
      spec.company.minEmployees > spec.company.maxEmployees
    ) {
      errors.push("company.minEmployees cannot be greater than company.maxEmployees.");
    }
  } else {
    warnings.push("No company constraints specified; results may be overly broad.");
  }

  const minScore = spec.qualification?.minScore;
  if (minScore !== undefined && (typeof minScore !== "number" || minScore < 0 || minScore > 100)) {
    errors.push("qualification.minScore must be a number between 0 and 100.");
  }
  if (spec.outreach?.requireHumanApproval === false) {
    warnings.push("outreach.requireHumanApproval is false; automated sends are discouraged and remain blocked in this toolkit.");
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function toDealFrameIcpPayloads(spec) {
  const check = validateIcp(spec);
  if (!check.valid) throw new Error(`Invalid ICP spec: ${check.errors.join(" ")}`);
  return spec.personas.map((p) => {
    const excluded = [...new Set([...(p.excludedTitles || []), ...(spec.qualification?.allowRecruiters ? [] : DEFAULT_NOISE_TITLES)])];
    const payload = {
      name: p.name,
      description: [p.description || "", spec.offer ? `Offer: ${spec.offer}` : ""].filter(Boolean).join(" ").trim(),
      jobTitles: [...new Set(asArray(p.jobTitles).map((s) => s.trim()).filter(Boolean))],
      excludedTitles: excluded,
    };
    if (Array.isArray(p.seniority) && p.seniority.length) payload.seniority = p.seniority;
    return payload;
  });
}

export function toCompanySearchFilters(spec) {
  const c = spec?.company || {};
  const filters = {};
  if (Array.isArray(c.industries) && c.industries.length) filters.industry = c.industries;
  if (Array.isArray(c.employeeBands) && c.employeeBands.length) filters.size = c.employeeBands;
  if (Array.isArray(c.revenue) && c.revenue.length) filters.revenue = c.revenue;
  if (Array.isArray(c.keywords) && c.keywords.length) filters.keywords = c.keywords;
  if (Array.isArray(c.techStack) && c.techStack.length) filters.techStack = c.techStack;
  if (Array.isArray(c.topics) && c.topics.length) filters.topics = c.topics;
  if (Array.isArray(c.events) && c.events.length) filters.events = c.events;
  if (c.locationMatch) filters.locationMatch = c.locationMatch;
  return filters;
}

// DealFrame company rows carry a band ("11-50", "10001+") instead of a head count.
function parseEmployeeRange(value) {
  const m = String(value ?? "").replace(/,/g, "").match(/^\s*(\d+)\s*(?:-\s*(\d+)|\+)?\s*$/);
  if (!m) return null;
  const min = Number(m[1]);
  return { min, max: m[2] ? Number(m[2]) : Infinity };
}

function normalizeCandidate(raw) {
  const companyObj = raw.company && typeof raw.company === "object" ? raw.company : {};
  const domain = normDomain(
    raw.domain || raw.website || raw.companyDomain || raw.company_domain || companyObj.domain || companyObj.website || "",
  );
  const employeeCountRaw =
    raw.employeeCount ?? raw.employee_count ?? companyObj.employeeCount ?? companyObj.employee_count ?? null;
  const employeeCount =
    typeof employeeCountRaw === "number" && Number.isFinite(employeeCountRaw) ? employeeCountRaw : null;

  return {
    id: raw.id ?? null,
    name: raw.name || raw.full_name || raw.fullName || "",
    title: raw.title || raw.job_title || raw.jobTitle || raw.role || "",
    seniority: norm(raw.seniority || ""),
    company: typeof raw.company === "string" ? raw.company : companyObj.name || raw.company_name || raw.account_name || "",
    domain,
    industry: raw.industry || companyObj.industry || "",
    employeeCount,
    employeeRange: parseEmployeeRange(
      raw.employeeRange ?? raw.employee_range ?? companyObj.employeeRange ?? companyObj.employee_range,
    ),
    techStack: asArray(raw.techStack || raw.tech_stack || companyObj.techStack || companyObj.tech_stack).map(norm),
    keywords: asArray(raw.keywords || companyObj.keywords).map(norm),
    signals: asArray(raw.signals || raw.buying_signals).filter(Boolean),
    tags: asArray(raw.tags).map(norm),
    flags: asArray(raw.flags).map(norm),
    status: norm(raw.status || ""),
    source: norm(raw.source || raw.lead_source || ""),
    relationship: norm(raw.relationship || ""),
    doNotContact: Boolean(raw.doNotContact || raw.do_not_contact),
    notes: String(raw.notes || raw.description || ""),
    raw,
  };
}

export function qualifyCandidates(spec, candidates = []) {
  const check = validateIcp(spec);
  if (!check.valid) throw new Error(`Invalid ICP spec: ${check.errors.join(" ")}`);

  const minScore = spec.qualification?.minScore ?? 50;
  const allowRecruiters = Boolean(spec.qualification?.allowRecruiters);
  const requireKnownSize = Boolean(spec.qualification?.requireKnownSize);
  const skipProspectiveEmployers = spec.outreach?.skipProspectiveEmployers !== false;
  const skipOpenConversations = spec.outreach?.skipOpenConversations !== false;

  const excludedDomains = new Set(asArray(spec.company?.excludedDomains).map(normDomain).filter(Boolean));
  const excludedCompanies = new Set(asArray(spec.company?.excludedCompanies).map(norm).filter(Boolean));
  const excludedIndustries = [
    ...asArray(spec.company?.excludedIndustries).map(norm),
    ...(allowRecruiters ? [] : DEFAULT_NOISE_INDUSTRIES),
  ];
  const targetIndustries = asArray(spec.company?.industries).map(norm).filter(Boolean);
  const targetKeywords = asArray(spec.company?.keywords).map(norm).filter(Boolean);
  const targetTech = asArray(spec.company?.techStack).map(norm).filter(Boolean);
  const minEmp = typeof spec.company?.minEmployees === "number" ? spec.company.minEmployees : null;
  const maxEmp = typeof spec.company?.maxEmployees === "number" ? spec.company.maxEmployees : null;

  const matched = [];
  const rejected = [];
  const reasonCounts = {};

  const recordReject = (cand, score, reasons, personaName = null) => {
    for (const r of reasons) reasonCounts[r] = (reasonCounts[r] || 0) + 1;
    rejected.push({
      id: cand.id,
      name: cand.name,
      title: cand.title,
      company: cand.company,
      domain: cand.domain,
      persona: personaName,
      score,
      reasons,
    });
  };

  for (const item of candidates) {
    const c = normalizeCandidate(item);
    const hardReasons = [];

    if (
      c.doNotContact ||
      c.status === "scam" ||
      c.status === "spam" ||
      c.status === "dismissed" ||
      c.flags.some((f) => ["scam", "spam", "do_not_contact", "blocked"].includes(f)) ||
      c.tags.some((t) => ["scam", "spam", "do_not_contact"].includes(t))
    ) {
      hardReasons.push("flagged_scam_or_do_not_contact");
    }

    if (skipProspectiveEmployers && (c.relationship === "prospective_employer" || c.tags.includes("job_search") || c.source === "job_application")) {
      hardReasons.push("prospective_employer_or_job_contact");
    }

    if (skipOpenConversations && (c.relationship === "open_conversation" || c.relationship === "active_meeting")) {
      hardReasons.push("open_conversation_conflict");
    }

    if (c.domain && excludedDomains.has(c.domain)) hardReasons.push("excluded_domain");
    if (c.company && excludedCompanies.has(norm(c.company))) hardReasons.push("excluded_company");

    if (c.industry && excludedIndustries.some((ex) => containsPhrase(c.industry, ex))) {
      hardReasons.push("excluded_or_recruiting_industry");
    }

    if (!allowRecruiters && c.title && DEFAULT_NOISE_TITLES.some((nt) => containsPhrase(c.title, nt))) {
      hardReasons.push("recruiter_or_noise_title");
    }

    if (c.employeeCount !== null) {
      if (minEmp !== null && c.employeeCount < minEmp) hardReasons.push("company_too_small");
      if (maxEmp !== null && c.employeeCount > maxEmp) hardReasons.push("company_too_large");
    } else if (c.employeeRange) {
      if (minEmp !== null && c.employeeRange.max < minEmp) hardReasons.push("company_too_small");
      if (maxEmp !== null && c.employeeRange.min > maxEmp) hardReasons.push("company_too_large");
    } else if (requireKnownSize && (minEmp !== null || maxEmp !== null)) {
      hardReasons.push("company_size_unknown");
    }

    if (hardReasons.length > 0) {
      recordReject(c, 0, hardReasons);
      continue;
    }

    // Score across personas; pick best matching persona that does not trigger persona-specific exclusions.
    let best = null;
    let excludedByAllPersonas = true;

    for (const p of spec.personas) {
      const pExcluded = asArray(p.excludedTitles);
      if (c.title && pExcluded.some((ex) => containsPhrase(c.title, ex))) continue;
      excludedByAllPersonas = false;

      let score = 0;
      const evidence = [];
      const warnings = [];

      const jobTitles = asArray(p.jobTitles);
      const titleKeywords = asArray(p.titleKeywords);
      const exactHit = jobTitles.find((jt) => containsPhrase(c.title, jt));
      if (exactHit) {
        score += 45;
        evidence.push(`title:${exactHit}`);
      } else {
        const kwHit = titleKeywords.find((kw) => containsPhrase(c.title, kw));
        if (kwHit) {
          score += 25;
          evidence.push(`title_keyword:${kwHit}`);
        }
      }

      const seniorities = asArray(p.seniority).map(norm);
      if (seniorities.length && c.seniority && seniorities.includes(c.seniority)) {
        score += 15;
        evidence.push(`seniority:${c.seniority}`);
      }

      const indHit = targetIndustries.find((ind) => containsPhrase(c.industry, ind));
      const techHit = targetTech.find((t) => c.techStack.includes(t) || containsPhrase(c.notes, t));
      const kwText = [c.notes, c.industry, ...c.keywords, ...c.tags].join(" ");
      const compKwHit = targetKeywords.find((kw) => containsPhrase(kwText, kw));
      if (indHit || techHit || compKwHit) {
        score += 20;
        if (indHit) evidence.push(`industry:${indHit}`);
        if (techHit) evidence.push(`tech:${techHit}`);
        if (compKwHit) evidence.push(`keyword:${compKwHit}`);
      }

      if (c.employeeCount !== null && (minEmp !== null || maxEmp !== null)) {
        score += 10;
        evidence.push(`employees:${c.employeeCount}`);
      } else if (c.employeeCount === null && !c.employeeRange && (minEmp !== null || maxEmp !== null)) {
        warnings.push("company_size_unknown");
      }

      if (c.signals.length > 0) {
        score += 10;
        evidence.push(`signals:${c.signals.length}`);
      }

      const clamped = Math.min(100, score);
      if (!best || clamped > best.score) {
        best = { persona: p.name, score: clamped, evidence, warnings };
      }
    }

    if (excludedByAllPersonas) {
      recordReject(c, 0, ["excluded_persona_title"]);
      continue;
    }

    if (!best || best.score < minScore) {
      recordReject(c, best ? best.score : 0, ["below_min_score"], best?.persona ?? null);
      continue;
    }

    matched.push({
      id: c.id,
      name: c.name,
      title: c.title,
      company: c.company,
      domain: c.domain,
      persona: best.persona,
      score: best.score,
      evidence: best.evidence,
      warnings: best.warnings,
    });
  }

  matched.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  return {
    icpId: spec.id,
    icpName: spec.name,
    verdict: matched.length > 0 ? "ok" : "nothing_fits",
    summary: {
      total: candidates.length,
      matched: matched.length,
      rejected: rejected.length,
      minScore,
      reasonCounts,
    },
    matched,
    rejected,
  };
}
