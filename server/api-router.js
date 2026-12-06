const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const { requireFirebaseAuth } = require("./firebase-auth");
const { CAREER_CATALOG, INTERVIEW_QUESTIONS } = require("./career-data");

const router = express.Router();

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_RESUME_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain"
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES }
});

// In-memory stores keyed by uid or record ID (scoped to verified ownerUid)
const usersStore = new Map();
const profilesStore = new Map();
const recommendationsStore = new Map();
const roadmapsStore = new Map();
const interviewsStore = new Map();
const resumesStore = new Map();
const jobDescriptionsStore = new Map();
const studentApplicationsStore = new Map();

const SCORE_WEIGHTS = {
  interest_match: 0.25,
  technical_skill_match: 0.3,
  education_match: 0.15,
  career_goal_match: 0.2,
  aptitude_match: 0.1
};

const PRESET_DAYS = {
  "30_days": 30,
  "60_days": 60,
  "90_days": 90,
  "3_months": 90,
  "6_months": 180,
  "12_months": 365
};

const DURATION_LABELS = {
  "30_days": "30-day plan",
  "60_days": "60-day plan",
  "90_days": "90-day plan",
  "3_months": "3-month plan",
  "6_months": "6-month plan",
  "12_months": "12-month plan"
};

const PROFICIENCY_LEVELS = {
  not_started: 0,
  beginner: 1,
  intermediate: 2,
  advanced: 3
};

function normalizeToken(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim();
}

function getOrCreateUser(identity) {
  const existing = usersStore.get(identity.uid);
  if (existing) {
    if (identity.email && !existing.email) existing.email = identity.email;
    if (identity.displayName && !existing.displayName) existing.displayName = identity.displayName;
    if (identity.photoURL && !existing.photoURL) existing.photoURL = identity.photoURL;
    return existing;
  }
  const created = {
    uid: identity.uid,
    email: identity.email,
    displayName: identity.displayName || (identity.email ? identity.email.split("@")[0] : "Student"),
    photoURL: identity.photoURL,
    role: "student",
    collegeId: null,
    authVersion: 1
  };
  usersStore.set(identity.uid, created);
  return created;
}

function requireUser(req, res, next) {
  req.user = getOrCreateUser(req.identity);
  return next();
}

function getUserList(map, uid) {
  if (!map.has(uid)) map.set(uid, []);
  return map.get(uid);
}

function parseLimit(raw, fallback, max) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), max);
}

function overlapScore(userTerms, targetTerms, defaultScore = 45) {
  if (!targetTerms.length) return defaultScore;
  const userNormalized = userTerms.map(normalizeToken).filter(Boolean);
  if (!userNormalized.length) return defaultScore;
  let hits = 0;
  for (const target of targetTerms) {
    const normTarget = normalizeToken(target);
    const matched = userNormalized.some(
      (term) => term.includes(normTarget) || normTarget.includes(term)
    );
    if (matched) hits += 1;
  }
  return Math.min(100, Math.round(35 + (hits / targetTerms.length) * 65));
}

