const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const {
  checkSupabaseHealth,
  getPublicSupabaseConfig,
  getSupabaseConfigDiagnostics
} = require("./supabase-client");
const { requireSupabaseAuth, requireRole, requireCollegeOfficer } = require("./supabase-auth");
const { CAREER_CATALOG, INTERVIEW_QUESTIONS } = require("./career-data");
const {
  COURSE_CATEGORIES,
  VERIFIED_COURSES,
  PREDEFINED_ROADMAPS,
  getCourseById,
  getCoursesByIds,
  getPredefinedPathById,
  findPredefinedPathByDomainOrTitle,
  matchCoursesForTopic,
  hydratePredefinedPath,
  listUniqueProviders,
  listRoadmapCategories,
  listRoadmapTechnologies
} = require("./learning-catalog");
const {
  initSupabaseDatabase,
  getPersistenceStatus,
  ensureCatalogSeeded,
  getOrCreateUserProfile,
  getStudentProfile,
  saveStudentProfile,
  saveRoadmap,
  listRoadmapsByOwner,
  getRoadmapByOwner,
  deleteRoadmapByOwner,
  listSavedCoursesByOwner,
  saveCourseForOwner,
  unsaveCourseForOwner,
  listCourseEnrollmentsByOwner,
  getCourseEnrollmentByOwner,
  upsertCourseEnrollmentForOwner,
  recordProgressEvent,
  listProgressEventsByOwner,
  saveFileMetadata,
  listFilesByOwner,
  getFileByOwner,
  getFileRecordForSignedVerification,
  deleteFileMetadataByOwner,
  saveRecommendation,
  listRecommendationsByOwner,
  saveJobDescription,
  listJobDescriptionsByOwner,
  deleteJobDescriptionByOwner,
  saveInterview,
  listInterviewsByOwner,
  getInterviewByOwner,
  deleteInterviewByOwner,
  listApplicationsByOwner,
  recordAiUsage,
  recordAuditLog
} = require("./supabase-store");
const {
  MAX_UPLOAD_BYTES,
  getSupabaseStorageStatus,
  ensurePrivateBuckets,
  normalizeCategory,
  validateUploadedFile,
  verifyLocalDownloadToken,
  uploadPrivateObject,
  createTemporarySignedUrl,
  downloadPrivateObject,
  deletePrivateObject
} = require("./supabase-storage");
const {
  getGeminiStatus,
  generatePersonalizedRoadmapWithGemini,
  analyzeSkillGapWithGemini,
  analyzeResumeWithGemini,
  analyzeJobDescriptionWithGemini,
  evaluateInterviewAnswerWithGemini
} = require("./gemini-service");

const router = express.Router();

// Initialize Supabase PostgreSQL check and seed catalog when Supabase credentials are available
initSupabaseDatabase()
  .then((status) => {
    if (status.connected) {
      return ensureCatalogSeeded(VERIFIED_COURSES);
    }
    return false;
  })
  .catch(() => {});