function extractReadableText(buffer, contentType) {
  if (!buffer || !buffer.length) return "";
  if (contentType === "text/plain") {
    return buffer.toString("utf8");
  }
  // Best-effort readable ASCII extraction for PDF/DOCX binary payloads in Node.js without native tools
  const latin = buffer.toString("latin1");
  const chunks = latin.match(/[A-Za-z0-9@.+/#:,()_\- ]{4,}/g) || [];
  return chunks
    .filter((chunk) => !/^(obj|endobj|stream|endstream|xref|trailer|FlateDecode)$/i.test(chunk.trim()))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function findCatalogByDomain(domain) {
  return CAREER_CATALOG.find((item) => item.domain === domain) || null;
}

function recalcRoadmapProgress(roadmap) {
  let total = 0;
  let completed = 0;
  for (const week of roadmap.weekly_plans) {
    for (const task of week.daily_tasks) {
      total += 1;
      if (task.completed) completed += 1;
    }
    total += 3;
    if (week.practical_assignment.completed) completed += 1;
    if (week.milestone.completed) completed += 1;
    if (week.assessment.completed) completed += 1;
  }
  for (const project of roadmap.projects) {
    total += 1;
    if (project.completed) completed += 1;
  }
  const certIds = roadmap.progress.completed_certification_ids || [];
  total += roadmap.certifications.length;
  completed += certIds.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  roadmap.progress = {
    percentage,
    completed_items: completed,
    total_items: total,
    completed_certification_ids: certIds
  };
  roadmap.status = percentage === 100 && total > 0 ? "completed" : "active";
  roadmap.updated_at = new Date().toISOString();
}

function buildRoadmap(career, options) {
  const {
    duration,
    customDurationDays,
    currentSkills = [],
    studyHoursPerWeek = 8,
    focusNotes = "",
    sourceRoadmapId = null
  } = options;

  const durationDays = duration === "custom" ? customDurationDays : PRESET_DAYS[duration];
  const durationLabel = duration === "custom"
    ? `${durationDays}-day custom plan`
    : DURATION_LABELS[duration];
  const weekCount = Math.max(1, Math.min(12, Math.ceil(durationDays / 7)));
  const skillPool = [...career.core_skills, ...career.technologies];
  const normalizedCurrent = new Set(currentSkills.map((s) => normalizeToken(s.skill)));
  const prioritizedSkills = [
    ...skillPool.filter((skill) => !normalizedCurrent.has(normalizeToken(skill))),
    ...skillPool.filter((skill) => normalizedCurrent.has(normalizeToken(skill)))
  ];

  const weeklyPlans = [];
  for (let w = 1; w <= weekCount; w += 1) {
    const primarySkill = prioritizedSkills[(w - 1) % prioritizedSkills.length] || career.core_skills[0];
    const secondarySkill = prioritizedSkills[w % prioritizedSkills.length] || career.technologies[0];
    const focusSuffix = focusNotes ? ` aligned with your focus on ${focusNotes.slice(0, 80)}` : "";
    const dailyTasks = [
      {
        id: `w${w}-task-1`,
        day_in_week: 1,
        title: `Study core concepts in ${primarySkill}`,
        description: `Review documentation and build small notes covering ${primarySkill} fundamentals for ${career.title}${focusSuffix}.`,
        estimated_minutes: Math.min(120, Math.max(30, Math.round((studyHoursPerWeek * 60) / 4))),
        completed: false
      },
      {
        id: `w${w}-task-2`,
        day_in_week: 3,
        title: `Hands-on practice with ${secondarySkill}`,
        description: `Complete targeted coding or architecture exercises applying ${primarySkill} alongside ${secondarySkill}.`,
        estimated_minutes: Math.min(120, Math.max(30, Math.round((studyHoursPerWeek * 60) / 4))),
        completed: false
      },
      {
        id: `w${w}-task-3`,
        day_in_week: 5,
        title: `Review & document Week ${w} takeaways`,
        description: `Refactor your practice code, write a concise README, and verify edge cases for ${primarySkill}.`,
        estimated_minutes: Math.min(90, Math.max(30, Math.round((studyHoursPerWeek * 60) / 5))),
        completed: false
      }
    ];

    weeklyPlans.push({
      week_number: w,
      weekly_goal: `Build practical fluency in ${primarySkill} and integrate it with ${secondarySkill}.`,
      learning_topics: [primarySkill, secondarySkill],
      technologies: career.technologies.slice(0, 4),
      daily_tasks: dailyTasks,
      learning_resources: career.resources.slice(0, 2),
      practical_assignment: {
        id: `w${w}-assign`,
        title: `Week ${w} Applied Lab: ${primarySkill}`,
        instructions: `Create a reproducible mini-module demonstrating ${primarySkill} and ${secondarySkill} with automated checks or documented verification steps.`,
        deliverable: `Git repository folder or write-up showing working ${primarySkill} examples.`,
        completed: false
      },
      milestone: {
        id: `w${w}-milestone`,
        title: `Demonstrated ${primarySkill} competency`,
        evidence: `Completed exercises and reviewed lab output for ${primarySkill}.`,
        completed: false
      },
      assessment: {
        id: `w${w}-assess`,
        title: `Week ${w} Self-Check`,
        instructions: `Explain key trade-offs in ${primarySkill} aloud without notes and validate your lab against real edge cases.`,
        success_criteria: [
          `Can explain ${primarySkill} fundamentals clearly`,
          `Applied ${secondarySkill} in a working deliverable`
        ],
        completed: false
      }
    });
  }

  const projects = [
    {
      id: "proj-1",
      title: `${career.title} Portfolio Starter Project`,
      description: `Build an end-to-end starter project showcasing ${career.core_skills.slice(0, 3).join(", ")} with clean documentation and tests.`,
      skills_practiced: career.core_skills.slice(0, 4),
      week_start: 1,
      week_end: Math.max(1, Math.ceil(weekCount / 2)),
      completed: false
    },
    {
      id: "proj-2",
      title: `${career.domain} Capstone Project`,
      description: `Design, implement, and deploy a portfolio-ready capstone applying ${career.technologies.slice(0, 4).join(", ")} with measurable outcomes.`,
      skills_practiced: [...career.core_skills.slice(0, 2), ...career.technologies.slice(0, 3)],
      week_start: Math.max(1, Math.ceil(weekCount / 2)),
      week_end: weekCount,
      completed: false
    }
  ];

  const now = new Date().toISOString();
  const roadmap = {
    roadmap_id: crypto.randomUUID(),
    source_roadmap_id: sourceRoadmapId,
    status: "active",
    career_domain: career.domain,
    career_path: career.title,
    duration,
    duration_label: durationLabel,
    duration_days: durationDays,
    weekly_study_hours: studyHoursPerWeek,
    overview: `A structured ${durationLabel} tailored for ${career.title} at ${studyHoursPerWeek} hours/week, prioritizing ${prioritizedSkills.slice(0, 4).join(", ")} through weekly labs, milestones, and portfolio projects.`,
    weekly_plans: weeklyPlans,
    projects,
    certifications: career.certifications,
    progress: {
      percentage: 0,
      completed_items: 0,
      total_items: 0,
      completed_certification_ids: []
    },
    generated_at: now,
    updated_at: now
  };
  recalcRoadmapProgress(roadmap);
  return roadmap;
}

function evaluateInterviewAnswer(question, answer) {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = answer.toLowerCase();
  const hasStructure = /(first|second|because|example|result|trade-off|however|therefore|specifically|when|then)/i.test(lower);
  const hasTechnicalDepth = /(complexity|database|api|test|security|performance|latency|cache|index|async|state|architecture|metric|debug|scale|error|schema|pipeline|container)/i.test(lower);
  const hasConcreteExample = /(project|built|implemented|fixed|designed|reduced|improved|team|deployed|tested)/i.test(lower);

  const base = wordCount < 15 ? 2 : wordCount < 40 ? 3 : wordCount < 90 ? 4 : 5;
  const scores = {
    technical_accuracy: Math.max(1, Math.min(5, base + (hasTechnicalDepth ? 1 : -1))),
    clarity: Math.max(1, Math.min(5, base + (hasStructure ? 0 : -1))),
    relevance: Math.max(1, Math.min(5, wordCount >= 12 ? Math.min(5, base) : 2)),
    problem_solving: Math.max(1, Math.min(5, base + (hasConcreteExample ? 0 : -1))),
    communication_quality: Math.max(1, Math.min(5, base + (wordCount >= 25 && hasStructure ? 0 : -1)))
  };
  const sum = Object.values(scores).reduce((acc, v) => acc + v, 0);
  const overallScore = Math.round((sum / 25) * 100);

  const strengths = [];
  if (hasTechnicalDepth) strengths.push(`Referenced relevant technical concepts for ${question.topic}.`);
  if (hasConcreteExample) strengths.push("Grounded the explanation with practical implementation context.");
  if (hasStructure) strengths.push("Used clear logical transitions to structure the response.");
  if (!strengths.length) strengths.push(`Directly addressed the prompt on ${question.topic}.`);

  const improvementSuggestions = [];
  if (wordCount < 35) improvementSuggestions.push("Expand your answer with concrete steps, edge cases, and trade-offs.");
  if (!hasConcreteExample) improvementSuggestions.push("Add a real project or coursework example with a measurable outcome.");
  if (!hasTechnicalDepth) improvementSuggestions.push(`Incorporate deeper domain terminology and mechanisms for ${question.topic}.`);
  if (!improvementSuggestions.length) improvementSuggestions.push("Summarize the core trade-off concisely at the end to reinforce key points.");

  const weakTopics = overallScore < 72 ? [question.topic] : [];

  return {
    scores,
    overall_score: overallScore,
    feedback: overallScore >= 75
      ? `Solid response on ${question.topic}. You covered the main idea clearly; tightening trade-offs and measurable outcomes will make it even stronger.`
      : `Good starting point on ${question.topic}. Strengthen your response by walking step-by-step through the reasoning, technical trade-offs, and a concrete example.`,
    strengths,
    improvement_suggestions: improvementSuggestions,
    weak_topics: weakTopics,
    interpretation_note: "Structured rubric score based on clarity, technical depth, relevance, and concrete reasoning."
  };
}

// All /api/v1 routes require cryptographic Firebase ID token verification
router.use(requireFirebaseAuth, requireUser);

// --- Authentication & Profile ---
router.post("/auth/provision", (req, res) => {
  res.json(req.user);
});

router.get("/auth/me", (req, res) => {
  res.json(req.user);
});

router.get("/profile", (req, res) => {
  res.json({ profile: profilesStore.get(req.user.uid) || null });
});

router.put("/profile", (req, res) => {
  const body = req.body || {};
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const college = typeof body.college === "string" ? body.college.trim() : "";
  const degree = typeof body.degree === "string" ? body.degree.trim() : "";
  const department = typeof body.department === "string" ? body.department.trim() : "";
  const studyYear = typeof body.studyYear === "string" ? body.studyYear.trim() : "";
  const graduationYear = Number(body.graduationYear);
  const interests = typeof body.interests === "string" ? body.interests.trim().slice(0, 250) : "";

  if (fullName.length < 2 || fullName.length > 80) {
    return res.status(422).json({ detail: "Full name must be between 2 and 80 characters." });
  }
  if (!college || college.length > 150 || !degree || degree.length > 100 || department.length < 2 || department.length > 120) {
    return res.status(422).json({ detail: "Please provide valid college, degree, and department details." });
  }
  if (!["1", "2", "3", "4", "5"].includes(studyYear)) {
    return res.status(422).json({ detail: "Please select a valid study year." });
  }
  if (!Number.isInteger(graduationYear) || graduationYear < 1970 || graduationYear > new Date().getFullYear() + 10) {
    return res.status(422).json({ detail: "Please provide a valid graduation year." });
  }

  const existing = profilesStore.get(req.user.uid);
  const now = new Date().toISOString();
  const saved = {
    ownerUid: req.user.uid,
    fullName,
    college,
    degree,
    department,
    studyYear,
    graduationYear,
    interests,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  profilesStore.set(req.user.uid, saved);
  req.user.displayName = fullName;
  return res.json(saved);
});

// --- Career Recommendations ---
router.post("/career-recommendations", (req, res) => {
  const body = req.body || {};
  const degree = typeof body.degree === "string" ? body.degree.trim() : "";
  const department = typeof body.department === "string" ? body.department.trim() : "";
  const graduationYear = Number(body.graduation_year);
  const technicalSkills = Array.isArray(body.technical_skills) ? body.technical_skills.map(String) : [];
  const programmingLanguages = Array.isArray(body.programming_languages) ? body.programming_languages.map(String) : [];
  const interests = Array.isArray(body.interests) ? body.interests.map(String) : [];
  const preferredDomains = Array.isArray(body.preferred_domains) ? body.preferred_domains.map(String) : [];
  const careerGoals = Array.isArray(body.career_goals) ? body.career_goals.map(String).filter(Boolean) : [];
  const aptitudeScores = new Map(
    (body.aptitude_assessment?.scores || []).map((entry) => [entry.domain, Number(entry.score)])
  );

  if (degree.length < 2 || department.length < 2 || !Number.isInteger(graduationYear)) {
    return res.status(422).json({ detail: "Degree, department, and graduation year are required." });
  }
  if (careerGoals.length < 1) {
    return res.status(422).json({ detail: "Provide at least one career goal." });
  }

  const allSkills = [...technicalSkills, ...programmingLanguages];
  const educationTerms = [degree, department];

  const scored = CAREER_CATALOG.map((career) => {
    const preferredBoost = preferredDomains.includes(career.domain) ? 15 : 0;
    const interestMatch = Math.min(100, overlapScore([...interests, ...preferredDomains], career.interest_terms, 50) + preferredBoost);
    const skillTargets = [...career.core_skills, ...career.technologies];
    const technicalSkillMatch = overlapScore(allSkills, skillTargets, 40);
    const directEdu = overlapScore(educationTerms, career.education_terms, 45);
    const transferEdu = overlapScore(educationTerms, career.transferable_education_terms, 40);
    const educationMatch = Math.max(directEdu, Math.round(transferEdu * 0.9));
    const careerGoalMatch = Math.min(100, overlapScore(careerGoals, [...career.goal_terms, career.domain, career.title], 45) + preferredBoost);
    const aptitudeMatch = aptitudeScores.has(career.domain)
      ? Math.max(0, Math.min(100, Math.round(aptitudeScores.get(career.domain))))
      : Math.round((interestMatch + technicalSkillMatch) / 2);

    const compatibilityScore = Number((
      interestMatch * SCORE_WEIGHTS.interest_match +
      technicalSkillMatch * SCORE_WEIGHTS.technical_skill_match +
      educationMatch * SCORE_WEIGHTS.education_match +
      careerGoalMatch * SCORE_WEIGHTS.career_goal_match +
      aptitudeMatch * SCORE_WEIGHTS.aptitude_match
    ).toFixed(1));

    const normalizedUserSkills = allSkills.map(normalizeToken);
    const matchingSkills = skillTargets.filter((skill) =>
      normalizedUserSkills.some((u) => u.includes(normalizeToken(skill)) || normalizeToken(skill).includes(u))
    );
    const missingSkills = skillTargets.filter((skill) => !matchingSkills.includes(skill));
    const uniqueMatching = [...new Set(matchingSkills)];
    const uniqueMissing = [...new Set(missingSkills)];

    const learningDifficulty = uniqueMissing.length <= 3 ? "low" : uniqueMissing.length <= 6 ? "moderate" : "high";
    const timeline = [
      {
        duration_weeks: 3,
        focus: `Core Foundations in ${career.core_skills[0]}`,
        milestones: [
          `Complete foundational exercises in ${career.core_skills[0]}`,
          `Set up a practice repository using ${career.technologies[0]}`
        ]
      },
      {
        duration_weeks: 4,
        focus: `Applied Skills & ${career.technologies.slice(0, 2).join(" / ")}`,
        milestones: [
          `Build a guided project covering ${career.core_skills.slice(1, 3).join(" and ")}`,
          `Write automated tests or documented validation checks`
        ]
      },
      {
        duration_weeks: 5,
        focus: `Portfolio Capstone & Interview Readiness`,
        milestones: [
          `Ship a portfolio-ready ${career.title} project`,
          `Practice mock interviews for ${career.job_roles[0]} roles`
        ]
      }
    ];

    return {
      career_domain: career.domain,
      career_path: career.title,
      compatibility_score: compatibilityScore,
      score_breakdown: {
        interest_match: interestMatch,
        technical_skill_match: technicalSkillMatch,
        education_match: educationMatch,
        career_goal_match: careerGoalMatch,
        aptitude_match: aptitudeMatch
      },
      matching_skills: uniqueMatching,
      missing_skills: uniqueMissing,
      fit_explanation: `${career.title} aligns with your ${degree} (${department}) background and stated goals (${careerGoals.slice(0, 2).join(", ")}), with ${uniqueMatching.length} matching skills and a clear path to close ${uniqueMissing.length} remaining gaps.`,
      learning_difficulty: learningDifficulty,
      difficulty_explanation: learningDifficulty === "low"
        ? `You already have strong overlap with core ${career.domain} prerequisites.`
        : learningDifficulty === "moderate"
          ? `Building steady hands-on experience in ${uniqueMissing.slice(0, 3).join(", ")} will prepare you for entry-level roles.`
          : `This path introduces several new tools (${uniqueMissing.slice(0, 3).join(", ")}), so a structured multi-month roadmap is recommended.`,
      required_technologies: career.technologies,
      beginner_projects: [
        {
          title: `${career.title} Starter App`,
          description: `Build a practical starter project applying ${career.core_skills.slice(0, 3).join(", ")} with clear setup instructions and reproducible examples.`,
          skills_practiced: career.core_skills.slice(0, 3)
        },
        {
          title: `${career.domain} Case Study`,
          description: `Solve a realistic campus or industry scenario using ${career.technologies.slice(0, 3).join(", ")} and document design trade-offs.`,
          skills_practiced: career.technologies.slice(0, 3)
        }
      ],
      verified_certifications: career.certifications,
      verified_learning_resources: career.resources,
      relevant_job_roles: career.job_roles,
      preparation_timeline_weeks: 12,
      preparation_timeline: timeline
    };
  });

  scored.sort((a, b) => b.compatibility_score - a.compatibility_score);
  const top5 = scored.slice(0, 5);

  const responsePayload = {
    recommendation_id: crypto.randomUUID(),
    generated_at: new Date().toISOString(),
    score_weights: SCORE_WEIGHTS,
    scoring_note: "Ranked using weighted interest, technical skill, education, career goal, and aptitude alignment across 16 curated domains.",
    recommendations: top5,
    usage: {
      model: "careeros-scoring-engine",
      prompt_tokens: 0,
      output_tokens: 0,
      total_tokens: 0
    }
  };

  const history = getUserList(recommendationsStore, req.user.uid);
  history.unshift(responsePayload);
  return res.status(201).json(responsePayload);
});

router.get("/career-recommendations", (req, res) => {
  const limit = parseLimit(req.query.limit, 5, 25);
  const history = getUserList(recommendationsStore, req.user.uid);
  res.json({ items: history.slice(0, limit) });
});

// --- Skill Gap Analysis ---
router.post("/skill-gaps/analyze", (req, res) => {
  const body = req.body || {};
  const career = findCatalogByDomain(body.career_domain);
  if (!career) {
    return res.status(422).json({ detail: "Select a supported career domain." });
  }
  const currentSkills = Array.isArray(body.current_skills) ? body.current_skills : [];
  const currentMap = new Map();
  for (const item of currentSkills) {
    if (!item || typeof item.skill !== "string") continue;
    const prof = item.proficiency;
    if (!["beginner", "intermediate", "advanced"].includes(prof)) {
      return res.status(422).json({ detail: "Current skills must use beginner, intermediate, or advanced proficiency." });
    }
    currentMap.set(normalizeToken(item.skill), { skill: item.skill.trim(), proficiency: prof });
  }

  const requiredNames = [...new Set([...career.core_skills, ...career.technologies])];
  const matchedInputKeys = new Set();

  const requiredSkills = requiredNames.map((skillName, index) => {
    const normReq = normalizeToken(skillName);
    let found = currentMap.get(normReq);
    if (!found) {
      for (const [key, val] of currentMap.entries()) {
        if (key.includes(normReq) || normReq.includes(key)) {
          found = val;
          matchedInputKeys.add(key);
          break;
        }
      }
    } else {
      matchedInputKeys.add(normReq);
    }

    const currentProf = found ? found.proficiency : "not_started";
    const requiredProf = index < 4 ? "intermediate" : "beginner";
    const currentNum = PROFICIENCY_LEVELS[currentProf];
    const reqNum = PROFICIENCY_LEVELS[requiredProf];
    const matchPct = Math.min(100, Math.round((currentNum / reqNum) * 100));
    const gapSteps = Math.max(0, reqNum - currentNum);
    const estimatedHours = gapSteps === 0 ? 0 : gapSteps * (index < 3 ? 16 : 12);
    const priority = gapSteps >= 2 ? "high" : gapSteps === 1 ? "medium" : "low";

    return {
      skill: skillName,
      current_proficiency: currentProf,
      required_proficiency: requiredProf,
      priority,
      estimated_learning_hours: estimatedHours,
      match_percentage: matchPct
    };
  });

  const strongSkills = requiredSkills.filter((item) => item.match_percentage >= 100);
  const missingSkills = requiredSkills.filter((item) => item.current_proficiency === "not_started");
  const beginnerSkills = requiredSkills.filter((item) => item.current_proficiency === "beginner");
  const intermediateSkills = requiredSkills.filter((item) => item.current_proficiency === "intermediate");
  const advancedSkills = requiredSkills.filter((item) => item.current_proficiency === "advanced");
  const totalHours = requiredSkills.reduce((sum, item) => sum + item.estimated_learning_hours, 0);
  const avgMatch = requiredSkills.length
    ? Math.round(requiredSkills.reduce((sum, item) => sum + item.match_percentage, 0) / requiredSkills.length)
    : 0;

  const priorityRank = { high: 0, medium: 1, low: 2 };
  const recommendedLearningOrder = requiredSkills
    .filter((item) => item.match_percentage < 100)
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .map((item) => item.skill);

  const unmatchedSkills = [...currentMap.entries()]
    .filter(([key]) => !matchedInputKeys.has(key))
    .map(([, val]) => val.skill);

  return res.json({
    career_domain: career.domain,
    career_path: career.title,
    skill_match_percentage: avgMatch,
    total_estimated_learning_hours: totalHours,
    strong_skills: strongSkills,
    missing_skills: missingSkills,
    beginner_skills: beginnerSkills,
    intermediate_skills: intermediateSkills,
    advanced_skills: advancedSkills,
    required_skills: requiredSkills,
    recommended_learning_order: recommendedLearningOrder,
    unmatched_skills: unmatchedSkills
  });
});

// --- Learning Roadmaps ---
router.post("/roadmaps", (req, res) => {
  const body = req.body || {};
  const career = findCatalogByDomain(body.career_domain);
  if (!career) {
    return res.status(422).json({ detail: "Select a supported career domain." });
  }
  const duration = body.duration;
  if (!PRESET_DAYS[duration] && duration !== "custom") {
    return res.status(422).json({ detail: "Select a valid roadmap duration." });
  }
  const customDurationDays = body.custom_duration_days !== undefined && body.custom_duration_days !== null
    ? Number(body.custom_duration_days)
    : null;
  if (duration === "custom" && (!Number.isInteger(customDurationDays) || customDurationDays < 7 || customDurationDays > 365)) {
    return res.status(422).json({ detail: "Custom roadmaps require custom_duration_days between 7 and 365." });
  }
  const studyHoursPerWeek = Math.max(2, Math.min(40, Number(body.study_hours_per_week) || 8));
  const focusNotes = typeof body.focus_notes === "string" ? body.focus_notes.trim().slice(0, 1000) : "";
  const currentSkills = Array.isArray(body.current_skills) ? body.current_skills : [];

  const roadmap = buildRoadmap(career, {
    duration,
    customDurationDays,
    currentSkills,
    studyHoursPerWeek,
    focusNotes
  });
  const history = getUserList(roadmapsStore, req.user.uid);
  history.unshift(roadmap);
  return res.status(201).json(roadmap);
});

router.get("/roadmaps", (req, res) => {
  const limit = parseLimit(req.query.limit, 20, 50);
  const history = getUserList(roadmapsStore, req.user.uid);
  res.json({ items: history.slice(0, limit) });
});

router.patch("/roadmaps/:roadmapId/progress", (req, res) => {
  const history = getUserList(roadmapsStore, req.user.uid);
  const roadmap = history.find((item) => item.roadmap_id === req.params.roadmapId);
  if (!roadmap) {
    return res.status(404).json({ detail: "Roadmap not found." });
  }
  const { item_type: itemType, item_id: itemId, completed } = req.body || {};
  if (typeof itemId !== "string" || typeof completed !== "boolean") {
    return res.status(422).json({ detail: "Valid item_id and completed status are required." });
  }

  let updated = false;
  if (itemType === "certification") {
    const validCert = roadmap.certifications.some((c) => c.resource_id === itemId);
    if (validCert) {
      const set = new Set(roadmap.progress.completed_certification_ids || []);
      if (completed) set.add(itemId);
      else set.delete(itemId);
      roadmap.progress.completed_certification_ids = [...set];
      updated = true;
    }
  } else if (itemType === "project") {
    const project = roadmap.projects.find((p) => p.id === itemId);
    if (project) {
      project.completed = completed;
      updated = true;
    }
  } else {
    for (const week of roadmap.weekly_plans) {
      if (itemType === "task") {
        const task = week.daily_tasks.find((t) => t.id === itemId);
        if (task) {
          task.completed = completed;
          updated = true;
          break;
        }
      } else if (itemType === "assignment" && week.practical_assignment.id === itemId) {
        week.practical_assignment.completed = completed;
        updated = true;
        break;
      } else if (itemType === "milestone" && week.milestone.id === itemId) {
        week.milestone.completed = completed;
        updated = true;
        break;
      } else if (itemType === "assessment" && week.assessment.id === itemId) {
        week.assessment.completed = completed;
        updated = true;
        break;
      }
    }
  }

  if (!updated) {
    return res.status(404).json({ detail: "Roadmap item not found." });
  }

  recalcRoadmapProgress(roadmap);
  return res.json(roadmap);
});

router.post("/roadmaps/:roadmapId/regenerate", (req, res) => {
  const history = getUserList(roadmapsStore, req.user.uid);
  const existing = history.find((item) => item.roadmap_id === req.params.roadmapId);
  if (!existing) {
    return res.status(404).json({ detail: "Roadmap not found." });
  }
  const career = findCatalogByDomain(existing.career_domain);
  if (!career) {
    return res.status(422).json({ detail: "Career domain is no longer available." });
  }
  existing.status = "superseded";
  existing.updated_at = new Date().toISOString();

  const body = req.body || {};
  const nextRoadmap = buildRoadmap(career, {
    duration: existing.duration,
    customDurationDays: existing.duration === "custom" ? existing.duration_days : null,
    currentSkills: Array.isArray(body.current_skills) ? body.current_skills : [],
    studyHoursPerWeek: existing.weekly_study_hours,
    focusNotes: typeof body.focus_notes === "string" ? body.focus_notes.trim().slice(0, 1000) : "",
    sourceRoadmapId: existing.roadmap_id
  });
  history.unshift(nextRoadmap);
  return res.status(201).json(nextRoadmap);
});

// --- Mock Interviews ---
router.post("/interviews", (req, res) => {
  const body = req.body || {};
  const category = body.category;
  const difficulty = body.difficulty;
  const questionCount = Number(body.question_count) || 5;

  if (!INTERVIEW_QUESTIONS[category]) {
    return res.status(422).json({ detail: "Select a supported interview category." });
  }
  if (!["beginner", "intermediate", "advanced"].includes(difficulty)) {
    return res.status(422).json({ detail: "Select a valid interview difficulty." });
  }
  if (!Number.isInteger(questionCount) || questionCount < 3 || questionCount > 10) {
    return res.status(422).json({ detail: "Question count must be between 3 and 10." });
  }

  const bank = INTERVIEW_QUESTIONS[category];
  const fallbackBank = INTERVIEW_QUESTIONS.technical;
  const selected = [];
  for (let i = 0; i < questionCount; i += 1) {
    const source = bank[i] || fallbackBank[i % fallbackBank.length];
    const diffPrefix = difficulty === "advanced"
      ? "[Deep Dive] "
      : difficulty === "intermediate"
        ? "[Applied] "
        : "";
    selected.push({
      question_id: `q-${i + 1}`,
      prompt: `${diffPrefix}${source.prompt}`,
      topic: source.topic,
      answer: null,
      evaluation: null
    });
  }

  const now = new Date().toISOString();
  const session = {
    interview_id: crypto.randomUUID(),
    ownerUid: req.user.uid,
    category,
    difficulty,
    question_count: questionCount,
    answered_count: 0,
    current_question_number: 1,
    status: "in_progress",
    questions: selected,
    report: null,
    created_at: now,
    updated_at: now
  };
  const history = getUserList(interviewsStore, req.user.uid);
  history.unshift(session);
  const { ownerUid: _owner, ...publicSession } = session;
  return res.status(201).json(publicSession);
});

router.get("/interviews", (req, res) => {
  const limit = parseLimit(req.query.limit, 20, 50);
  const history = getUserList(interviewsStore, req.user.uid);
  const items = history.slice(0, limit).map((session) => ({
    interview_id: session.interview_id,
    category: session.category,
    difficulty: session.difficulty,
    question_count: session.question_count,
    answered_count: session.answered_count,
    status: session.status,
    overall_score: session.report ? session.report.overall_score : null,
    created_at: session.created_at,
    updated_at: session.updated_at
  }));
  res.json({ items });
});

router.get("/interviews/:interviewId", (req, res) => {
  const history = getUserList(interviewsStore, req.user.uid);
  const session = history.find((item) => item.interview_id === req.params.interviewId);
  if (!session) {
    return res.status(404).json({ detail: "Interview session not found." });
  }
  const { ownerUid: _owner, ...publicSession } = session;
  return res.json(publicSession);
});

router.post("/interviews/:interviewId/answers", (req, res) => {
  const history = getUserList(interviewsStore, req.user.uid);
  const session = history.find((item) => item.interview_id === req.params.interviewId);
  if (!session) {
    return res.status(404).json({ detail: "Interview session not found." });
  }
  const { question_id: questionId, answer } = req.body || {};
  if (typeof questionId !== "string" || typeof answer !== "string" || !answer.trim() || answer.length > 6000) {
    return res.status(422).json({ detail: "Provide a non-empty answer up to 6000 characters." });
  }
  const question = session.questions.find((q) => q.question_id === questionId);
  if (!question) {
    return res.status(404).json({ detail: "Question not found in this session." });
  }
  question.answer = answer.trim();
  question.evaluation = evaluateInterviewAnswer(question, question.answer);
  session.answered_count = session.questions.filter((q) => Boolean(q.answer)).length;
  const nextIdx = session.questions.findIndex((q) => !q.answer);
  session.current_question_number = nextIdx === -1 ? null : nextIdx + 1;
  session.updated_at = new Date().toISOString();
  const { ownerUid: _owner, ...publicSession } = session;
  return res.json(publicSession);
});

router.post("/interviews/:interviewId/complete", (req, res) => {
  const history = getUserList(interviewsStore, req.user.uid);
  const session = history.find((item) => item.interview_id === req.params.interviewId);
  if (!session) {
    return res.status(404).json({ detail: "Interview session not found." });
  }
  const evaluated = session.questions.filter((q) => q.evaluation);
  if (!evaluated.length) {
    return res.status(422).json({ detail: "Answer at least one question before completing the interview." });
  }

  const dims = ["technical_accuracy", "clarity", "relevance", "problem_solving", "communication_quality"];
  const dimensionScores = {};
  for (const dim of dims) {
    const avg = evaluated.reduce((sum, q) => sum + q.evaluation.scores[dim], 0) / evaluated.length;
    dimensionScores[dim] = Math.round((avg / 5) * 100);
  }
  const overallScore = Math.round(
    evaluated.reduce((sum, q) => sum + q.evaluation.overall_score, 0) / evaluated.length
  );
  const strengths = [...new Set(evaluated.flatMap((q) => q.evaluation.strengths))].slice(0, 5);
  const weakTopics = [...new Set(evaluated.flatMap((q) => q.evaluation.weak_topics))];
  const roadmapTopics = weakTopics.length ? weakTopics : [evaluated[0].topic, evaluated[evaluated.length - 1].topic];

  session.status = "completed";
  session.current_question_number = null;
  session.updated_at = new Date().toISOString();
  session.report = {
    overall_score: overallScore,
    dimension_scores: dimensionScores,
    performance_summary: `You completed ${evaluated.length} of ${session.question_count} ${session.category.replace(/_/g, " ")} (${session.difficulty}) questions with an overall rubric score of ${overallScore}%.`,
    strengths: strengths.length ? strengths : ["Completed structured mock interview practice."],
    weak_topics: weakTopics,
    improvement_roadmap: roadmapTopics.slice(0, 4).map((topic) => ({
      title: `Strengthen ${topic}`,
      action: `Review core principles for ${topic}, prepare one STAR or architecture example, and rehearse a concise 90-second explanation.`,
      success_signal: `Can explain ${topic} trade-offs and edge cases clearly without hesitation.`
    })),
    completed_at: session.updated_at,
    interpretation_note: "Mock interview scores reflect answer structure, clarity, and domain specificity rather than hiring outcomes."
  };

  const { ownerUid: _owner, ...publicSession } = session;
  return res.json(publicSession);
});

router.delete("/interviews/:interviewId", (req, res) => {
  const history = getUserList(interviewsStore, req.user.uid);
  const idx = history.findIndex((item) => item.interview_id === req.params.interviewId);
  if (idx === -1) {
    return res.status(404).json({ detail: "Interview session not found." });
  }
  history.splice(idx, 1);
  return res.status(204).end();
});

// --- Resumes & Resume Analysis ---
router.get("/resumes", (req, res) => {
  const list = getUserList(resumesStore, req.user.uid).map(({ buffer: _b, extractedText: _t, ...meta }) => meta);
  res.json({ items: list });
});

router.post("/resumes", (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ detail: "Resume must be no larger than 10 MB." });
      }
      return res.status(400).json({ detail: "Could not process uploaded resume file." });
    }
    const file = req.file;
    if (!file) {
      return res.status(422).json({ detail: "Attach a PDF, DOCX, or TXT resume file." });
    }
    const originalName = String(file.originalname || "resume").replace(/[^\w.\- ()]/g, "_").slice(0, 180);
    if (!ALLOWED_RESUME_MIME_TYPES.has(file.mimetype)) {
      return res.status(415).json({ detail: "Upload a PDF, DOCX, or TXT resume with a matching content type." });
    }
    const id = crypto.randomUUID();
    const extractedText = extractReadableText(file.buffer, file.mimetype);
    const record = {
      id,
      ownerUid: req.user.uid,
      originalName,
      contentType: file.mimetype,
      size: file.size,
      storagePath: `users/${req.user.uid}/documents/${id}`,
      createdAt: new Date().toISOString(),
      buffer: file.buffer,
      extractedText
    };
    const list = getUserList(resumesStore, req.user.uid);
    list.unshift(record);
    const { buffer: _b, extractedText: _t, ...publicMeta } = record;
    return res.status(201).json(publicMeta);
  });
});

router.get("/resumes/:documentId", (req, res) => {
  const list = getUserList(resumesStore, req.user.uid);
  const record = list.find((item) => item.id === req.params.documentId);
  if (!record) {
    return res.status(404).json({ detail: "Resume not found." });
  }
  res.setHeader("Content-Type", record.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${record.originalName.replace(/"/g, "")}"`);
  return res.send(record.buffer);
});

router.delete("/resumes/:documentId", (req, res) => {
  const list = getUserList(resumesStore, req.user.uid);
  const idx = list.findIndex((item) => item.id === req.params.documentId);
  if (idx === -1) {
    return res.status(404).json({ detail: "Resume not found." });
  }
  list.splice(idx, 1);
  return res.status(204).end();
});

router.post("/resumes/:documentId/analyze", (req, res) => {
  const list = getUserList(resumesStore, req.user.uid);
  const record = list.find((item) => item.id === req.params.documentId);
  if (!record) {
    return res.status(404).json({ detail: "Resume not found." });
  }
  const careerDomains = Array.isArray(req.body?.career_domains) && req.body.career_domains.length
    ? req.body.career_domains.slice(0, 5)
    : ["Software Development"];

  const text = record.extractedText || "";
  const words = text.split(/\s+/).filter(Boolean);
  const allKnownSkills = [...new Set(CAREER_CATALOG.flatMap((c) => [...c.core_skills, ...c.technologies]))];
  const lowerText = text.toLowerCase();
  const detectedSkills = allKnownSkills.filter((skill) => lowerText.includes(skill.toLowerCase()));
  const profile = profilesStore.get(req.user.uid);

  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = text.match(/(?:\+?\d[\d\s\-()]{8,16}\d)/);

  const missingSections = [];
  if (!/summary|objective|profile/i.test(text)) missingSections.push("professional_summary");
  if (!/project/i.test(text)) missingSections.push("projects");
  if (!/certif/i.test(text)) missingSections.push("certifications");

  const careerRoleMatches = careerDomains
    .map((domain) => findCatalogByDomain(domain))
    .filter(Boolean)
    .map((career) => {
      const targets = [...new Set([...career.core_skills, ...career.technologies])];
      const matching = targets.filter((t) => detectedSkills.some((s) => s.toLowerCase() === t.toLowerCase()));
      const missing = targets.filter((t) => !matching.includes(t));
      return {
        career_domain: career.domain,
        career_path: career.title,
        matching_skills: matching,
        missing_skills: missing
      };
    });

  return res.json({
    resume_id: record.id,
    original_name: record.originalName,
    analyzed_at: new Date().toISOString(),
    personal_details: {
      full_name: profile?.fullName || req.user.displayName || null,
      email: emailMatch ? emailMatch[0] : req.user.email,
      phone: phoneMatch ? phoneMatch[0] : null,
      location: null,
      links: []
    },
    professional_summary: profile
      ? `${profile.degree} student in ${profile.department} at ${profile.college} (Class of ${profile.graduationYear}).`
      : "Candidate resume uploaded for structured skill and career-domain alignment review.",
    education: profile
      ? [{
        qualification: profile.degree,
        institution: profile.college,
        dates: `Expected ${profile.graduationYear}`,
        details: [profile.department]
      }]
      : [],
    skills: detectedSkills.length ? detectedSkills : ["Problem solving", "Git"],
    projects: [],
    experience: [],
    certifications: [],
    missing_sections: missingSections,
    readability_assessment: words.length > 750 ? "dense" : words.length > 180 ? "clear" : "moderate",
    readability_notes: "Use concise action-oriented bullet points with measurable impact, clear section headings, and consistent date formatting.",
    formatting_issues: words.length < 80
      ? ["Limited plain text was extracted; verify your PDF is text-based rather than a scanned image."]
      : [],
    language_issues: [],
    improvement_recommendations: [
      "Quantify outcomes in project and experience bullets (latency, users, accuracy, or time saved).",
      "Highlight target role keywords in a dedicated Technical Skills section.",
      "Include links to a GitHub repository or live portfolio demonstrating your strongest projects."
    ],
    improved_resume_draft: [
      (profile?.fullName || req.user.displayName || "STUDENT NAME").toUpperCase(),
      req.user.email || "",
      "",
      "SUMMARY",
      `Motivated ${profile?.degree || "computing"} student focused on ${careerDomains.join(", ")} with hands-on project experience.`,
      "",
      "TECHNICAL SKILLS",
      (detectedSkills.length ? detectedSkills : ["Python", "JavaScript", "SQL", "Git"]).join(", "),
      "",
      "EDUCATION",
      profile ? `${profile.degree}, ${profile.department} — ${profile.college} (Expected ${profile.graduationYear})` : "Add your degree, institution, and expected graduation year.",
      "",
      "PROJECTS",
      "- Describe 2-3 projects with problem statement, technologies used, and measurable result."
    ].join("\n"),
    career_role_matches: careerRoleMatches,
    extracted_page_count: 1,
    extracted_word_count: Math.max(1, words.length),
    text_was_truncated: false,
    limitations: "Automated text extraction works best on text-based PDF, DOCX, and TXT resumes."
  });
});

// --- Job Description Analyzer ---
router.post("/job-descriptions/analyze", (req, res) => {
  const body = req.body || {};
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (description.length < 50 || description.length > 12000) {
    return res.status(422).json({ detail: "Job description must be between 50 and 12,000 characters." });
  }
  const resumeId = typeof body.resume_id === "string" && body.resume_id ? body.resume_id : null;
  const userResumes = getUserList(resumesStore, req.user.uid);
  const selectedResume = resumeId ? userResumes.find((r) => r.id === resumeId) : null;

  const firstLine = description.split(/\r?\n/).find((line) => line.trim().length > 2) || "Target Role";
  const jobTitle = firstLine.trim().slice(0, 120);

  const allSkills = [...new Set(CAREER_CATALOG.flatMap((c) => [...c.core_skills, ...c.technologies]))];
  const lowerDesc = description.toLowerCase();
  const requiredSkills = allSkills.filter((skill) => lowerDesc.includes(skill.toLowerCase()));
  const finalRequiredSkills = requiredSkills.length ? requiredSkills : ["Problem solving", "Git", "Testing"];

  const profile = profilesStore.get(req.user.uid);
  const candidateContext = [
    selectedResume?.extractedText || "",
    profile?.interests || "",
    profile?.degree || "",
    profile?.department || ""
  ].join(" ").toLowerCase();

  const matchingSkills = finalRequiredSkills.filter((skill) => candidateContext.includes(skill.toLowerCase()));
  const missingSkills = finalRequiredSkills.filter((skill) => !matchingSkills.includes(skill));

  const analysis = {
    analysis_id: crypto.randomUUID(),
    description,
    job_title: jobTitle,
    required_skills: finalRequiredSkills,
    qualifications: [
      "Relevant degree or equivalent practical software/engineering coursework",
      "Portfolio projects demonstrating core role competencies"
    ],
    experience_requirements: [
      "Hands-on project, internship, or lab experience applying core stack technologies"
    ],
    responsibilities: [
      "Design, implement, and test maintainable features aligned with team standards",
      "Collaborate through code reviews, documentation, and iterative debugging"
    ],
    keywords: finalRequiredSkills.slice(0, 12),
    matching_skills: matchingSkills,
    missing_skills: missingSkills,
    matching_qualifications: profile ? [`${profile.degree} (${profile.department})`] : [],
    missing_qualifications: profile ? [] : ["Complete your student profile to compare academic qualifications."],
    matching_experience_requirements: selectedResume ? ["Uploaded resume included for comparison."] : [],
    missing_experience_requirements: selectedResume ? [] : ["Upload a resume to evaluate project and internship alignment."],
    preparation_plan: [
      {
        title: `Close Priority Skill Gaps (${missingSkills.slice(0, 3).join(", ") || "Core Review"})`,
        action: `Focus your next 2 weeks of study on ${missingSkills.slice(0, 3).join(", ") || finalRequiredSkills.slice(0, 2).join(", ")} with one small working demo.`,
        rationale: "Directly addresses requirements mentioned in the job description."
      },
      {
        title: "Tailor Resume & Project Bullets",
        action: `Align your resume summary and project descriptions to highlight ${finalRequiredSkills.slice(0, 4).join(", ")} with measurable outcomes.`,
        rationale: "Improves clarity for both technical reviewers and recruiting screens."
      },
      {
        title: "Run Targeted Mock Interviews",
        action: `Complete a 5-question technical and project-based mock interview focused on ${jobTitle}.`,
        rationale: "Builds confidence articulating architecture choices and debugging trade-offs."
      }
    ],
    resume_id: selectedResume ? selectedResume.id : null,
    analyzed_at: new Date().toISOString(),
    limitations: "Comparison is based on skills extracted from the pasted description, your saved profile, and any selected resume."
  };

  const history = getUserList(jobDescriptionsStore, req.user.uid);
  history.unshift(analysis);
  return res.status(201).json(analysis);
});

router.get("/job-descriptions", (req, res) => {
  const limit = parseLimit(req.query.limit, 20, 50);
  const history = getUserList(jobDescriptionsStore, req.user.uid);
  res.json({ items: history.slice(0, limit) });
});

router.delete("/job-descriptions/:analysisId", (req, res) => {
  const history = getUserList(jobDescriptionsStore, req.user.uid);
  const idx = history.findIndex((item) => item.analysis_id === req.params.analysisId);
  if (idx === -1) {
    return res.status(404).json({ detail: "Job description analysis not found." });
  }
  history.splice(idx, 1);
  return res.status(204).end();
});

// --- Student Placement Opportunities ---
router.get("/placement/student/drives", (_req, res) => {
  res.json([]);
});

router.get("/placement/student/applications", (req, res) => {
  res.json(getUserList(studentApplicationsStore, req.user.uid));
});

router.post("/placement/student/drives/:driveId/applications", (req, res) => {
  return res.status(404).json({ detail: "Placement drive not found." });
});

module.exports = router;