// Probe private Supabase Storage buckets on startup (non-blocking)
ensurePrivateBuckets().catch(() => {});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES }
});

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

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function normalizeToken(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim();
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
  const latin = buffer.toString("latin1");
  const chunks = latin.match(/[A-Za-z0-9@.+/#:,()_\- ]{4,}/g) || [];
  return chunks
    .filter((chunk) => !/^(obj|endobj|stream|endstream|xref|trailer|FlateDecode)$/i.test(chunk.trim()))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function findCatalogByDomain(domain) {
  if (!domain) return null;
  const exact = CAREER_CATALOG.find((item) => item.domain === domain);
  if (exact) return exact;
  const norm = normalizeToken(domain);
  return (
    CAREER_CATALOG.find(
      (item) => normalizeToken(item.domain) === norm || normalizeToken(item.title) === norm
    ) || null
  );
}

function recalcRoadmapProgress(roadmap) {
  let total = 0;
  let completed = 0;

  if (Array.isArray(roadmap.stages)) {
    for (const stage of roadmap.stages) {
      for (const topic of stage.topics || []) {
        total += 1;
        if (topic.completed) completed += 1;
      }
    }
  }

  for (const week of roadmap.weekly_plans || []) {
    for (const task of week.daily_tasks || []) {
      total += 1;
      if (task.completed) completed += 1;
    }
    if (week.practical_assignment) {
      total += 1;
      if (week.practical_assignment.completed) completed += 1;
    }
    if (week.milestone) {
      total += 1;
      if (week.milestone.completed) completed += 1;
    }
    if (week.assessment) {
      total += 1;
      if (week.assessment.completed) completed += 1;
    }
  }

  for (const project of roadmap.projects || []) {
    total += 1;
    if (project.completed) completed += 1;
  }

  const certIds = roadmap.progress?.completed_certification_ids || [];
  const certs = Array.isArray(roadmap.certifications) ? roadmap.certifications : [];
  total += certs.length;
  completed += certIds.length;

  const completedCourseIds = roadmap.progress?.completed_course_ids || [];

  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  roadmap.progress = {
    percentage,
    completed_items: completed,
    total_items: total,
    completed_certification_ids: certIds,
    completed_course_ids: completedCourseIds
  };

  if (roadmap.status !== "archived" && roadmap.status !== "superseded") {
    roadmap.status = percentage === 100 && total > 0 ? "completed" : "active";
  }
  roadmap.updated_at = new Date().toISOString();
}

function hydrateRoadmapCourses(roadmap) {
  if (!roadmap) return roadmap;
  const copy = JSON.parse(JSON.stringify(roadmap));
  const pathId = copy.path_id || findPredefinedPathByDomainOrTitle(copy.career_path || copy.career_domain)?.path_id || null;

  if (Array.isArray(copy.stages)) {
    copy.stages = copy.stages.map((stage) => ({
      ...stage,
      topics: (stage.topics || []).map((topic) => {
        const ids = Array.isArray(topic.recommended_course_ids) ? topic.recommended_course_ids : [];
        const courses = ids.length
          ? getCoursesByIds(ids)
          : matchCoursesForTopic(topic.title, topic.subtopics || [], pathId, 2);
        return {
          ...topic,
          recommended_course_ids: courses.map((c) => c.course_id),
          recommended_courses: courses
        };
      })
    }));
  }

  if (Array.isArray(copy.weekly_plans)) {
    copy.weekly_plans = copy.weekly_plans.map((week) => {
      const ids = Array.isArray(week.recommended_course_ids) ? week.recommended_course_ids : [];
      const courses = ids.length
        ? getCoursesByIds(ids)
        : matchCoursesForTopic(
            week.learning_topics?.[0] || week.weekly_goal || copy.career_path,
            [...(week.learning_topics || []), ...(week.technologies || [])],
            pathId,
            2
          );
      return {
        ...week,
        recommended_course_ids: courses.map((c) => c.course_id),
        recommended_courses: courses
      };
    });
  }

  const topIds = Array.isArray(copy.recommended_course_ids) ? copy.recommended_course_ids : [];
  const topCourses = topIds.length
    ? getCoursesByIds(topIds)
    : matchCoursesForTopic(copy.career_path || copy.career_domain, copy.technologies || [], pathId, 4);
  copy.recommended_course_ids = topCourses.map((c) => c.course_id);
  copy.recommended_courses = topCourses;
  return copy;
}

function buildDeterministicRoadmapFromPath(pathDef, career, options) {
  const {
    duration = "90_days",
    customDurationDays = null,
    currentSkills = [],
    studyHoursPerWeek = 8,
    focusNotes = "",
    sourceRoadmapId = null,
    generationSource = "fallback",
    generationNotice = null,
    targetJob = null
  } = options;

  const durationDays = duration === "custom" ? customDurationDays : (PRESET_DAYS[duration] || 90);
  const durationLabel = duration === "custom"
    ? `${durationDays}-day custom plan`
    : (DURATION_LABELS[duration] || pathDef?.estimated_duration || "90-day plan");
  const weekCount = Math.max(2, Math.min(12, Math.ceil(durationDays / 7)));

  const title = targetJob || pathDef?.title || career?.title || "Software Developer";
  const domain = pathDef?.domain || career?.domain || title;
  const technologies = pathDef?.technologies || career?.technologies || ["Git", "SQL"];
  const coreSkills = pathDef?.core_skills || career?.core_skills || technologies;
  const pathId = pathDef?.path_id || null;

  const normalizedCurrent = new Set(currentSkills.map((s) => normalizeToken(s.skill)));
  const skillPool = [...new Set([...coreSkills, ...technologies])];
  const currentStrengths = skillPool.filter((skill) => normalizedCurrent.has(normalizeToken(skill)));
  const priorityGaps = skillPool.filter((skill) => !normalizedCurrent.has(normalizeToken(skill)));
  const prioritizedSkills = [...priorityGaps, ...currentStrengths];

  const stages = pathDef
    ? pathDef.stages.map((stage) => ({
        stage_id: stage.stage_id,
        title: stage.title,
        description: stage.description,
        topics: stage.topics.map((topic) => ({
          ...topic,
          completed: false,
          recommended_courses: getCoursesByIds(topic.recommended_course_ids)
        }))
      }))
    : [
        {
          stage_id: "stage-1",
          title: `${title} Core Foundations`,
          description: `Establish fundamentals in ${prioritizedSkills.slice(0, 3).join(", ")}.`,
          topics: prioritizedSkills.slice(0, 3).map((skill, idx) => {
            const matched = matchCoursesForTopic(skill, technologies, pathId, 2);
            return {
              topic_id: `topic-1-${idx + 1}`,
              title: skill,
              subtopics: [`${skill} core principles`, `Applied ${skill} patterns`, `Debugging & testing ${skill}`],
              exercises: [`Complete guided exercises in ${skill}`, `Build a small verified code sample for ${skill}`],
              assignment: `Deliver a small reproducible lab demonstrating ${skill}.`,
              completed: false,
              recommended_course_ids: matched.map((c) => c.course_id),
              recommended_courses: matched
            };
          })
        }
      ];

  const flatTopics = stages.flatMap((stage) => stage.topics);
  const weeklyPlans = [];

  for (let w = 1; w <= weekCount; w += 1) {
    const topicObj = flatTopics[(w - 1) % Math.max(1, flatTopics.length)];
    const primarySkill = topicObj?.title || prioritizedSkills[(w - 1) % prioritizedSkills.length] || coreSkills[0];
    const secondarySkill = topicObj?.subtopics?.[1] || prioritizedSkills[w % prioritizedSkills.length] || technologies[0];
    const matchedCourses = topicObj?.recommended_course_ids?.length
      ? getCoursesByIds(topicObj.recommended_course_ids)
      : matchCoursesForTopic(primarySkill, [secondarySkill, ...technologies], pathId, 2);
    const focusSuffix = focusNotes ? ` aligned with your focus on ${focusNotes.slice(0, 80)}` : "";

    const dailyTasks = [
      {
        id: `w${w}-task-1`,
        day_in_week: 1,
        title: `Study core concepts in ${primarySkill}`,
        description: `Review verified docs and structured notes covering ${primarySkill} for ${title}${focusSuffix}.`,
        estimated_minutes: Math.min(120, Math.max(30, Math.round((studyHoursPerWeek * 60) / 4))),
        completed: false
      },
      {
        id: `w${w}-task-2`,
        day_in_week: 3,
        title: topicObj?.exercises?.[0] || `Hands-on practice with ${secondarySkill}`,
        description: `Complete targeted exercises applying ${primarySkill} alongside ${secondarySkill}.`,
        estimated_minutes: Math.min(120, Math.max(30, Math.round((studyHoursPerWeek * 60) / 4))),
        completed: false
      },
      {
        id: `w${w}-task-3`,
        day_in_week: 5,
        title: `Review & document Week ${w} takeaways`,
        description: `Refactor your practice code, document edge cases, and verify your lab output for ${primarySkill}.`,
        estimated_minutes: Math.min(90, Math.max(30, Math.round((studyHoursPerWeek * 60) / 5))),
        completed: false
      }
    ];

    weeklyPlans.push({
      week_number: w,
      weekly_goal: `Build practical fluency in ${primarySkill} and apply ${secondarySkill}.`,
      learning_topics: [primarySkill, ...(topicObj?.subtopics?.slice(0, 2) || [secondarySkill])],
      technologies: technologies.slice(0, 4),
      daily_tasks: dailyTasks,
      recommended_course_ids: matchedCourses.map((c) => c.course_id),
      recommended_courses: matchedCourses,
      learning_resources: matchedCourses.map((c) => ({
        resource_id: c.course_id,
        course_id: c.course_id,
        title: c.title,
        resource_type: c.format,
        provider: c.provider,
        url: c.url,
        description: c.description
      })),
      practical_assignment: {
        id: `w${w}-assign`,
        title: `Week ${w} Applied Lab: ${primarySkill}`,
        instructions: topicObj?.assignment || `Create a reproducible mini-module demonstrating ${primarySkill} and ${secondarySkill}.`,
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

  const projects = (pathDef?.projects || []).length
    ? pathDef.projects.map((p, idx) => ({
        id: p.id || `proj-${idx + 1}`,
        title: p.title,
        description: p.description,
        skills_practiced: p.skills_practiced || coreSkills.slice(0, 3),
        week_start: idx === 0 ? 1 : Math.max(1, Math.ceil(weekCount / 2)),
        week_end: idx === 0 ? Math.max(1, Math.ceil(weekCount / 2)) : weekCount,
        completed: false
      }))
    : [
        {
          id: "proj-1",
          title: `${title} Portfolio Starter Project`,
          description: `Build an end-to-end starter project showcasing ${coreSkills.slice(0, 3).join(", ")} with clean documentation and tests.`,
          skills_practiced: coreSkills.slice(0, 4),
          week_start: 1,
          week_end: Math.max(1, Math.ceil(weekCount / 2)),
          completed: false
        },
        {
          id: "proj-2",
          title: `${title} Capstone Project`,
          description: `Design, implement, and deploy a portfolio-ready capstone applying ${technologies.slice(0, 4).join(", ")} with measurable outcomes.`,
          skills_practiced: [...coreSkills.slice(0, 2), ...technologies.slice(0, 3)],
          week_start: Math.max(1, Math.ceil(weekCount / 2)),
          week_end: weekCount,
          completed: false
        }
      ];

  const topCourses = pathDef?.recommended_course_ids?.length
    ? getCoursesByIds(pathDef.recommended_course_ids)
    : matchCoursesForTopic(title, technologies, pathId, 4);

  const certifications = career?.certifications || topCourses
    .filter((c) => c.format === "certification")
    .map((c) => ({
      resource_id: c.course_id,
      title: c.title,
      resource_type: "certification",
      provider: c.provider,
      url: c.url,
      description: c.description
    }));

  const now = new Date().toISOString();
  const roadmap = {
    roadmap_id: crypto.randomUUID(),
    path_id: pathId,
    source_roadmap_id: sourceRoadmapId,
    status: "active",
    generation_source: generationSource,
    generation_model: null,
    generation_notice: generationNotice,
    career_domain: domain,
    career_path: title,
    category: pathDef?.category || "Programming",
    difficulty: pathDef?.difficulty || "intermediate",
    prerequisites: pathDef?.prerequisites || ["Basic computer literacy"],
    technologies,
    duration,
    duration_label: durationLabel,
    duration_days: durationDays,
    weekly_study_hours: studyHoursPerWeek,
    overview: pathDef
      ? `${pathDef.overview} Structured as a ${durationLabel} at ${studyHoursPerWeek} hours/week.`
      : `A structured ${durationLabel} tailored for ${title} at ${studyHoursPerWeek} hours/week, prioritizing ${prioritizedSkills.slice(0, 4).join(", ")}.`,
    skill_gap_analysis: {
      summary: priorityGaps.length
        ? `Prioritizing ${priorityGaps.slice(0, 4).join(", ")} based on your current profile while reinforcing existing strengths.`
        : `You already cover the core baseline skills for ${title}; this plan focuses on applied projects and mastery.`,
      current_strengths: currentStrengths,
      priority_gaps: priorityGaps,
      recommended_order: prioritizedSkills.slice(0, 8)
    },
    stages,
    weekly_plans: weeklyPlans,
    projects,
    certifications,
    recommended_course_ids: topCourses.map((c) => c.course_id),
    recommended_courses: topCourses,
    progress: {
      percentage: 0,
      completed_items: 0,
      total_items: 0,
      completed_certification_ids: [],
      completed_course_ids: []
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

function buildContinueLearningRecommendation(activeRoadmaps) {
  for (const roadmap of activeRoadmaps) {
    for (const stage of roadmap.stages || []) {
      for (const topic of stage.topics || []) {
        if (!topic.completed) {
          return {
            roadmap_id: roadmap.roadmap_id,
            roadmap_title: roadmap.career_path,
            career_domain: roadmap.career_domain,
            progress_percentage: roadmap.progress?.percentage || 0,
            next_step_type: "topic",
            next_step_id: topic.topic_id,
            stage_title: stage.title,
            next_step_title: topic.title,
            updated_at: roadmap.updated_at
          };
        }
      }
    }
    for (const week of roadmap.weekly_plans || []) {
      const nextTask = (week.daily_tasks || []).find((t) => !t.completed);
      if (nextTask) {
        return {
          roadmap_id: roadmap.roadmap_id,
          roadmap_title: roadmap.career_path,
          career_domain: roadmap.career_domain,
          progress_percentage: roadmap.progress?.percentage || 0,
          next_step_type: "task",
          next_step_id: nextTask.id,
          stage_title: `Week ${week.week_number}`,
          next_step_title: nextTask.title,
          updated_at: roadmap.updated_at
        };
      }
    }
  }
  return null;
}

// Public frontend configuration (exposes ONLY public Supabase URL + anon key; NEVER service_role or Gemini keys)
router.get("/public-config", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const cfg = getPublicSupabaseConfig();
  if (!cfg.configured) {
    const diag = getSupabaseConfigDiagnostics();
    return res.json({
      ...cfg,
      diagnostics: diag.diagnostics
    });
  }
  return res.json(cfg);
});

// Secure server-side Supabase configuration & connectivity health check (NEVER exposes secrets or key values)
router.get("/health/supabase", asyncRoute(async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const health = await checkSupabaseHealth();
  const httpStatus = health.status === "unconfigured" || health.status === "error" ? 503 : 200;
  return res.status(httpStatus).json(health);
}));

// Temporary signed-URL download handler for private local-fallback mode ONLY.
// Requires an unexpired HMAC-SHA256 signature tied to (fileId, ownerUid, exp).
router.get("/files/:fileId/signed", asyncRoute(async (req, res) => {
  const fileId = String(req.params.fileId || "").trim();
  const exp = req.query.exp;
  const sig = req.query.sig;
  if (!fileId || !exp || !sig) {
    return res.status(403).json({ detail: "Invalid or missing download signature." });
  }
  const record = await getFileRecordForSignedVerification(fileId);
  if (!record || record.storage_provider !== "local-fallback") {
    return res.status(403).json({ detail: "Invalid or expired download link." });
  }
  const isValid = verifyLocalDownloadToken({
    fileId: record.file_id || record.id,
    uid: record.ownerUid,
    expiresAtMs: exp,
    signature: sig
  });
  if (!isValid) {
    return res.status(403).json({ detail: "This temporary download link is invalid or has expired." });
  }
  const buffer = await downloadPrivateObject({
    uid: record.ownerUid,
    bucket: record.bucket,
    storagePath: record.storagePath,
    storageProvider: record.storage_provider
  });
  if (!buffer) {
    return res.status(404).json({ detail: "Stored file object could not be found." });
  }
  res.setHeader("Content-Type", record.contentType || "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${String(record.originalName || "file").replace(/"/g, "")}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  return res.send(buffer);
}));

const requireUser = asyncRoute(async (req, _res, next) => {
  req.user = await getOrCreateUserProfile(req.identity, req.accessToken);
  return next();
});

// All /api/v1 routes below require verified Supabase Auth access tokens
router.use(requireSupabaseAuth, requireUser);

// --- Authentication & Profile ---
router.post("/auth/provision", (req, res) => {
  res.json(req.user);
});

router.get("/auth/me", (req, res) => {
  res.json(req.user);
});

router.get("/profile", asyncRoute(async (req, res) => {
  const profile = await getStudentProfile(req.user.uid, req.accessToken);
  res.json({ profile: profile || null });
}));

router.put("/profile", asyncRoute(async (req, res) => {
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

  const existing = await getStudentProfile(req.user.uid, req.accessToken);
  const now = new Date().toISOString();
  const saved = await saveStudentProfile(req.user.uid, {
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
  }, req.accessToken);
  req.user.displayName = fullName;
  return res.json(saved);
}));

// --- Career Recommendations ---
router.post("/career-recommendations", asyncRoute(async (req, res) => {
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
        focus: "Portfolio Capstone & Interview Readiness",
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

  await saveRecommendation(req.user.uid, responsePayload, req.accessToken);
  return res.status(201).json(responsePayload);
}));

router.get("/career-recommendations", asyncRoute(async (req, res) => {
  const limit = parseLimit(req.query.limit, 5, 25);
  const items = await listRecommendationsByOwner(req.user.uid, limit, req.accessToken);
  res.json({ items });
}));

// --- Skill Gap Analysis ---
router.post("/skill-gaps/analyze", asyncRoute(async (req, res) => {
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

  const aiAdvice = await analyzeSkillGapWithGemini({
    careerDomain: career.domain,
    careerPath: career.title,
    currentSkills,
    requiredSkills
  });
  if (aiAdvice.ok) {
    await recordAiUsage({
      userId: req.user.uid,
      feature: "skill_gap_analysis",
      model: aiAdvice.model,
      status: "success",
      latencyMs: aiAdvice.latencyMs,
      metadata: { career_domain: career.domain }
    });
  }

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
    unmatched_skills: unmatchedSkills,
    ai_summary: aiAdvice.ok ? aiAdvice.data.summary : null,
    priority_actions: aiAdvice.ok ? aiAdvice.data.priority_actions : [],
    recommended_courses: aiAdvice.ok ? aiAdvice.data.recommended_courses : [],
    generation_source: aiAdvice.ok ? "gemini" : "deterministic"
  });
}));

// --- Learning Roadmaps Catalog & Student Roadmaps ---
router.get("/roadmaps/catalog", (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const category = String(req.query.category || "").trim();
  const difficulty = String(req.query.difficulty || "").trim().toLowerCase();
  const technology = String(req.query.technology || "").trim().toLowerCase();

  let items = PREDEFINED_ROADMAPS.map(hydratePredefinedPath);

  if (q) {
    items = items.filter((pathItem) => {
      const hay = [
        pathItem.title,
        pathItem.domain,
        pathItem.category,
        pathItem.overview,
        ...(pathItem.technologies || []),
        ...(pathItem.core_skills || []),
        ...(pathItem.stages || []).flatMap((s) => [s.title, ...(s.topics || []).map((t) => t.title)])
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }
  if (category && category !== "all") {
    items = items.filter((pathItem) => pathItem.category.toLowerCase() === category.toLowerCase());
  }
  if (difficulty && difficulty !== "all") {
    items = items.filter((pathItem) => pathItem.difficulty.toLowerCase() === difficulty);
  }
  if (technology && technology !== "all") {
    items = items.filter((pathItem) =>
      (pathItem.technologies || []).some((tech) => tech.toLowerCase() === technology)
    );
  }

  return res.json({
    items,
    total: items.length,
    filters: {
      categories: listRoadmapCategories(),
      difficulties: ["beginner", "intermediate", "advanced"],
      technologies: listRoadmapTechnologies()
    }
  });
});

router.get("/roadmaps/catalog/:pathId", (req, res) => {
  const pathDef = getPredefinedPathById(req.params.pathId);
  if (!pathDef) {
    return res.status(404).json({ detail: "Predefined roadmap path not found." });
  }
  return res.json(hydratePredefinedPath(pathDef));
});

router.post("/roadmaps", asyncRoute(async (req, res) => {
  const body = req.body || {};
  const mode = body.mode === "predefined" ? "predefined" : "ai";
  const pathDef = body.path_id
    ? getPredefinedPathById(body.path_id)
    : findPredefinedPathByDomainOrTitle(body.target_job || body.career_domain);
  const career = findCatalogByDomain(body.career_domain || pathDef?.domain || body.target_job);

  if (mode === "predefined" && !pathDef) {
    return res.status(422).json({ detail: "Select a valid predefined learning path." });
  }
  if (mode !== "predefined" && !pathDef && !career && !(typeof body.target_job === "string" && body.target_job.trim().length >= 2)) {
    return res.status(422).json({ detail: "Select a supported career path or enter a target role." });
  }

  const duration = PRESET_DAYS[body.duration] || body.duration === "custom" ? body.duration : "90_days";
  const customDurationDays = body.custom_duration_days !== undefined && body.custom_duration_days !== null
    ? Number(body.custom_duration_days)
    : null;
  if (duration === "custom" && (!Number.isInteger(customDurationDays) || customDurationDays < 7 || customDurationDays > 365)) {
    return res.status(422).json({ detail: "Custom roadmaps require custom_duration_days between 7 and 365." });
  }

  const studyHoursPerWeek = Math.max(2, Math.min(40, Number(body.study_hours_per_week) || 8));
  const focusNotes = typeof body.focus_notes === "string" ? body.focus_notes.trim().slice(0, 1000) : "";
  const currentSkills = Array.isArray(body.current_skills) ? body.current_skills.slice(0, 30) : [];
  const targetJob = (typeof body.target_job === "string" && body.target_job.trim())
    ? body.target_job.trim().slice(0, 120)
    : (pathDef?.title || career?.title || body.career_domain);

  let roadmap;
  if (mode === "predefined") {
    roadmap = buildDeterministicRoadmapFromPath(pathDef, career, {
      duration,
      customDurationDays,
      currentSkills,
      studyHoursPerWeek,
      focusNotes,
      generationSource: "predefined",
      generationNotice: null,
      targetJob
    });
  } else {
    const profile = await getStudentProfile(req.user.uid, req.accessToken);
    const education = (typeof body.education === "string" && body.education.trim())
      ? body.education.trim().slice(0, 200)
      : (profile ? `${profile.degree} in ${profile.department} (Year ${profile.studyYear}, ${profile.college})` : "");
    const experience = typeof body.experience === "string" ? body.experience.trim().slice(0, 300) : "";
    const careerInterests = Array.isArray(body.career_interests)
      ? body.career_interests.map(String).filter(Boolean).slice(0, 12)
      : (typeof body.career_interests === "string"
        ? body.career_interests.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12)
        : (profile?.interests ? profile.interests.split(",").map((s) => s.trim()).filter(Boolean) : []));

    const durationDays = duration === "custom" ? customDurationDays : (PRESET_DAYS[duration] || 90);
    const durationLabel = duration === "custom" ? `${durationDays}-day custom plan` : (DURATION_LABELS[duration] || "90-day plan");
    const weekCount = Math.max(2, Math.min(8, Math.ceil(durationDays / 7)));

    const geminiResult = await generatePersonalizedRoadmapWithGemini({
      targetJob,
      careerDomain: pathDef?.domain || career?.domain || targetJob,
      education,
      experience,
      careerInterests,
      currentSkills,
      studyHoursPerWeek,
      durationLabel,
      weekCount,
      focusNotes,
      pathId: pathDef?.path_id || null,
      defaultTechnologies: pathDef?.technologies || career?.technologies || ["Git", "SQL"]
    });

    if (geminiResult.ok && geminiResult.data) {
      const now = new Date().toISOString();
      const aiData = geminiResult.data;
      roadmap = {
        roadmap_id: crypto.randomUUID(),
        path_id: pathDef?.path_id || null,
        source_roadmap_id: null,
        status: "active",
        generation_source: "gemini",
        generation_model: geminiResult.model,
        generation_notice: null,
        career_domain: pathDef?.domain || career?.domain || targetJob,
        career_path: targetJob,
        category: pathDef?.category || "Programming",
        difficulty: aiData.difficulty,
        prerequisites: aiData.prerequisites,
        technologies: pathDef?.technologies || career?.technologies || [],
        duration,
        duration_label: durationLabel,
        duration_days: durationDays,
        weekly_study_hours: studyHoursPerWeek,
        overview: aiData.overview,
        skill_gap_analysis: aiData.skill_gap_analysis,
        stages: aiData.stages,
        weekly_plans: aiData.weekly_plans,
        projects: aiData.projects,
        certifications: career?.certifications || [],
        recommended_course_ids: aiData.recommended_course_ids,
        recommended_courses: aiData.recommended_courses,
        usage: geminiResult.usage,
        progress: {
          percentage: 0,
          completed_items: 0,
          total_items: 0,
          completed_certification_ids: [],
          completed_course_ids: []
        },
        generated_at: now,
        updated_at: now
      };
      recalcRoadmapProgress(roadmap);
    } else {
      roadmap = buildDeterministicRoadmapFromPath(pathDef, career, {
        duration,
        customDurationDays,
        currentSkills,
        studyHoursPerWeek,
        focusNotes,
        generationSource: "fallback",
        generationNotice: geminiResult.configured
          ? `Gemini AI was temporarily unavailable (${geminiResult.reason}). This roadmap was created using CareerGo's deterministic structured planner.`
          : "Gemini AI is not configured on the server yet (GEMINI_API_KEY missing). This roadmap was created using CareerGo's deterministic structured planner.",
        targetJob
      });
    }
  }

  const saved = await saveRoadmap(req.user.uid, roadmap, req.accessToken);
  if (saved.generation_source === "gemini") {
    await recordAiUsage({
      userId: req.user.uid,
      feature: "roadmap_generation",
      model: saved.generation_model || "gemini-4-hydrogen",
      status: "success",
      metadata: { roadmap_id: saved.roadmap_id, career_domain: saved.career_domain }
    });
  }
  await recordProgressEvent(req.user.uid, {
    event_type: "roadmap_created",
    target_type: "roadmap",
    target_id: saved.roadmap_id,
    title: `Started roadmap: ${saved.career_path}`,
    metadata: { generation_source: saved.generation_source, path_id: saved.path_id }
  }, req.accessToken);
  return res.status(201).json(hydrateRoadmapCourses(saved));
}));

router.get("/roadmaps", asyncRoute(async (req, res) => {
  const limit = parseLimit(req.query.limit, 20, 50);
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "all";
  const items = await listRoadmapsByOwner(req.user.uid, { limit, status }, req.accessToken);
  res.json({ items: items.map(hydrateRoadmapCourses) });
}));

router.get("/roadmaps/:roadmapId", asyncRoute(async (req, res) => {
  const roadmap = await getRoadmapByOwner(req.user.uid, req.params.roadmapId, req.accessToken);
  if (!roadmap) {
    return res.status(404).json({ detail: "Roadmap not found." });
  }
  return res.json(hydrateRoadmapCourses(roadmap));
}));

router.patch("/roadmaps/:roadmapId/progress", asyncRoute(async (req, res) => {
  const roadmap = await getRoadmapByOwner(req.user.uid, req.params.roadmapId, req.accessToken);
  if (!roadmap) {
    return res.status(404).json({ detail: "Roadmap not found." });
  }

  const body = req.body || {};

  // Support status-only update (archive / reactivate / complete)
  if (typeof body.status === "string" && !body.item_id) {
    const allowedStatuses = new Set(["active", "archived", "completed"]);
    if (!allowedStatuses.has(body.status)) {
      return res.status(422).json({ detail: "Status must be active, archived, or completed." });
    }
    roadmap.status = body.status;
    roadmap.updated_at = new Date().toISOString();
    const saved = await saveRoadmap(req.user.uid, roadmap, req.accessToken);
    await recordProgressEvent(req.user.uid, {
      event_type: "roadmap_status_updated",
      target_type: "roadmap",
      target_id: saved.roadmap_id,
      title: `Marked roadmap ${saved.career_path} as ${saved.status}`,
      metadata: { status: saved.status }
    }, req.accessToken);
    return res.json(hydrateRoadmapCourses(saved));
  }

  const { item_type: itemType, item_id: itemId, completed } = body;
  if (typeof itemId !== "string" || typeof completed !== "boolean") {
    return res.status(422).json({ detail: "Valid item_id and completed status are required." });
  }

  let updated = false;
  let itemTitle = itemId;

  if (itemType === "topic") {
    for (const stage of roadmap.stages || []) {
      const topic = (stage.topics || []).find((t) => t.topic_id === itemId);
      if (topic) {
        topic.completed = completed;
        itemTitle = topic.title;
        updated = true;
        break;
      }
    }
  } else if (itemType === "certification") {
    const validCert = (roadmap.certifications || []).find((c) => c.resource_id === itemId);
    if (validCert) {
      const set = new Set(roadmap.progress?.completed_certification_ids || []);
      if (completed) set.add(itemId);
      else set.delete(itemId);
      roadmap.progress.completed_certification_ids = [...set];
      itemTitle = validCert.title;
      updated = true;
    }
  } else if (itemType === "project") {
    const project = (roadmap.projects || []).find((p) => p.id === itemId);
    if (project) {
      project.completed = completed;
      itemTitle = project.title;
      updated = true;
    }
  } else {
    for (const week of roadmap.weekly_plans || []) {
      if (itemType === "task") {
        const task = (week.daily_tasks || []).find((t) => t.id === itemId);
        if (task) {
          task.completed = completed;
          itemTitle = task.title;
          updated = true;
          break;
        }
      } else if (itemType === "assignment" && week.practical_assignment?.id === itemId) {
        week.practical_assignment.completed = completed;
        itemTitle = week.practical_assignment.title;
        updated = true;
        break;
      } else if (itemType === "milestone" && week.milestone?.id === itemId) {
        week.milestone.completed = completed;
        itemTitle = week.milestone.title;
        updated = true;
        break;
      } else if (itemType === "assessment" && week.assessment?.id === itemId) {
        week.assessment.completed = completed;
        itemTitle = week.assessment.title;
        updated = true;
        break;
      }
    }
  }

  if (!updated) {
    return res.status(404).json({ detail: "Roadmap item not found." });
  }

  recalcRoadmapProgress(roadmap);
  const saved = await saveRoadmap(req.user.uid, roadmap, req.accessToken);
  await recordProgressEvent(req.user.uid, {
    event_type: completed ? "roadmap_item_completed" : "roadmap_item_reopened",
    target_type: itemType,
    target_id: itemId,
    title: `${completed ? "Completed" : "Reopened"} ${itemTitle}`,
    metadata: { roadmap_id: saved.roadmap_id, percentage: saved.progress.percentage }
  }, req.accessToken);
  return res.json(hydrateRoadmapCourses(saved));
}));

router.post("/roadmaps/:roadmapId/regenerate", asyncRoute(async (req, res) => {
  const existing = await getRoadmapByOwner(req.user.uid, req.params.roadmapId, req.accessToken);
  if (!existing) {
    return res.status(404).json({ detail: "Roadmap not found." });
  }
  const pathDef = existing.path_id
    ? getPredefinedPathById(existing.path_id)
    : findPredefinedPathByDomainOrTitle(existing.career_path || existing.career_domain);
  const career = findCatalogByDomain(existing.career_domain);

  existing.status = "superseded";
  existing.updated_at = new Date().toISOString();
  await saveRoadmap(req.user.uid, existing, req.accessToken);

  const body = req.body || {};
  const focusNotes = typeof body.focus_notes === "string" ? body.focus_notes.trim().slice(0, 1000) : "";
  const currentSkills = Array.isArray(body.current_skills) ? body.current_skills : [];
  const durationDays = existing.duration === "custom" ? existing.duration_days : (PRESET_DAYS[existing.duration] || 90);
  const weekCount = Math.max(2, Math.min(8, Math.ceil(durationDays / 7)));

  const profile = await getStudentProfile(req.user.uid, req.accessToken);
  const geminiResult = await generatePersonalizedRoadmapWithGemini({
    targetJob: existing.career_path,
    careerDomain: existing.career_domain,
    education: profile ? `${profile.degree} in ${profile.department}` : "",
    experience: "",
    careerInterests: profile?.interests ? profile.interests.split(",").map((s) => s.trim()) : [],
    currentSkills,
    studyHoursPerWeek: existing.weekly_study_hours || 8,
    durationLabel: existing.duration_label,
    weekCount,
    focusNotes,
    pathId: pathDef?.path_id || null,
    defaultTechnologies: pathDef?.technologies || career?.technologies || []
  });

  let nextRoadmap;
  if (geminiResult.ok && geminiResult.data) {
    const now = new Date().toISOString();
    const aiData = geminiResult.data;
    nextRoadmap = {
      roadmap_id: crypto.randomUUID(),
      path_id: pathDef?.path_id || null,
      source_roadmap_id: existing.roadmap_id,
      status: "active",
      generation_source: "gemini",
      generation_model: geminiResult.model,
      generation_notice: null,
      career_domain: existing.career_domain,
      career_path: existing.career_path,
      category: existing.category || pathDef?.category || "Programming",
      difficulty: aiData.difficulty,
      prerequisites: aiData.prerequisites,
      technologies: existing.technologies || pathDef?.technologies || [],
      duration: existing.duration,
      duration_label: existing.duration_label,
      duration_days: existing.duration_days,
      weekly_study_hours: existing.weekly_study_hours,
      overview: aiData.overview,
      skill_gap_analysis: aiData.skill_gap_analysis,
      stages: aiData.stages,
      weekly_plans: aiData.weekly_plans,
      projects: aiData.projects,
      certifications: existing.certifications || career?.certifications || [],
      recommended_course_ids: aiData.recommended_course_ids,
      recommended_courses: aiData.recommended_courses,
      usage: geminiResult.usage,
      progress: {
        percentage: 0,
        completed_items: 0,
        total_items: 0,
        completed_certification_ids: [],
        completed_course_ids: []
      },
      generated_at: now,
      updated_at: now
    };
    recalcRoadmapProgress(nextRoadmap);
  } else {
    nextRoadmap = buildDeterministicRoadmapFromPath(pathDef, career, {
      duration: existing.duration,
      customDurationDays: existing.duration === "custom" ? existing.duration_days : null,
      currentSkills,
      studyHoursPerWeek: existing.weekly_study_hours,
      focusNotes,
      sourceRoadmapId: existing.roadmap_id,
      generationSource: "fallback",
      generationNotice: geminiResult.configured
        ? `Gemini AI was unavailable (${geminiResult.reason}). Regenerated using CareerGo's deterministic structured planner.`
        : "Gemini AI is not configured on the server yet (GEMINI_API_KEY missing). Regenerated using CareerGo's deterministic structured planner.",
      targetJob: existing.career_path
    });
  }

  const saved = await saveRoadmap(req.user.uid, nextRoadmap, req.accessToken);
  if (saved.generation_source === "gemini") {
    await recordAiUsage({
      userId: req.user.uid,
      feature: "roadmap_regeneration",
      model: saved.generation_model || "gemini-4-hydrogen",
      status: "success",
      metadata: { roadmap_id: saved.roadmap_id }
    });
  }
  return res.status(201).json(hydrateRoadmapCourses(saved));
}));

router.delete("/roadmaps/:roadmapId", asyncRoute(async (req, res) => {
  if (req.query.archive === "true") {
    const roadmap = await getRoadmapByOwner(req.user.uid, req.params.roadmapId, req.accessToken);
    if (!roadmap) {
      return res.status(404).json({ detail: "Roadmap not found." });
    }
    roadmap.status = "archived";
    roadmap.updated_at = new Date().toISOString();
    const saved = await saveRoadmap(req.user.uid, roadmap, req.accessToken);
    return res.json(hydrateRoadmapCourses(saved));
  }

  const deleted = await deleteRoadmapByOwner(req.user.uid, req.params.roadmapId, req.accessToken);
  if (!deleted) {
    return res.status(404).json({ detail: "Roadmap not found." });
  }
  return res.status(204).end();
}));

// --- Courses Module ---
function attachUserStateToCourse(course, savedSet, enrollmentMap) {
  const enrollment = enrollmentMap.get(course.course_id) || null;
  return {
    ...course,
    user_state: {
      saved: savedSet.has(course.course_id),
      status: enrollment?.status || "not_started",
      progress_percentage: enrollment?.progress_percentage || 0,
      linked_roadmap_ids: enrollment?.linked_roadmap_ids || [],
      started_at: enrollment?.started_at || null,
      completed_at: enrollment?.completed_at || null,
      last_viewed_at: enrollment?.last_viewed_at || null
    }
  };
}

router.get("/courses", asyncRoute(async (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const category = String(req.query.category || "").trim();
  const difficulty = String(req.query.difficulty || "").trim().toLowerCase();
  const pricing = String(req.query.pricing || "").trim().toLowerCase();
  const provider = String(req.query.provider || "").trim().toLowerCase();
  const roadmapId = String(req.query.roadmap_id || "").trim();
  const skill = String(req.query.skill || "").trim().toLowerCase();
  const stateFilter = String(req.query.state || "all").trim().toLowerCase();

  const [savedRows, enrollments] = await Promise.all([
    listSavedCoursesByOwner(req.user.uid, req.accessToken),
    listCourseEnrollmentsByOwner(req.user.uid, req.accessToken)
  ]);

  const savedSet = new Set(savedRows.map((r) => r.course_id));
  const enrollmentMap = new Map(enrollments.map((e) => [e.course_id, e]));

  let items = VERIFIED_COURSES
    .filter((course) => course.is_published !== false)
    .map((course) => attachUserStateToCourse(course, savedSet, enrollmentMap));

  if (q) {
    items = items.filter((course) => {
      const hay = [
        course.title,
        course.provider,
        course.description,
        course.category,
        ...(course.skills_covered || [])
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }
  if (category && category !== "all") {
    items = items.filter((course) => course.category.toLowerCase() === category.toLowerCase());
  }
  if (difficulty && difficulty !== "all") {
    items = items.filter((course) => course.difficulty.toLowerCase() === difficulty);
  }
  if (pricing === "free") {
    items = items.filter((course) => course.is_free === true);
  } else if (pricing === "paid") {
    items = items.filter((course) => course.is_free === false);
  }
  if (provider && provider !== "all") {
    items = items.filter((course) => course.provider.toLowerCase() === provider);
  }
  if (roadmapId && roadmapId !== "all") {
    items = items.filter((course) => (course.related_roadmap_ids || []).includes(roadmapId));
  }
  if (skill) {
    items = items.filter((course) =>
      (course.skills_covered || []).some((s) => s.toLowerCase().includes(skill))
    );
  }
  if (stateFilter === "saved") {
    items = items.filter((course) => course.user_state.saved);
  } else if (stateFilter === "in_progress") {
    items = items.filter((course) => course.user_state.status === "in_progress");
  } else if (stateFilter === "completed") {
    items = items.filter((course) => course.user_state.status === "completed");
  }

  return res.json({
    items,
    total: items.length,
    filters: {
      categories: COURSE_CATEGORIES,
      difficulties: ["beginner", "intermediate", "advanced"],
      pricing: ["free", "paid"],
      providers: listUniqueProviders()
    }
  });
}));

router.get("/courses/:courseId", asyncRoute(async (req, res) => {
  const course = getCourseById(req.params.courseId);
  if (!course || course.is_published === false) {
    return res.status(404).json({ detail: "Course not found." });
  }

  // Record real last_viewed_at timestamp without overriding active learning status
  const existingEnrollment = await getCourseEnrollmentByOwner(req.user.uid, course.course_id, req.accessToken);
  const updatedEnrollment = await upsertCourseEnrollmentForOwner(req.user.uid, course.course_id, {
    status: existingEnrollment?.status || "viewed",
    last_viewed_at: new Date().toISOString()
  }, req.accessToken);

  const [savedRows, userRoadmaps] = await Promise.all([
    listSavedCoursesByOwner(req.user.uid, req.accessToken),
    listRoadmapsByOwner(req.user.uid, { limit: 30, status: "all" }, req.accessToken)
  ]);

  const savedSet = new Set(savedRows.map((r) => r.course_id));
  const enrollmentMap = new Map([[course.course_id, updatedEnrollment]]);

  const relatedPredefinedRoadmaps = (course.related_roadmap_ids || [])
    .map((id) => getPredefinedPathById(id))
    .filter(Boolean)
    .map((pathDef) => ({
      path_id: pathDef.path_id,
      title: pathDef.title,
      category: pathDef.category,
      difficulty: pathDef.difficulty,
      estimated_duration: pathDef.estimated_duration
    }));

  const relatedStudentRoadmaps = userRoadmaps
    .filter((rm) => rm.status === "active" && (
      (rm.recommended_course_ids || []).includes(course.course_id) ||
      (course.related_roadmap_ids || []).includes(rm.path_id)
    ))
    .map((rm) => ({
      roadmap_id: rm.roadmap_id,
      title: rm.career_path,
      progress_percentage: rm.progress?.percentage || 0
    }));

  return res.json({
    ...attachUserStateToCourse(course, savedSet, enrollmentMap),
    related_roadmaps: relatedPredefinedRoadmaps,
    related_student_roadmaps: relatedStudentRoadmaps
  });
}));

router.post("/courses/:courseId/save", asyncRoute(async (req, res) => {
  const course = getCourseById(req.params.courseId);
  if (!course || course.is_published === false) {
    return res.status(404).json({ detail: "Course not found." });
  }
  await saveCourseForOwner(req.user.uid, course.course_id, req.accessToken);
  const enrollment = await getCourseEnrollmentByOwner(req.user.uid, course.course_id, req.accessToken);
  return res.json({
    course_id: course.course_id,
    saved: true,
    user_state: {
      saved: true,
      status: enrollment?.status || "not_started",
      progress_percentage: enrollment?.progress_percentage || 0,
      linked_roadmap_ids: enrollment?.linked_roadmap_ids || []
    }
  });
}));

router.delete("/courses/:courseId/save", asyncRoute(async (req, res) => {
  const course = getCourseById(req.params.courseId);
  if (!course) {
    return res.status(404).json({ detail: "Course not found." });
  }
  await unsaveCourseForOwner(req.user.uid, course.course_id, req.accessToken);
  const enrollment = await getCourseEnrollmentByOwner(req.user.uid, course.course_id, req.accessToken);
  return res.json({
    course_id: course.course_id,
    saved: false,
    user_state: {
      saved: false,
      status: enrollment?.status || "not_started",
      progress_percentage: enrollment?.progress_percentage || 0,
      linked_roadmap_ids: enrollment?.linked_roadmap_ids || []
    }
  });
}));

router.post("/courses/:courseId/progress", asyncRoute(async (req, res) => {
  const course = getCourseById(req.params.courseId);
  if (!course || course.is_published === false) {
    return res.status(404).json({ detail: "Course not found." });
  }

  const body = req.body || {};
  const status = body.status;
  if (!["viewed", "saved", "in_progress", "completed"].includes(status)) {
    return res.status(422).json({ detail: "Course status must be saved, in_progress, or completed." });
  }

  const linkedRoadmapId = typeof body.linked_roadmap_id === "string" && body.linked_roadmap_id.trim()
    ? body.linked_roadmap_id.trim()
    : null;

  const enrollment = await upsertCourseEnrollmentForOwner(req.user.uid, course.course_id, {
    status,
    progress_percentage: typeof body.progress_percentage === "number" ? body.progress_percentage : undefined,
    linked_roadmap_id: linkedRoadmapId,
    last_viewed_at: new Date().toISOString()
  }, req.accessToken);

  // Sync course completion onto linked student roadmaps owned by this student
  const syncedRoadmapIds = [];
  if (status === "completed") {
    const userRoadmaps = await listRoadmapsByOwner(req.user.uid, { limit: 30, status: "active" }, req.accessToken);
    for (const roadmap of userRoadmaps) {
      const matchesCourse =
        (linkedRoadmapId && roadmap.roadmap_id === linkedRoadmapId) ||
        (roadmap.recommended_course_ids || []).includes(course.course_id) ||
        (roadmap.stages || []).some((s) =>
          (s.topics || []).some((t) => (t.recommended_course_ids || []).includes(course.course_id))
        ) ||
        (course.related_roadmap_ids || []).includes(roadmap.path_id);

      if (matchesCourse) {
        const completedCourses = new Set(roadmap.progress?.completed_course_ids || []);
        completedCourses.add(course.course_id);
        roadmap.progress.completed_course_ids = [...completedCourses];

        // Also mark matching certification entry if present
        if ((roadmap.certifications || []).some((c) => c.resource_id === course.course_id)) {
          const certSet = new Set(roadmap.progress.completed_certification_ids || []);
          certSet.add(course.course_id);
          roadmap.progress.completed_certification_ids = [...certSet];
        }
        recalcRoadmapProgress(roadmap);
        await saveRoadmap(req.user.uid, roadmap, req.accessToken);
        syncedRoadmapIds.push(roadmap.roadmap_id);
      }
    }
  }

  await recordProgressEvent(req.user.uid, {
    event_type: status === "completed" ? "course_completed" : "course_progress_updated",
    target_type: "course",
    target_id: course.course_id,
    title: status === "completed"
      ? `Completed course: ${course.title}`
      : `Started learning: ${course.title}`,
    metadata: { status, progress_percentage: enrollment.progress_percentage, synced_roadmap_ids: syncedRoadmapIds }
  }, req.accessToken);

  const savedRows = await listSavedCoursesByOwner(req.user.uid, req.accessToken);
  const isSaved = savedRows.some((r) => r.course_id === course.course_id);

  return res.json({
    course_id: course.course_id,
    enrollment,
    synced_roadmap_ids: syncedRoadmapIds,
    user_state: {
      saved: isSaved,
      status: enrollment.status,
      progress_percentage: enrollment.progress_percentage,
      linked_roadmap_ids: enrollment.linked_roadmap_ids,
      started_at: enrollment.started_at,
      completed_at: enrollment.completed_at,
      last_viewed_at: enrollment.last_viewed_at
    }
  });
}));

// --- My Learning Dashboard ---
router.get("/my-learning", asyncRoute(async (req, res) => {
  const [allRoadmaps, savedRows, enrollments, recentActivity] = await Promise.all([
    listRoadmapsByOwner(req.user.uid, { limit: 50, status: "all" }, req.accessToken),
    listSavedCoursesByOwner(req.user.uid, req.accessToken),
    listCourseEnrollmentsByOwner(req.user.uid, req.accessToken),
    listProgressEventsByOwner(req.user.uid, 12, req.accessToken)
  ]);

  const hydratedRoadmaps = allRoadmaps.map(hydrateRoadmapCourses);
  const activeRoadmaps = hydratedRoadmaps.filter((rm) => rm.status === "active");
  const completedRoadmaps = hydratedRoadmaps.filter((rm) => rm.status === "completed");
  const archivedRoadmaps = hydratedRoadmaps.filter((rm) => rm.status === "archived");

  const savedSet = new Set(savedRows.map((r) => r.course_id));
  const enrollmentMap = new Map(enrollments.map((e) => [e.course_id, e]));

  const savedCourses = savedRows
    .map((row) => getCourseById(row.course_id))
    .filter(Boolean)
    .map((course) => attachUserStateToCourse(course, savedSet, enrollmentMap));

  const inProgressCourses = enrollments
    .filter((e) => e.status === "in_progress")
    .map((e) => getCourseById(e.course_id))
    .filter(Boolean)
    .map((course) => attachUserStateToCourse(course, savedSet, enrollmentMap));

  const completedCourses = enrollments
    .filter((e) => e.status === "completed")
    .map((e) => getCourseById(e.course_id))
    .filter(Boolean)
    .map((course) => attachUserStateToCourse(course, savedSet, enrollmentMap));

  const recentlyViewedCourses = [...enrollments]
    .filter((e) => Boolean(e.last_viewed_at))
    .sort((a, b) => String(b.last_viewed_at).localeCompare(String(a.last_viewed_at)))
    .slice(0, 6)
    .map((e) => getCourseById(e.course_id))
    .filter(Boolean)
    .map((course) => attachUserStateToCourse(course, savedSet, enrollmentMap));

  const activeAndCompleted = [...activeRoadmaps, ...completedRoadmaps];
  const totalItems = activeAndCompleted.reduce((sum, rm) => sum + (rm.progress?.total_items || 0), 0);
  const totalCompletedItems = activeAndCompleted.reduce((sum, rm) => sum + (rm.progress?.completed_items || 0), 0);
  const overallProgressPercentage = totalItems > 0
    ? Math.round((totalCompletedItems / totalItems) * 100)
    : 0;

  return res.json({
    summary: {
      active_roadmaps_count: activeRoadmaps.length,
      completed_roadmaps_count: completedRoadmaps.length,
      archived_roadmaps_count: archivedRoadmaps.length,
      saved_courses_count: savedCourses.length,
      in_progress_courses_count: inProgressCourses.length,
      completed_courses_count: completedCourses.length,
      overall_progress_percentage: overallProgressPercentage,
      total_completed_items: totalCompletedItems,
      total_items: totalItems
    },
    continue_learning: buildContinueLearningRecommendation(activeRoadmaps),
    active_roadmaps: activeRoadmaps,
    completed_roadmaps: completedRoadmaps,
    archived_roadmaps: archivedRoadmaps,
    saved_courses: savedCourses,
    in_progress_courses: inProgressCourses,
    completed_courses: completedCourses,
    recently_viewed_courses: recentlyViewedCourses,
    recent_activity: recentActivity
  });
}));

// --- Mock Interviews ---
router.post("/interviews", asyncRoute(async (req, res) => {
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
  const saved = await saveInterview(req.user.uid, session, req.accessToken);
  return res.status(201).json(saved);
}));

router.get("/interviews", asyncRoute(async (req, res) => {
  const limit = parseLimit(req.query.limit, 20, 50);
  const history = await listInterviewsByOwner(req.user.uid, limit, req.accessToken);
  const items = history.map((session) => ({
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
}));

router.get("/interviews/:interviewId", asyncRoute(async (req, res) => {
  const session = await getInterviewByOwner(req.user.uid, req.params.interviewId, req.accessToken);
  if (!session) {
    return res.status(404).json({ detail: "Interview session not found." });
  }
  return res.json(session);
}));

router.post("/interviews/:interviewId/answers", asyncRoute(async (req, res) => {
  const session = await getInterviewByOwner(req.user.uid, req.params.interviewId, req.accessToken);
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
  const aiEval = await evaluateInterviewAnswerWithGemini({
    questionPrompt: question.prompt,
    topic: question.topic,
    difficulty: session.difficulty,
    answer: question.answer
  });
  if (aiEval.ok && aiEval.data) {
    question.evaluation = { ...aiEval.data, generation_source: "gemini" };
    await recordAiUsage({
      userId: req.user.uid,
      feature: "mock_interview_evaluation",
      model: aiEval.model,
      status: "success",
      latencyMs: aiEval.latencyMs,
      metadata: { interview_id: session.interview_id, question_id: questionId }
    });
  } else {
    question.evaluation = { ...evaluateInterviewAnswer(question, question.answer), generation_source: "fallback" };
  }
  session.answered_count = session.questions.filter((q) => Boolean(q.answer)).length;
  const nextIdx = session.questions.findIndex((q) => !q.answer);
  session.current_question_number = nextIdx === -1 ? null : nextIdx + 1;
  session.updated_at = new Date().toISOString();
  const saved = await saveInterview(req.user.uid, session, req.accessToken);
  return res.json(saved);
}));

router.post("/interviews/:interviewId/complete", asyncRoute(async (req, res) => {
  const session = await getInterviewByOwner(req.user.uid, req.params.interviewId, req.accessToken);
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

  const saved = await saveInterview(req.user.uid, session, req.accessToken);
  return res.json(saved);
}));

router.delete("/interviews/:interviewId", asyncRoute(async (req, res) => {
  const deleted = await deleteInterviewByOwner(req.user.uid, req.params.interviewId, req.accessToken);
  if (!deleted) {
    return res.status(404).json({ detail: "Interview session not found." });
  }
  return res.status(204).end();
}));

// --- Private File Storage (Supabase Storage + PostgreSQL Metadata) ---
function toPublicFileMeta(record) {
  if (!record) return null;
  const {
    extractedText: _t,
    extracted_text: _et,
    ...rest
  } = record;
  return {
    id: rest.id || rest.file_id,
    file_id: rest.file_id || rest.id,
    ownerUid: rest.ownerUid,
    category: rest.category,
    originalName: rest.originalName,
    original_name: rest.originalName,
    title: rest.title || rest.originalName,
    description: rest.description || "",
    contentType: rest.contentType,
    content_type: rest.contentType,
    size: rest.size,
    bucket: rest.bucket,
    storagePath: rest.storagePath,
    storage_path: rest.storagePath,
    storage_provider: rest.storage_provider || "supabase",
    related_roadmap_id: rest.related_roadmap_id || null,
    related_course_id: rest.related_course_id || null,
    createdAt: rest.createdAt || rest.created_at,
    created_at: rest.created_at || rest.createdAt,
    updatedAt: rest.updatedAt || rest.updated_at,
    updated_at: rest.updated_at || rest.updatedAt
  };
}

function runSingleFileUpload(req, res) {
  return new Promise((resolve, reject) => {
    upload.single("file")(req, res, (err) => {
      if (err) return reject(err);
      return resolve(req.file || null);
    });
  });
}

async function handlePrivateFileUpload(req, res, { forcedCategory = null } = {}) {
  let file;
  try {
    file = await runSingleFileUpload(req, res);
  } catch (err) {
    if (err && err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ detail: `File exceeds the maximum allowed upload size (${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB).` });
    }
    return res.status(400).json({ detail: "Could not process the uploaded file." });
  }

  const body = req.body || {};
  const categoryInput = forcedCategory || body.category || "learning-materials";
  const validation = validateUploadedFile({ file, categoryInput });
  if (!validation.ok) {
    return res.status(validation.status).json({ detail: validation.detail });
  }

  const verifiedUid = req.user.uid;
  const fileId = crypto.randomUUID();
  const title = typeof body.title === "string" && body.title.trim()
    ? body.title.trim().slice(0, 140)
    : validation.sanitizedName;
  const description = typeof body.description === "string"
    ? body.description.trim().slice(0, 500)
    : "";
  const relatedRoadmapId = typeof body.related_roadmap_id === "string" && body.related_roadmap_id.trim()
    ? body.related_roadmap_id.trim().slice(0, 128)
    : null;
  const relatedCourseId = typeof body.related_course_id === "string" && body.related_course_id.trim()
    ? body.related_course_id.trim().slice(0, 128)
    : null;

  const uploaded = await uploadPrivateObject({
    uid: verifiedUid,
    category: validation.category,
    fileId,
    sanitizedName: validation.sanitizedName,
    mimeType: validation.mimeType,
    buffer: file.buffer
  });

  const metadata = {
    id: fileId,
    file_id: fileId,
    ownerUid: verifiedUid,
    category: validation.category.id,
    originalName: validation.sanitizedName,
    title,
    description,
    contentType: validation.mimeType,
    size: file.size,
    bucket: uploaded.bucket,
    storagePath: uploaded.storagePath,
    storage_provider: uploaded.storageProvider,
    related_roadmap_id: relatedRoadmapId,
    related_course_id: relatedCourseId
  };

  let saved;
  try {
    saved = await saveFileMetadata(verifiedUid, metadata, req.accessToken);
  } catch (metaError) {
    // Clean up uploaded object if PostgreSQL metadata save fails
    await deletePrivateObject({
      uid: verifiedUid,
      bucket: uploaded.bucket,
      storagePath: uploaded.storagePath,
      storageProvider: uploaded.storageProvider
    }).catch(() => {});
    throw metaError;
  }

  const signed = await createTemporarySignedUrl({
    uid: verifiedUid,
    fileId: saved.file_id,
    bucket: saved.bucket,
    storagePath: saved.storagePath,
    storageProvider: saved.storage_provider,
    originalName: saved.originalName
  });

  await recordProgressEvent(verifiedUid, {
    event_type: "file_uploaded",
    target_type: "file",
    target_id: saved.file_id,
    title: `Uploaded ${validation.category.label.toLowerCase()}: ${saved.originalName}`,
    metadata: { category: saved.category, bucket: saved.bucket, storage_provider: saved.storage_provider }
  }, req.accessToken);

  return res.status(201).json({
    ...toPublicFileMeta(saved),
    signed_url: signed.signedUrl,
    signed_url_expires_at: signed.expiresAt,
    signed_url_ttl_seconds: signed.expiresInSeconds
  });
}

router.get("/files", asyncRoute(async (req, res) => {
  const limit = parseLimit(req.query.limit, 50, 100);
  const rawCategory = typeof req.query.category === "string" && req.query.category.trim()
    ? req.query.category.trim()
    : "all";
  let category = "all";
  if (rawCategory !== "all") {
    const resolved = normalizeCategory(rawCategory);
    if (!resolved) {
      return res.status(422).json({ detail: "Unsupported category filter." });
    }
    category = resolved.id;
  }
  const items = await listFilesByOwner(req.user.uid, { category, limit }, req.accessToken);
  const storageStatus = getSupabaseStorageStatus();
  return res.json({
    items: items.map(toPublicFileMeta),
    storage: {
      provider: storageStatus.mode,
      buckets: storageStatus.buckets,
      supabase_configured: storageStatus.configured
    }
  });
}));

router.post("/files/upload", asyncRoute(async (req, res) => {
  return handlePrivateFileUpload(req, res);
}));

router.get("/files/:fileId", asyncRoute(async (req, res) => {
  const record = await getFileByOwner(req.user.uid, req.params.fileId, req.accessToken);
  if (!record) {
    return res.status(404).json({ detail: "File not found." });
  }

  const wantsDownload = req.query.download === "1" || req.query.download === "true" || req.query.stream === "1";
  if (wantsDownload) {
    const buffer = await downloadPrivateObject({
      uid: req.user.uid,
      bucket: record.bucket,
      storagePath: record.storagePath,
      storageProvider: record.storage_provider
    });
    if (!buffer) {
      return res.status(404).json({ detail: "Stored file object could not be found." });
    }
    res.setHeader("Content-Type", record.contentType || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${String(record.originalName || "file").replace(/"/g, "")}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    return res.send(buffer);
  }

  const signed = await createTemporarySignedUrl({
    uid: req.user.uid,
    fileId: record.file_id || record.id,
    bucket: record.bucket,
    storagePath: record.storagePath,
    storageProvider: record.storage_provider,
    originalName: record.originalName,
    expiresInSeconds: req.query.expires_in
  });

  return res.json({
    ...toPublicFileMeta(record),
    signed_url: signed.signedUrl,
    signed_url_expires_at: signed.expiresAt,
    signed_url_ttl_seconds: signed.expiresInSeconds
  });
}));

router.delete("/files/:fileId", asyncRoute(async (req, res) => {
  const record = await getFileByOwner(req.user.uid, req.params.fileId, req.accessToken);
  if (!record) {
    return res.status(404).json({ detail: "File not found." });
  }
  await deletePrivateObject({
    uid: req.user.uid,
    bucket: record.bucket,
    storagePath: record.storagePath,
    storageProvider: record.storage_provider
  });
  await deleteFileMetadataByOwner(req.user.uid, record.file_id || record.id, req.accessToken);
  return res.status(204).end();
}));

// --- Resumes & Resume Analysis (Supabase Storage + PostgreSQL Metadata) ---
router.get("/resumes", asyncRoute(async (req, res) => {
  const items = await listFilesByOwner(req.user.uid, { category: "resumes", limit: 50 }, req.accessToken);
  return res.json({ items: items.map(toPublicFileMeta) });
}));

router.post("/resumes", asyncRoute(async (req, res) => {
  return handlePrivateFileUpload(req, res, { forcedCategory: "resumes" });
}));

router.get("/resumes/:documentId", asyncRoute(async (req, res) => {
  const record = await getFileByOwner(req.user.uid, req.params.documentId, req.accessToken);
  if (!record || record.category !== "resumes") {
    return res.status(404).json({ detail: "Resume not found." });
  }
  if (req.query.mode === "signed") {
    const signed = await createTemporarySignedUrl({
      uid: req.user.uid,
      fileId: record.file_id || record.id,
      bucket: record.bucket,
      storagePath: record.storagePath,
      storageProvider: record.storage_provider,
      originalName: record.originalName
    });
    return res.json({
      ...toPublicFileMeta(record),
      signed_url: signed.signedUrl,
      signed_url_expires_at: signed.expiresAt,
      signed_url_ttl_seconds: signed.expiresInSeconds
    });
  }
  const buffer = await downloadPrivateObject({
    uid: req.user.uid,
    bucket: record.bucket,
    storagePath: record.storagePath,
    storageProvider: record.storage_provider
  });
  if (!buffer) {
    return res.status(404).json({ detail: "Stored resume object could not be found." });
  }
  res.setHeader("Content-Type", record.contentType || "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${String(record.originalName || "resume").replace(/"/g, "")}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  return res.send(buffer);
}));

router.delete("/resumes/:documentId", asyncRoute(async (req, res) => {
  const record = await getFileByOwner(req.user.uid, req.params.documentId, req.accessToken);
  if (!record || record.category !== "resumes") {
    return res.status(404).json({ detail: "Resume not found." });
  }
  await deletePrivateObject({
    uid: req.user.uid,
    bucket: record.bucket,
    storagePath: record.storagePath,
    storageProvider: record.storage_provider
  });
  await deleteFileMetadataByOwner(req.user.uid, record.file_id || record.id, req.accessToken);
  return res.status(204).end();
}));

router.post("/resumes/:documentId/analyze", asyncRoute(async (req, res) => {
  const record = await getFileByOwner(req.user.uid, req.params.documentId, req.accessToken);
  if (!record || record.category !== "resumes") {
    return res.status(404).json({ detail: "Resume not found." });
  }
  const careerDomains = Array.isArray(req.body?.career_domains) && req.body.career_domains.length
    ? req.body.career_domains.slice(0, 5)
    : ["Software Development"];

  const buffer = await downloadPrivateObject({
    uid: req.user.uid,
    bucket: record.bucket,
    storagePath: record.storagePath,
    storageProvider: record.storage_provider
  });
  const text = buffer ? extractReadableText(buffer, record.contentType) : "";
  const words = text.split(/\s+/).filter(Boolean);
  const allKnownSkills = [...new Set(CAREER_CATALOG.flatMap((c) => [...c.core_skills, ...c.technologies]))];
  const lowerText = text.toLowerCase();
  const detectedSkills = allKnownSkills.filter((skill) => lowerText.includes(skill.toLowerCase()));
  const profile = await getStudentProfile(req.user.uid, req.accessToken);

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

  const aiReview = await analyzeResumeWithGemini({
    resumeText: text,
    careerDomains,
    profileSummary: profile ? `${profile.degree} in ${profile.department} at ${profile.college} (Class of ${profile.graduationYear})` : ""
  });
  if (aiReview.ok) {
    await recordAiUsage({
      userId: req.user.uid,
      feature: "resume_analysis",
      model: aiReview.model,
      status: "success",
      latencyMs: aiReview.latencyMs,
      metadata: { resume_id: record.id }
    });
  }

  return res.json({
    resume_id: record.id,
    original_name: record.originalName,
    analyzed_at: new Date().toISOString(),
    generation_source: aiReview.ok ? "gemini" : "fallback",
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
    readability_notes: (aiReview.ok && aiReview.data.readability_notes)
      || "Use concise action-oriented bullet points with measurable impact, clear section headings, and consistent date formatting.",
    formatting_issues: (aiReview.ok && aiReview.data.formatting_issues.length)
      ? aiReview.data.formatting_issues
      : (words.length < 80
        ? ["Limited plain text was extracted; verify your PDF is text-based rather than a scanned image."]
        : []),
    language_issues: aiReview.ok ? aiReview.data.language_issues : [],
    improvement_recommendations: (aiReview.ok && aiReview.data.improvement_recommendations.length)
      ? aiReview.data.improvement_recommendations
      : [
          "Quantify outcomes in project and experience bullets (latency, users, accuracy, or time saved).",
          "Highlight target role keywords in a dedicated Technical Skills section.",
          "Include links to a GitHub repository or live portfolio demonstrating your strongest projects."
        ],
    improved_resume_draft: (aiReview.ok && aiReview.data.improved_resume_draft)
      || [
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
}));

// --- Job Description Analyzer ---
router.post("/job-descriptions/analyze", asyncRoute(async (req, res) => {
  const body = req.body || {};
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (description.length < 50 || description.length > 12000) {
    return res.status(422).json({ detail: "Job description must be between 50 and 12,000 characters." });
  }
  const resumeId = typeof body.resume_id === "string" && body.resume_id ? body.resume_id : null;
  let selectedResume = null;
  let selectedResumeText = "";
  if (resumeId) {
    const candidateResume = await getFileByOwner(req.user.uid, resumeId, req.accessToken);
    if (candidateResume && candidateResume.category === "resumes") {
      selectedResume = candidateResume;
      const resumeBuffer = await downloadPrivateObject({
        uid: req.user.uid,
        bucket: candidateResume.bucket,
        storagePath: candidateResume.storagePath,
        storageProvider: candidateResume.storage_provider
      }).catch(() => null);
      if (resumeBuffer) {
        selectedResumeText = extractReadableText(resumeBuffer, candidateResume.contentType);
      }
    }
  }

  const firstLine = description.split(/\r?\n/).find((line) => line.trim().length > 2) || "Target Role";
  const jobTitle = firstLine.trim().slice(0, 120);

  const allSkills = [...new Set(CAREER_CATALOG.flatMap((c) => [...c.core_skills, ...c.technologies]))];
  const lowerDesc = description.toLowerCase();
  const requiredSkills = allSkills.filter((skill) => lowerDesc.includes(skill.toLowerCase()));
  const finalRequiredSkills = requiredSkills.length ? requiredSkills : ["Problem solving", "Git", "Testing"];

  const profile = await getStudentProfile(req.user.uid, req.accessToken);
  const candidateContext = [
    selectedResumeText || "",
    profile?.interests || "",
    profile?.degree || "",
    profile?.department || ""
  ].join(" ").toLowerCase();

  const matchingSkills = finalRequiredSkills.filter((skill) => candidateContext.includes(skill.toLowerCase()));
  const missingSkills = finalRequiredSkills.filter((skill) => !matchingSkills.includes(skill));

  const aiJd = await analyzeJobDescriptionWithGemini({
    jobTitle,
    description,
    candidateContext,
    missingSkills
  });
  if (aiJd.ok) {
    await recordAiUsage({
      userId: req.user.uid,
      feature: "job_description_analysis",
      model: aiJd.model,
      status: "success",
      latencyMs: aiJd.latencyMs,
      metadata: { job_title: jobTitle }
    });
  }

  const analysis = {
    analysis_id: crypto.randomUUID(),
    description,
    job_title: jobTitle,
    generation_source: aiJd.ok ? "gemini" : "fallback",
    required_skills: finalRequiredSkills,
    qualifications: (aiJd.ok && aiJd.data.qualifications.length)
      ? aiJd.data.qualifications
      : [
          "Relevant degree or equivalent practical software/engineering coursework",
          "Portfolio projects demonstrating core role competencies"
        ],
    experience_requirements: (aiJd.ok && aiJd.data.experience_requirements.length)
      ? aiJd.data.experience_requirements
      : [
          "Hands-on project, internship, or lab experience applying core stack technologies"
        ],
    responsibilities: (aiJd.ok && aiJd.data.responsibilities.length)
      ? aiJd.data.responsibilities
      : [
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
    preparation_plan: (aiJd.ok && aiJd.data.preparation_plan.length)
      ? aiJd.data.preparation_plan
      : [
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

  await saveJobDescription(req.user.uid, analysis, req.accessToken);
  return res.status(201).json(analysis);
}));

router.get("/job-descriptions", asyncRoute(async (req, res) => {
  const limit = parseLimit(req.query.limit, 20, 50);
  const items = await listJobDescriptionsByOwner(req.user.uid, limit, req.accessToken);
  res.json({ items });
}));

router.delete("/job-descriptions/:analysisId", asyncRoute(async (req, res) => {
  const deleted = await deleteJobDescriptionByOwner(req.user.uid, req.params.analysisId, req.accessToken);
  if (!deleted) {
    return res.status(404).json({ detail: "Job description analysis not found." });
  }
  return res.status(204).end();
}));

// --- Student Placement Opportunities & Role-Protected Endpoints ---
router.get("/placement/student/drives", (_req, res) => {
  res.json([]);
});

router.get("/placement/student/applications", asyncRoute(async (req, res) => {
  const items = await listApplicationsByOwner(req.user.uid, req.accessToken);
  res.json(items);
}));

router.post("/placement/student/drives/:driveId/applications", (_req, res) => {
  return res.status(404).json({ detail: "Placement drive not found." });
});

router.get("/placement/officer/overview", requireCollegeOfficer, asyncRoute(async (req, res) => {
  res.json({
    role: req.user.role,
    collegeId: req.user.collegeId || null,
    drives: [],
    training_programs: []
  });
}));

router.get("/admin/system-status", requireRole("super_admin"), asyncRoute(async (req, res) => {
  await recordAuditLog({
    actorId: req.user.uid,
    action: "admin_viewed_system_status",
    targetType: "system"
  });
  return res.json({
    database: getPersistenceStatus(),
    storage: getSupabaseStorageStatus(),
    gemini: getGeminiStatus()
  });
}));

router.use((err, _req, res, _next) => {
  console.error("API error:", err instanceof Error ? err.message : err);
  const status = Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
    ? err.statusCode
    : 500;
  const detail = typeof err?.publicMessage === "string" && err.publicMessage.trim()
    ? err.publicMessage.trim()
    : "An unexpected server error occurred.";
  res.status(status).json({ detail });
});

module.exports = router;
