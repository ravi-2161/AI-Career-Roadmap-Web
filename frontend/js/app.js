import {
  getPublicAuthSettings,
  getSupabaseInitializationError,
  handleSupabaseAuthCallbackUrl,
  initSupabase,
  isSupabaseConfigured,
  retrySupabaseInit
} from "./supabase.js";
import {
  API_BASE_URL,
  API_CONFIGURATION_ERROR,
  IS_ANDROID_APP
} from "./config.js";
import {
  listenToAuth,
  registerAccount,
  sendPasswordReset,
  signIn,
  signInWithGoogle,
  signOut,
  updateAccountPassword,
  updateAccountProfile
} from "./services/auth-service.js";
import {
  getStudentProfile,
  listOwnResumes,
  saveStudentProfile
} from "./services/profile-service.js";
import {
  deletePrivateFile,
  downloadPrivateFile,
  downloadPrivateResume,
  listPrivateFiles,
  uploadPrivateFile
} from "./services/storage-service.js";
import {
  deleteResumeFromApi,
  provisionAuthenticatedUser,
  uploadResumeToApi
} from "./services/api-service.js";
import {
  analyzeJobDescription,
  analyzeResume,
  deleteJobDescription,
  listJobDescriptions
} from "./services/document-analysis-service.js";
import {
  createCareerRecommendation,
  listCareerRecommendations
} from "./services/career-recommendation-service.js";
import {
  completeInterview,
  createInterview,
  deleteInterview,
  getInterview,
  listInterviews,
  submitInterviewAnswer
} from "./services/interview-service.js";
import {
  analyzeSkillGap,
  archiveRoadmap,
  createRoadmap,
  deleteRoadmap,
  listRoadmapCatalog,
  listRoadmaps,
  regenerateRoadmap,
  updateRoadmapProgress,
  updateRoadmapStatus
} from "./services/roadmap-service.js";
import {
  getCourse,
  getMyLearning,
  listCourses,
  saveCourse,
  unsaveCourse,
  updateCourseProgress
} from "./services/course-service.js";
import {
  downloadPlacementReport,
  placementApiRequest
} from "./services/placement-service.js";

const careerDomains = [
  "Software Development",
  "Full Stack Development",
  "Python Development",
  "Java Development",
  "Data Analytics",
  "Data Science",
  "Artificial Intelligence",
  "Machine Learning",
  "Cloud Computing",
  "DevOps",
  "Cybersecurity",
  "Networking",
  "Database Administration",
  "UI/UX Design",
  "Mobile App Development",
  "Testing and QA"
];

const roadmapDurations = [
  ["30_days", "30 days"],
  ["60_days", "60 days"],
  ["90_days", "90 days"],
  ["3_months", "3 months"],
  ["6_months", "6 months"],
  ["12_months", "12 months"],
  ["custom", "Custom duration"]
];
const interviewCategories = [
  ["hr", "HR Interview"],
  ["technical", "Technical Interview"],
  ["python", "Python Interview"],
  ["java", "Java Interview"],
  ["web_development", "Web Development"],
  ["database", "Database Interview"],
  ["cloud_computing", "Cloud Computing"],
  ["devops", "DevOps"],
  ["networking", "Networking"],
  ["cybersecurity", "Cybersecurity"],
  ["project_based", "Project-based Interview"]
];
const icon = (name, className = "icon") =>
  `<svg class="${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

const workspaces = {
  student: {
    label: "Student",
    groups: [
      { title: "OVERVIEW", items: [["dashboard", "Dashboard", "grid"]] },
      {
        title: "CAREER JOURNEY",
        items: [
          ["career-advisor", "Career Advisor", "spark"],
          ["skills", "Skills", "chart"],
          ["roadmap", "Roadmap", "route"],
          ["courses", "Courses", "book"],
          ["projects", "Projects", "code"]
        ]
      },
      {
        title: "PREPARATION",
        items: [
          ["resume", "Resume", "file"],
          ["interviews", "Interviews", "mic"],
          ["job-matching", "Job Matching", "brief"],
          ["placement-opportunities", "Placement opportunities", "calendar"]
        ]
      },
      { title: "PERSONAL", items: [["progress", "Progress", "chart"], ["profile", "Profile & settings", "user"]] }
    ],
    mobile: [["dashboard", "Home", "grid"], ["roadmap", "Roadmap", "route"], ["courses", "Courses", "book"], ["interviews", "Practice", "mic"], ["profile", "Profile", "user"]]
  },
  officer: {
    label: "Placement officer",
    groups: [
      { title: "OVERVIEW", items: [["officer-dashboard", "Dashboard", "grid"]] },
      {
        title: "CAMPUS PLACEMENTS",
        items: [
          ["students", "Students", "users"],
          ["departments", "Departments", "building"],
          ["skill-analytics", "Skill analytics", "chart"],
          ["training", "Training programs", "book"],
          ["drives", "Placement drives", "calendar"],
          ["applications", "Applications", "file"]
        ]
      },
      { title: "REPORTING", items: [["readiness", "Readiness reports", "chart"], ["exports", "Export reports", "file"]] }
    ],
    mobile: [["officer-dashboard", "Home", "grid"], ["students", "Students", "users"], ["drives", "Drives", "calendar"], ["readiness", "Reports", "chart"], ["exports", "Export", "file"]]
  },
  admin: {
    label: "Super admin",
    groups: [
      { title: "OVERVIEW", items: [["admin-dashboard", "Dashboard", "grid"]] },
      {
        title: "PLATFORM",
        items: [
          ["colleges", "Colleges", "building"],
          ["departments", "Departments", "building"],
          ["users", "Users", "users"],
          ["roles", "Roles & access", "lock"],
          ["catalogue", "Career catalogue", "book"],
          ["ai-usage", "AI usage", "spark"],
          ["audit-logs", "Audit logs", "file"],
          ["system-settings", "System settings", "settings"]
        ]
      }
    ],
    mobile: [["admin-dashboard", "Home", "grid"], ["colleges", "Colleges", "building"], ["users", "Users", "users"], ["ai-usage", "AI usage", "spark"], ["system-settings", "Settings", "settings"]]
  }
};

const pages = {
  dashboard: { title: "Dashboard", description: "Your career journey, all in one place.", icon: "grid" },
  "career-advisor": { title: "Career advisor", description: "Explore a direction that fits your interests, strengths and goals.", icon: "spark" },
  skills: { title: "Skill gap analysis", description: "Understand the skills required for the roles you want to pursue.", icon: "chart" },
  roadmap: { title: "Learning roadmaps", description: "Explore 16 curated learning paths or generate a personalized AI roadmap.", icon: "route" },
  courses: { title: "Courses", description: "Discover verified courses, tutorials, and official docs connected to your roadmaps.", icon: "book" },
  projects: { title: "Project recommendations", description: "Build practical experience with projects relevant to your goals.", icon: "code" },
  resume: { title: "Resume analyzer", description: "Get structured feedback on a resume when analysis is available.", icon: "file" },
  interviews: { title: "Mock interviews", description: "Practice interview skills with guided preparation.", icon: "mic" },
  "job-matching": { title: "Job description analyzer", description: "Compare a job description with your skills and experience.", icon: "brief" },
  "placement-opportunities": { title: "Placement opportunities", description: "Review drives shared by your college and track applications.", icon: "calendar" },
  progress: { title: "Progress tracker", description: "Track milestones across your learning and preparation.", icon: "chart" },
  profile: { title: "Profile & settings", description: "Manage your account and student profile.", icon: "user" },
  onboarding: { title: "Your student profile", description: "Share a little context so your career workspace is ready.", icon: "user" },
  assessment: { title: "Career assessment", description: "Reflect on your interests and career preferences.", icon: "spark" },
  login: { title: "Welcome back", description: "Sign in to continue to your career workspace.", icon: "user" },
  register: { title: "Create your account", description: "Start building a more intentional career journey.", icon: "user" },
  "officer-dashboard": { title: "Placement overview", description: "A workspace for coordinating campus career preparation.", icon: "grid" },
  students: { title: "Student management", description: "Review and support students across your institution.", icon: "users" },
  departments: { title: "Department management", description: "Organize departments and their placement activity.", icon: "building" },
  "skill-analytics": { title: "Skill analytics", description: "Understand skills across your student community.", icon: "chart" },
  training: { title: "Training programs", description: "Plan training aligned to student and employer needs.", icon: "book" },
  drives: { title: "Placement drives", description: "Coordinate employer visits and campus opportunities.", icon: "calendar" },
  applications: { title: "Applications", description: "Follow student applications across placement drives.", icon: "file" },
  readiness: { title: "Student readiness", description: "Review readiness signals for your placement cohort.", icon: "chart" },
  exports: { title: "Export reports", description: "Prepare placement reports for your institution.", icon: "file" },
  "admin-dashboard": { title: "Platform overview", description: "A high-level workspace for platform administration.", icon: "grid" },
  colleges: { title: "College management", description: "Manage institutions connected to the platform.", icon: "building" },
  users: { title: "User management", description: "Review platform accounts and access.", icon: "users" },
  roles: { title: "Role management", description: "Configure access roles and platform permissions.", icon: "lock" },
  catalogue: { title: "Career & skill catalogue", description: "Maintain the career and skill taxonomy used across the platform.", icon: "book" },
  "ai-usage": { title: "AI usage monitoring", description: "Monitor usage after AI services and reporting are connected.", icon: "spark" },
  "audit-logs": { title: "Audit logs", description: "Review administrative events and platform activity.", icon: "file" },
  "system-settings": { title: "System settings", description: "Configure platform-wide settings and integrations.", icon: "settings" }
};

const roleRoutes = {
  student: new Set([
    "dashboard", "career-advisor", "skills", "roadmap", "courses", "projects",
    "resume", "interviews", "job-matching", "placement-opportunities", "progress", "onboarding", "assessment",
    "profile"
  ]),
  officer: new Set([
    "officer-dashboard", "students", "departments", "skill-analytics", "training",
    "drives", "applications", "readiness", "exports", "profile"
  ]),
  admin: new Set([
    "admin-dashboard", "colleges", "departments", "users", "roles", "catalogue", "ai-usage",
    "audit-logs", "system-settings", "profile"
  ])
};

const roleWorkspace = {
  student: "student",
  placement_officer: "officer",
  super_admin: "admin"
};

const workspaceHome = {
  student: "dashboard",
  placement_officer: "officer-dashboard",
  super_admin: "admin-dashboard"
};

const copy = {
  dashboard: {
    eyebrow: "YOUR CAREER JOURNEY",
    heading: "Your next step starts here.",
    body: "Set up your profile to prepare for career guidance and placement. Your workspace will fill with real information as services connect.",
    icon: "spark"
  },
  skills: {
    eyebrow: "CAREER JOURNEY",
    heading: "Know what to build next.",
    body: "Compare your current proficiency with the curated requirements for a career path and get a prioritized learning order."
  },
  roadmap: {
    eyebrow: "YOUR PLAN",
    heading: "Your learning path starts here.",
    body: "Generate a week-by-week learning plan from your selected career, current skills, study time, and verified learning resources."
  },
  courses: {
    eyebrow: "LEARNING LIBRARY",
    heading: "The right resource, at the right time.",
    body: "Learning resources will appear here when the recommendation service is connected. No course catalogue is available yet."
  },
  projects: {
    eyebrow: "BUILD YOUR EXPERIENCE",
    heading: "Learn by making something real.",
    body: "Project suggestions will be matched to your interests and target skills after recommendations are available."
  },
  resume: {
    eyebrow: "RESUME REVIEW",
    heading: "Make your experience easy to understand.",
    body: "Upload a PDF or Word document privately, review its extracted details, compare it with selected career roles, and prepare an improved draft."
  },
  "job-matching": {
    eyebrow: "JOB DESCRIPTION REVIEW",
    heading: "Understand what a role is asking for.",
    body: "Extract job requirements, compare them with your profile and analyzed resume, and plan focused preparation."
  },
  "placement-opportunities": {
    eyebrow: "CAMPUS OPPORTUNITIES",
    heading: "Explore placement drives from your college.",
    body: "Only opportunities published for your assigned college are shown. Eligibility is checked against your saved student profile and available preparation activity."
  },
  interviews: {
    eyebrow: "PRACTICE SPACE",
    heading: "Prepare for the conversation.",
    body: "Practice one question at a time, receive constructive feedback, and build an improvement plan from your answers."
  },
  progress: {
    eyebrow: "YOUR GROWTH",
    heading: "Small steps add up.",
    body: "Progress appears once milestones and completed learning activities are available from your account."
  },
  assessment: {
    eyebrow: "CAREER ASSESSMENT",
    heading: "Start with what matters to you.",
    body: "Your answers can help shape a career profile. The assessment service is not connected yet, so this form does not submit or store responses."
  },
  "officer-dashboard": {
    eyebrow: "PLACEMENT OFFICE",
    heading: "Support every student's next step.",
    body: "Connect an authorized placement account and the student, employer, and readiness services to see your campus overview."
  },
  students: {
    eyebrow: "CAMPUS PLACEMENTS",
    heading: "Student records belong to your institution.",
    body: "Student records will appear here after the placement API and role permissions are configured. No records are loaded in this preview."
  },
  departments: {
    eyebrow: "INSTITUTION",
    heading: "A clearer view across departments.",
    body: "Department data will appear when your institution's workspace is connected."
  },
  "skill-analytics": {
    eyebrow: "SKILL INSIGHTS",
    heading: "See where training can make a difference.",
    body: "Skill insights require real student and assessment data. Charts will be shown after the analytics API is available."
  },
  training: {
    eyebrow: "TRAINING",
    heading: "Turn capability gaps into action.",
    body: "Training programs can be coordinated here when program management is connected to the placement API."
  },
  drives: {
    eyebrow: "EMPLOYER RELATIONS",
    heading: "Bring opportunity to campus.",
    body: "Placement drives will appear here when the authorized placement service is connected."
  },
  applications: {
    eyebrow: "APPLICATIONS",
    heading: "Keep every application in view.",
    body: "Application records require a connected placement service and authorized officer access."
  },
  readiness: {
    eyebrow: "READINESS REPORTS",
    heading: "Help students prepare with confidence.",
    body: "Readiness reports are generated from student activity and assessment data. No report data is available in this preview."
  },
  exports: {
    eyebrow: "REPORTING",
    heading: "Share a reliable picture of placement activity.",
    body: "Exports will be available when placement reports and institution data are connected. This screen does not generate sample reports."
  },
  "admin-dashboard": {
    eyebrow: "PLATFORM ADMINISTRATION",
    heading: "A healthier platform starts with clear visibility.",
    body: "Use an authorized super-admin account and connect platform services to see real system information."
  },
  colleges: {
    eyebrow: "INSTITUTIONS",
    heading: "Institution records, in one place.",
    body: "College records require the admin API and an authorized super-admin account."
  },
  users: {
    eyebrow: "PLATFORM ACCESS",
    heading: "People and accounts.",
    body: "User records are protected and will appear only after admin authorization and user-management APIs are implemented."
  },
  roles: {
    eyebrow: "ACCESS CONTROL",
    heading: "The right access for every responsibility.",
    body: "Role and permission management is not connected. Workspace selection here only previews the interface and grants no access."
  },
  catalogue: {
    eyebrow: "PLATFORM CONTENT",
    heading: "Build a trusted career catalogue.",
    body: "Career and skill catalogue entries require an authenticated admin service."
  },
  "ai-usage": {
    eyebrow: "AI GOVERNANCE",
    heading: "Make AI usage accountable.",
    body: "Usage monitoring will be available after AI requests are routed through authenticated, metered backend services."
  },
  "audit-logs": {
    eyebrow: "AUDITABILITY",
    heading: "A clear record of platform changes.",
    body: "Audit events will appear when administrative actions are implemented and recorded by the backend."
  },
  "system-settings": {
    eyebrow: "CONFIGURATION",
    heading: "Manage connected services.",
    body: "System settings require authenticated admin APIs. Sensitive configuration must remain on the server."
  }
};

const state = {
  role: null,
  route: "dashboard",
  user: null,
  profile: null,
  careerRecommendations: [],
  careerRecommendationsError: null,
  careerRecommendationsLoading: false,
  careerRecommendationsLoadedFor: null,
  careerRecommendationSubmitting: false,
  placement: {
    cache: {},
    errors: {},
    loading: new Set(),
    filters: { search: "", departmentId: "", graduationYear: "" },
    reportType: "readiness",
    trainingEnrollmentProgramId: null,
    trainingEnrollments: []
  },
  skillGapResult: null,
  skillGapCareer: "Software Development",
  currentSkillsText: "",
  skillGapError: null,
  skillGapLoading: false,
  roadmaps: [],
  roadmapsError: null,
  roadmapsLoading: false,
  roadmapsLoadedFor: null,
  selectedRoadmapId: null,
  roadmapTab: "explore",
  roadmapStatusFilter: "all",
  roadmapCatalog: [],
  roadmapCatalogLoading: false,
  roadmapCatalogError: null,
  roadmapCatalogLoadedFor: null,
  roadmapCatalogFilters: { q: "", category: "all", difficulty: "all", technology: "all" },
  roadmapCatalogMeta: { categories: [], difficulties: ["beginner", "intermediate", "advanced"], technologies: [] },
  previewCatalogPathId: null,
  roadmapStartingPathId: null,
  roadmapCareer: "Python Development",
  roadmapTargetJob: "",
  roadmapEducation: "",
  roadmapExperience: "",
  roadmapInterests: "",
  roadmapDuration: "90_days",
  customDurationDays: 90,
  weeklyStudyHours: 8,
  roadmapFocusNotes: "",
  roadmapCreating: false,
  roadmapUpdatingItem: null,
  roadmapRegenerating: false,
  pendingRoadmapDelete: null,
  courses: [],
  coursesLoading: false,
  coursesError: null,
  coursesLoadedFor: null,
  coursesFilters: { q: "", category: "all", difficulty: "all", pricing: "all", provider: "all", state: "all" },
  coursesMeta: { categories: [], difficulties: ["beginner", "intermediate", "advanced"], pricing: ["free", "paid"], providers: [] },
  selectedCourseId: null,
  selectedCourseDetail: null,
  selectedCourseLoading: false,
  courseActionBusyId: null,
  courseReturnRoute: null,
  myLearning: null,
  myLearningLoading: false,
  myLearningError: null,
  myLearningLoadedFor: null,
  resumes: [],
  resumesError: null,
  resumesLoading: false,
  resumesLoadedFor: null,
  resumeCareerDomains: ["Software Development"],
  resumeAnalysis: null,
  resumeAnalysisLoadingId: null,
  resumeAnalysisError: null,
  pendingResumeDelete: null,
  privateFiles: [],
  privateFilesCategory: "all",
  privateFilesLoading: false,
  privateFilesError: null,
  privateFilesLoadedFor: null,
  privateFileUploading: false,
  pendingPrivateFileDelete: null,
  jobDescriptions: [],
  jobDescriptionsError: null,
  jobDescriptionsLoading: false,
  jobDescriptionsLoadedFor: null,
  selectedJobDescriptionId: null,
  jobAnalysis: null,
  jobAnalysisError: null,
  jobAnalysisLoading: false,
  pendingJobDescriptionDelete: null,
  interviews: [],
  interviewsError: null,
  interviewsLoading: false,
  interviewsLoadedFor: null,
  interviewSession: null,
  interviewSessionError: null,
  interviewSessionLoading: false,
  interviewStarting: false,
  interviewAnswerSubmitting: false,
  interviewReportLoading: false,
  interviewActionError: null,
  interviewAnswerText: "",
  interviewShowFeedback: false,
  interviewCategory: "technical",
  interviewDifficulty: "beginner",
  interviewQuestionCount: 5,
  interviewSpeechListening: false,
  interviewSpeechError: null,
  pendingInterviewDelete: null,
  interviewViewEpoch: 0,
  interviewHistoryEpoch: 0,
  authReady: false,
  authError: null,
  authEpoch: 0,
  apiOnline: false,
  menuOpen: false
};

const content = document.querySelector("#page-content");
const sidebar = document.querySelector("#sidebar");
const toastRegion = document.querySelector("#toast-region");
const dialog = document.querySelector("#app-dialog");
let toastTimer;
let interviewRecognition = null;
const sessionTasks = new Map();

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function activeWorkspace() {
  return workspaces[state.role] || workspaces.student;
}

function isPublicRoute(route) {
  return route === "login" || route === "register";
}

function authorizedRoute(route) {
  if (isPublicRoute(route) || !state.authReady) return route;
  if (!state.user || !state.role) return "login";
  if (!roleRoutes[state.role]?.has(route)) return workspaceHome[state.role];
  return route;
}

function navigate(route, options = {}) {
  if (!pages[route]) return;
  state.route = authorizedRoute(route);
  state.menuOpen = false;
  const hash = `#${state.route}`;
  if (location.hash !== hash) {
    if (options.replaceUrl) history.replaceState({ route: state.route }, "", hash);
    else if (options.updateUrl !== false) history.pushState({ route: state.route }, "", hash);
  }
  render();
}

function renderNavigation() {
  const nav = document.querySelector("#side-nav");
  const mobileNav = document.querySelector("#mobile-nav");
  const assignedRole = document.querySelector("#assigned-role");
  const isAuthorized = Boolean(state.user && state.role && state.authReady);
  assignedRole.textContent = isAuthorized
    ? activeWorkspace().label
    : state.user && !state.authReady
      ? "Verifying account…"
      : "Sign in to continue";
  document.querySelector("#role-note").textContent = isAuthorized
    ? "Role and college access are verified by the backend."
    : "Your navigation appears after your account is verified.";
  if (!isAuthorized) {
    nav.innerHTML = "";
    mobileNav.innerHTML = "";
    mobileNav.hidden = true;
    return;
  }
  nav.innerHTML = activeWorkspace().groups.map((group) => `
    <div class="nav-group">
      <div class="nav-heading">${group.title}</div>
      ${group.items.map(([route, label, glyph]) => `
        <button type="button" class="nav-item${state.route === route ? " is-active" : ""}" data-route="${route}"${state.route === route ? ' aria-current="page"' : ""}>
          ${icon(glyph)}<span>${label}</span>
        </button>
      `).join("")}
    </div>
  `).join("");
  mobileNav.innerHTML = activeWorkspace().mobile.map(([route, label, glyph]) => `
    <button type="button" class="mobile-nav-item${state.route === route ? " is-active" : ""}" data-route="${route}"${state.route === route ? ' aria-current="page"' : ""}>
      ${icon(glyph)}<span>${label}</span>
    </button>
  `).join("");
  mobileNav.hidden = false;
}

function headerActions() {
  return `<button type="button" class="button button-secondary button-small" data-route="profile">${icon("user")} Account</button>`;
}

function pageHeader(route, action = "") {
  const page = pages[route];
  return `
    <div class="page-heading">
      <div>
        <div class="page-eyebrow">${state.role ? activeWorkspace().label : "Account"}</div>
        <h1>${page.title}</h1>
        <p>${page.description}</p>
      </div>
      ${action}
    </div>
  `;
}

function notice({ title = "Service not connected", body = "This feature needs a backend service that isn't available yet.", action = "No data has been sent or generated." } = {}) {
  return `
    <section class="service-notice" aria-label="Feature availability">
      <span class="notice-symbol">${icon("lock")}</span>
      <div>
        <strong>${title}</strong>
        <p>${body}</p>
        <span class="notice-footnote">${action}</span>
      </div>
    </section>
  `;
}

function emptyPanel({ iconName = "spark", title = "Nothing here yet", body = "Connect the required service to see real information here." } = {}) {
  return `
    <div class="empty-state">
      <span class="empty-icon">${icon(iconName)}</span>
      <h3>${title}</h3>
      <p>${body}</p>
    </div>
  `;
}

function placementQuery(values) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

function placementCacheKey(route) {
  if (route === "readiness" || route === "exports") {
    return `${route}:${state.placement.reportType}:${state.placement.filters.departmentId}`;
  }
  return route;
}

async function requestPlacementScreen(route) {
  const user = state.user;
  if (!user) throw new Error("Sign in to load this workspace.");
  const reportType = route === "readiness" ? "readiness" : state.placement.reportType;
  const reportQuery = placementQuery({
    department_id: state.placement.filters.departmentId
  });
  const reportPath = `/api/v1/placement/reports/${encodeURIComponent(reportType)}${reportQuery ? `?${reportQuery}` : ""}`;
  switch (route) {
    case "officer-dashboard":
      return placementApiRequest(user, "/api/v1/placement/dashboard");
    case "students": {
      const filters = placementQuery({
        limit: 1000,
        department_id: state.placement.filters.departmentId,
        graduation_year: state.placement.filters.graduationYear,
        search: state.placement.filters.search
      });
      const [directory, departments] = await Promise.all([
        placementApiRequest(user, `/api/v1/placement/students?${filters}`),
        placementApiRequest(user, "/api/v1/placement/departments")
      ]);
      return { ...directory, departments };
    }
    case "departments": {
      const departments = await placementApiRequest(user, "/api/v1/placement/departments");
      if (state.role !== "super_admin") return departments;
      const colleges = await placementApiRequest(user, "/api/v1/admin/colleges");
      return { departments, colleges };
    }
    case "skill-analytics":
      return placementApiRequest(user, "/api/v1/placement/skill-analytics");
    case "training":
      return placementApiRequest(user, "/api/v1/placement/training-programs");
    case "drives":
      return placementApiRequest(user, "/api/v1/placement/drives");
    case "applications":
      return placementApiRequest(user, "/api/v1/placement/applications");
    case "placement-opportunities": {
      const [drives, applications] = await Promise.all([
        placementApiRequest(user, "/api/v1/placement/student/drives"),
        placementApiRequest(user, "/api/v1/placement/student/applications")
      ]);
      return { drives, applications };
    }
    case "readiness":
    case "exports": {
      const [report, departments] = await Promise.all([
        placementApiRequest(user, reportPath),
        placementApiRequest(user, "/api/v1/placement/departments")
      ]);
      return { report, departments };
    }
    case "admin-dashboard":
      return placementApiRequest(user, "/api/v1/admin/dashboard");
    case "colleges":
      return placementApiRequest(user, "/api/v1/admin/colleges");
    case "users":
    case "roles": {
      const [users, colleges] = await Promise.all([
        placementApiRequest(user, "/api/v1/admin/users"),
        placementApiRequest(user, "/api/v1/admin/colleges")
      ]);
      return { users, colleges };
    }
    case "catalogue": {
      const [careers, skills] = await Promise.all([
        placementApiRequest(user, "/api/v1/admin/catalogue/careers"),
        placementApiRequest(user, "/api/v1/admin/catalogue/skills")
      ]);
      return { careers, skills };
    }
    case "ai-usage":
      return placementApiRequest(user, "/api/v1/admin/ai-usage");
    case "audit-logs":
      return placementApiRequest(user, "/api/v1/admin/audit-logs");
    case "system-settings":
      return placementApiRequest(user, "/api/v1/admin/settings");
    default:
      return null;
  }
}

async function loadPlacementScreen(route, force = false) {
  const cacheKey = placementCacheKey(route);
  if (!state.user || state.placement.loading.has(cacheKey)) return;
  if (!force && Object.prototype.hasOwnProperty.call(state.placement.cache, cacheKey)) return;
  const user = state.user;
  const epoch = state.authEpoch;
  state.placement.loading.add(cacheKey);
  delete state.placement.errors[cacheKey];
  render();
  try {
    const data = await requestPlacementScreen(route);
    if (state.user?.uid !== user.uid || state.authEpoch !== epoch) return;
    state.placement.cache[cacheKey] = data;
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== epoch) return;
    state.placement.errors[cacheKey] = error.message || "Could not load this placement workspace.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === epoch) {
      state.placement.loading.delete(cacheKey);
      if (state.route === route) render();
    }
  }
}

function refreshPlacementData(route = state.route) {
  state.placement.cache = {};
  state.placement.errors = {};
  if (placementRoutes.has(route)) void loadPlacementScreen(route, true);
}

const placementRoutes = new Set([
  "officer-dashboard", "students", "departments", "skill-analytics", "training",
  "drives", "applications", "readiness", "exports", "admin-dashboard", "colleges",
  "users", "roles", "catalogue", "ai-usage", "audit-logs", "system-settings",
  "placement-opportunities"
]);

function placementStatCard(label, value, caption, glyph) {
  return `
    <article class="stat-card">
      <div class="stat-label"><span>${escapeHTML(label)}</span>${icon(glyph)}</div>
      <strong>${escapeHTML(value ?? "—")}</strong>
      <span class="stat-caption">${escapeHTML(caption)}</span>
    </article>
  `;
}

function placementLoadNotice(route) {
  const key = placementCacheKey(route);
  if (state.placement.loading.has(key)) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading authorized placement data…</span></div>`;
  }
  const error = state.placement.errors[key];
  return error
    ? `<div class="service-notice" role="alert"><span class="notice-symbol">${icon("lock")}</span><div><strong>Could not load this workspace</strong><p>${escapeHTML(error)}</p><button class="text-button" type="button" data-action="refresh-placement">Retry</button></div></div>`
    : "";
}

function placementTable(headers, rows, emptyMessage = "No records are available.") {
  return `
    <div class="table-scroll">
      <table>
        <thead><tr>${headers.map((header) => `<th scope="col">${escapeHTML(header)}</th>`).join("")}</tr></thead>
        <tbody>${rows.length ? rows.join("") : `<tr><td colspan="${headers.length}">${emptyPanel({ title: "No records yet", body: emptyMessage })}</td></tr>`}</tbody>
      </table>
    </div>
  `;
}

function placementStatus(value) {
  return `<span class="status-chip">${escapeHTML(String(value || "unknown").replaceAll("_", " "))}</span>`;
}

function displayMetric(value, suffix = "") {
  return value === null || value === undefined ? "—" : `${value}${suffix}`;
}

function placementDashboardScreen(route) {
  const isOfficer = route === "officer-dashboard";
  const data = state.placement.cache[route];
  const details = copy[route];
  if (!data) {
    return `${pageHeader(route)}${placementLoadNotice(route) || emptyPanel({ title: "Loading workspace", body: "Authorized data will appear when it is available." })}`;
  }
  const metrics = isOfficer
    ? [
      placementStatCard("Students", data.student_count, "In your authorized college", "users"),
      placementStatCard("Active placement drives", data.active_drives, "Published drives", "brief"),
      placementStatCard("Applications", data.application_count, "Current records", "file"),
      placementStatCard("Average readiness", displayMetric(data.average_readiness, "%"), `${data.students_with_readiness} students with enough activity`, "chart")
    ]
    : [
      placementStatCard("Colleges", data.college_count, "Managed institutions", "building"),
      placementStatCard("Accounts", data.user_count, "Provisioned users", "users"),
      placementStatCard("Departments", data.department_count, "Across colleges", "brief"),
      placementStatCard("AI usage events", data.ai_usage_events, "Recorded service events", "spark")
    ];
  const rows = isOfficer
    ? (data.recent_students || []).map((student) => `<tr><td><strong>${escapeHTML(student.full_name)}</strong><small>${escapeHTML(student.email || "")}</small></td><td>${escapeHTML(student.department || "—")}</td><td>${displayMetric(student.readiness_score, "%")}</td><td>${displayMetric(student.roadmap_progress, "%")}</td></tr>`)
    : [];
  return `
    ${pageHeader(route, `<button class="button button-secondary button-small" type="button" data-action="refresh-placement">${icon("refresh")} Refresh</button>`)}
    <section class="welcome-banner ${isOfficer ? "welcome-sage" : "welcome-ink"}">
      <div class="welcome-copy"><span class="welcome-kicker">${details.eyebrow}</span><h2>Welcome${state.user?.displayName ? `, ${escapeHTML(state.user.displayName)}` : ""}.</h2><p>${escapeHTML(details.body)}</p></div>
      <div class="welcome-art" aria-hidden="true"><div class="art-center art-center-logo"><img class="welcome-logo" src="/assets/aistudio/CareerGo_Climb_Toward_Success_no_bg_ec1504c8.png" alt=""></div></div>
    </section>
    <div class="stats-grid">${metrics.join("")}</div>
    <div class="section-grid">
      <section class="panel panel-large">
        <div class="panel-heading"><div><h2>${isOfficer ? "Recent student readiness" : "Platform overview"}</h2><p>${isOfficer ? "Scores use available saved learning and preparation signals only." : "Counts returned from Supabase PostgreSQL by the admin API."}</p></div></div>
        ${isOfficer ? placementTable(["STUDENT", "DEPARTMENT", "READINESS", "ROADMAP"], rows, "Students will appear when their account is assigned to this college and they have saved placement activity.") : emptyPanel({ iconName: "building", title: "Manage platform records", body: "Open the institution, user, catalogue, AI usage, and audit sections from the sidebar." })}
      </section>
      <section class="panel action-panel"><div class="panel-heading"><div><h2>Quick actions</h2><p>Open a protected workspace</p></div></div>
        <button type="button" class="quick-link" data-route="${isOfficer ? "students" : "colleges"}"><span class="quick-link-icon">${icon(isOfficer ? "users" : "building")}</span><span><strong>${isOfficer ? "Review students" : "Manage colleges"}</strong><small>${isOfficer ? "Filter by department and graduation year" : "Add or update institution records"}</small></span>${icon("arrow")}</button>
        <button type="button" class="quick-link" data-route="${isOfficer ? "drives" : "users"}"><span class="quick-link-icon">${icon(isOfficer ? "calendar" : "lock")}</span><span><strong>${isOfficer ? "Manage placement drives" : "Manage accounts"}</strong><small>${isOfficer ? "Set eligibility criteria and track applications" : "Invite users and assign authorized roles"}</small></span>${icon("arrow")}</button>
      </section>
    </div>
    ${isOfficer ? notice({ title: "Readiness is not a hiring prediction", body: data.readiness_note, action: "Only activity signals available in the authorized college records are included." }) : ""}
  `;
}

function statCard(label, glyph) {
  const signedIn = Boolean(state.user && state.role === "student");
  const roadmapsLoaded = signedIn && !state.roadmapsLoading && !state.roadmapsError
    && state.roadmapsLoadedFor === state.user.uid;
  const interviewsLoaded = signedIn && !state.interviewsLoading && !state.interviewsError
    && state.interviewsLoadedFor === state.user.uid;
  const profileReady = Boolean(
    state.profile?.degree
    && state.profile?.department
    && state.profile?.graduationYear
  );
  const completedRoadmapItems = state.roadmaps.reduce(
    (total, roadmap) => total + (roadmap.progress?.completed_items || 0),
    0
  );
  const interviewCount = state.interviews.filter((interview) => interview.status === "completed").length;
  const values = {
    "Career profile": {
      value: !signedIn ? "—" : profileReady ? "Ready" : "Incomplete",
      caption: !signedIn ? "Sign in to load your profile" : profileReady ? "Saved to your student account" : "Complete your student profile"
    },
    "Learning milestones": {
      value: !signedIn ? "—" : state.roadmapsLoading ? "…" : state.roadmapsError ? "Unavailable" : roadmapsLoaded ? completedRoadmapItems : "—",
      caption: !signedIn ? "Sign in to load learning progress" : state.roadmapsLoading ? "Loading saved roadmaps" : state.roadmapsError ? "Could not load saved roadmaps" : roadmapsLoaded ? "Completed items in saved roadmaps" : "Roadmap progress not loaded"
    },
    "Preparation activity": {
      value: !signedIn ? "—" : state.interviewsLoading ? "…" : state.interviewsError ? "Unavailable" : interviewsLoaded ? interviewCount : "—",
      caption: !signedIn ? "Sign in to load practice history" : state.interviewsLoading ? "Loading interview history" : state.interviewsError ? "Could not load interview history" : interviewsLoaded ? "Completed mock interviews" : "Interview history not loaded"
    }
  };
  const metric = values[label];
  return `
    <article class="stat-card">
      <div class="stat-label"><span>${escapeHTML(label)}</span>${icon(glyph)}</div>
      <strong class="${metric.value === "—" ? "stat-unavailable" : ""}">${escapeHTML(String(metric.value))}</strong>
      <span class="stat-caption">${escapeHTML(metric.caption)}</span>
    </article>
  `;
}

function myLearningDashboardSection() {
  if (!state.user || state.role !== "student") return "";
  if (state.myLearningLoading && !state.myLearning) {
    return `<section class="panel my-learning-panel"><div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your My Learning overview…</span></div></section>`;
  }
  if (state.myLearningError && !state.myLearning) {
    return `<section class="panel my-learning-panel"><div class="empty-state"><h3>My Learning could not be loaded</h3><p>${escapeHTML(state.myLearningError)}</p><button type="button" class="button button-secondary button-small" data-action="retry-my-learning">Try again</button></div></section>`;
  }
  const ml = state.myLearning;
  if (!ml) return "";
  const s = ml.summary || {};
  const cont = ml.continue_learning;
  const activeRoadmaps = ml.active_roadmaps || [];
  const completedRoadmaps = ml.completed_roadmaps || [];
  const savedCourses = ml.saved_courses || [];
  const completedCourses = ml.completed_courses || [];
  const recentlyViewed = ml.recently_viewed_courses || [];

  return `
    <section class="panel my-learning-panel">
      <div class="panel-heading">
        <div>
          <h2>My Learning</h2>
          <p>Real progress across your roadmaps, saved courses, and completed milestones</p>
        </div>
        <div class="inline-actions">
          <button type="button" class="button button-secondary button-small" data-route="roadmap">${icon("route")} Roadmaps</button>
          <button type="button" class="button button-primary button-small" data-route="courses">${icon("book")} Explore courses</button>
        </div>
      </div>

      <div class="ml-metrics-grid">
        <article class="ml-metric-card"><span>Active roadmaps</span><strong>${s.active_roadmaps_count ?? 0}</strong></article>
        <article class="ml-metric-card"><span>Completed roadmaps</span><strong>${s.completed_roadmaps_count ?? 0}</strong></article>
        <article class="ml-metric-card"><span>Saved courses</span><strong>${s.saved_courses_count ?? 0}</strong></article>
        <article class="ml-metric-card"><span>Completed courses</span><strong>${s.completed_courses_count ?? 0}</strong></article>
        <article class="ml-metric-card"><span>Overall progress</span><strong>${s.overall_progress_percentage ?? 0}%</strong></article>
      </div>

      ${cont ? `
        <div class="ml-continue-card">
          <div class="ml-continue-copy">
            <span class="field-hint">CONTINUE LEARNING · ${escapeHTML(cont.stage_title || "Next step")}</span>
            <h3>${escapeHTML(cont.roadmap_title)}</h3>
            <p>Next up: <strong>${escapeHTML(cont.next_step_title)}</strong> (${cont.progress_percentage ?? 0}% complete)</p>
          </div>
          <button type="button" class="button button-primary" data-action="resume-roadmap" data-roadmap-id="${escapeHTML(cont.roadmap_id)}">Resume learning ${icon("arrow")}</button>
        </div>
      ` : `
        <div class="ml-continue-card ml-continue-empty">
          <div class="ml-continue-copy">
            <span class="field-hint">CONTINUE LEARNING</span>
            <h3>Start your first learning path</h3>
            <p>Choose one of 16 curated roadmaps or generate a personalized AI plan to track your daily progress.</p>
          </div>
          <button type="button" class="button button-primary" data-route="roadmap">Explore 16 roadmaps ${icon("arrow")}</button>
        </div>
      `}

      <div class="ml-columns">
        <div class="ml-col">
          <h3>Active &amp; completed roadmaps</h3>
          ${(activeRoadmaps.length || completedRoadmaps.length) ? `
            <div class="ml-list">
              ${[...activeRoadmaps, ...completedRoadmaps].slice(0, 5).map((rm) => `
                <article class="ml-item-row">
                  <div class="ml-item-main">
                    <div class="ml-item-top">
                      <strong>${escapeHTML(rm.career_path)}</strong>
                      <span class="status-chip">${escapeHTML(rm.status)}</span>
                    </div>
                    <div class="roadmap-progress-track ml-mini-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${rm.progress?.percentage ?? 0}"><span style="width:${rm.progress?.percentage ?? 0}%"></span></div>
                    <small class="helper-text">${rm.progress?.percentage ?? 0}% complete · ${rm.progress?.completed_items ?? 0}/${rm.progress?.total_items ?? 0} items</small>
                  </div>
                  <button type="button" class="button button-quiet button-small" data-action="resume-roadmap" data-roadmap-id="${escapeHTML(rm.roadmap_id)}">Open</button>
                </article>
              `).join("")}
            </div>
          ` : `<p class="helper-text">No roadmaps started yet. Browse the 16 curated learning paths to get started.</p>`}
        </div>

        <div class="ml-col">
          <h3>Saved &amp; completed courses</h3>
          ${(savedCourses.length || completedCourses.length) ? `
            <div class="ml-list">
              ${[...completedCourses, ...savedCourses.filter((sc) => !completedCourses.some((cc) => cc.course_id === sc.course_id))].slice(0, 5).map((course) => `
                <article class="ml-item-row">
                  <div class="ml-item-main">
                    <strong>${escapeHTML(course.title)}</strong>
                    <small class="helper-text">${escapeHTML(course.provider)} · ${course.user_state?.status === "completed" ? "Completed" : course.user_state?.status === "in_progress" ? "In progress" : "Saved"}</small>
                  </div>
                  <button type="button" class="button button-quiet button-small" data-action="open-course-detail" data-course-id="${escapeHTML(course.course_id)}" data-return-route="dashboard">Details</button>
                </article>
              `).join("")}
            </div>
          ` : `<p class="helper-text">No saved or completed courses yet. Bookmark verified courses from the Courses directory.</p>`}
        </div>
      </div>

      ${recentlyViewed.length ? `
        <div class="ml-recent-section">
          <h3>Recently viewed courses</h3>
          <div class="ml-recent-grid">
            ${recentlyViewed.slice(0, 4).map((course) => `
              <button type="button" class="ml-recent-card" data-action="open-course-detail" data-course-id="${escapeHTML(course.course_id)}" data-return-route="dashboard">
                <span class="field-hint">${escapeHTML(course.category)}</span>
                <strong>${escapeHTML(course.title)}</strong>
                <small>${escapeHTML(course.provider)} · ${course.is_free ? "Free" : "Paid"}</small>
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}
    </section>
  `;
}

function studentDashboardActivityMarkup() {
  if (!state.user || state.role !== "student") {
    return emptyPanel({
      iconName: "lock",
      title: "Sign in to load your private activity",
      body: "The dashboard does not display sample or unauthenticated student records."
    });
  }
  if (state.careerRecommendationsLoading || state.roadmapsLoading || state.interviewsLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your saved career and preparation activity…</span></div>`;
  }
  const errors = [
    ["careerRecommendationsError", "retry-career-recommendations"],
    ["roadmapsError", "retry-roadmaps"],
    ["interviewsError", "retry-interviews"]
  ].filter(([key]) => state[key]);
  if (errors.length) {
    return `<div class="service-notice" role="alert"><div><strong>Some dashboard data could not be loaded</strong><p>${errors.map(([key]) => escapeHTML(state[key])).join("<br>")}</p>${errors.map(([, action]) => `<button type="button" class="button button-secondary button-small" data-action="${action}">Retry</button>`).join(" ")}</div></div>`;
  }
  const latestRecommendation = state.careerRecommendations[0]?.recommendations?.[0];
  const latestRoadmap = state.roadmaps[0];
  const latestInterview = state.interviews[0];
  if (!state.profile && !latestRecommendation && !latestRoadmap && !latestInterview) {
    return emptyPanel({
      iconName: "chart",
      title: "No saved activity yet",
      body: "Save your student profile, generate a career recommendation, or create a roadmap to see real account data here."
    });
  }
  return `
    <div class="dashboard-activity-list">
      ${state.profile ? `<article><span class="field-hint">STUDENT PROFILE</span><strong>${escapeHTML(state.profile.degree || "Degree not set")} · ${escapeHTML(state.profile.department || "Department not set")}</strong><p class="helper-text">Graduation year: ${escapeHTML(String(state.profile.graduationYear || "Not set"))}</p></article>` : ""}
      ${latestRecommendation ? `<article><span class="field-hint">TOP CAREER MATCH</span><strong>${escapeHTML(latestRecommendation.career_path)}</strong><p class="helper-text">${escapeHTML(String(latestRecommendation.compatibility_score))}/100 compatibility · ${escapeHTML(latestRecommendation.career_domain)}</p><button type="button" class="button button-quiet button-small" data-route="career-advisor">View recommendation</button></article>` : ""}
      ${latestRoadmap ? `<article><span class="field-hint">LATEST ROADMAP</span><strong>${escapeHTML(latestRoadmap.career_path)}</strong><p class="helper-text">${escapeHTML(String(latestRoadmap.progress?.percentage ?? 0))}% complete · ${escapeHTML(latestRoadmap.duration_label)}</p><button type="button" class="button button-quiet button-small" data-action="resume-roadmap" data-roadmap-id="${escapeHTML(latestRoadmap.roadmap_id)}">Continue roadmap</button></article>` : ""}
      ${latestInterview ? `<article><span class="field-hint">LATEST MOCK INTERVIEW</span><strong>${escapeHTML(latestInterview.category.replaceAll("_", " "))} · ${escapeHTML(latestInterview.status)}</strong><p class="helper-text">${escapeHTML(String(latestInterview.answered_count))} of ${escapeHTML(String(latestInterview.question_count))} questions answered${typeof latestInterview.overall_score === "number" ? ` · ${escapeHTML(String(latestInterview.overall_score))}/100` : ""}</p><button type="button" class="button button-quiet button-small" data-route="interviews">Open practice history</button></article>` : ""}
    </div>
  `;
}

function homeScreen(route) {
  if (route !== "dashboard") return placementDashboardScreen(route);
  const isStudent = route === "dashboard";
  const body = copy[route];
  const welcome = state.user
    ? `Welcome back, ${escapeHTML(state.user.displayName || state.user.email || "there")}.`
    : isStudent ? "Your next step starts here." : body.heading;
  return `
    ${pageHeader(route, isStudent && !state.user ? `<button type="button" class="button button-primary" data-route="login">Sign in ${icon("arrow")}</button>` : headerActions())}
    <section class="welcome-banner">
      <div class="welcome-copy">
        <span class="welcome-kicker">${body.eyebrow}</span>
        <h2>${welcome}</h2>
        <p>${body.body}</p>
        ${isStudent ? `<button type="button" class="button button-light" data-route="onboarding">Set up your profile ${icon("arrow")}</button>` : ""}
      </div>
      <div class="welcome-art" aria-hidden="true">
        <div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>
        <span class="art-star star-one">✦</span><span class="art-star star-two">✳</span>
        <div class="art-center art-center-logo"><img class="welcome-logo" src="/assets/aistudio/CareerGo_Climb_Toward_Success_no_bg_ec1504c8.png" alt=""></div>
      </div>
    </section>
    <div class="stats-grid">
      ${isStudent
        ? statCard("Career profile", "user") + statCard("Learning milestones", "route") + statCard("Preparation activity", "chart")
        : ""}
    </div>
    ${myLearningDashboardSection()}
    <div class="section-grid">
      <section class="panel panel-large">
        <div class="panel-heading">
          <div><h2>Your learning journey</h2><p>Saved profile and activity from your authenticated account</p></div>
          <span class="label-pill"><span class="pill-dot"></span>${state.user ? "Account data" : "Sign in required"}</span>
        </div>
        ${studentDashboardActivityMarkup()}
      </section>
      <section class="panel action-panel">
        <div class="panel-heading"><div><h2>${isStudent ? "A good place to begin" : "Workspace setup"}</h2><p>Choose your next step</p></div></div>
        <button type="button" class="quick-link" data-route="roadmap">
          <span class="quick-link-icon">${icon("route")}</span>
          <span><strong>Explore 16 roadmaps</strong><small>Curated paths and AI-personalized plans</small></span>
          ${icon("arrow")}
        </button>
        <button type="button" class="quick-link" data-route="courses">
          <span class="quick-link-icon">${icon("book")}</span>
          <span><strong>Browse verified courses</strong><small>Free tutorials, docs, and certifications</small></span>
          ${icon("arrow")}
        </button>
        <button type="button" class="quick-link" data-route="career-advisor">
          <span class="quick-link-icon">${icon("spark")}</span>
          <span><strong>Explore career guidance</strong><small>Assessment and career direction</small></span>
          ${icon("arrow")}
        </button>
        ${!state.user ? notice({ title: "Sign in to connect your workspace", body: "The dashboard reads only your saved profile and authorized API history; it never creates demonstration activity.", action: "No personal activity is loaded while signed out." }) : ""}
      </section>
    </div>
  `;
}

function verifiedResourceList(resources) {
  if (!resources.length) return `<p class="helper-text">No verified resources are available for this career yet.</p>`;
  return `<ul class="career-result-list">${resources.map((resource) => {
    let url = "";
    try {
      const parsed = new URL(resource.url);
      if (parsed.protocol === "https:") url = parsed.href;
    } catch {
      return "";
    }
    if (!url) return "";
    return `<li><a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(resource.title)}</a>${resource.provider ? ` <span class="field-hint">· ${escapeHTML(resource.provider)}</span>` : ""}</li>`;
  }).join("")}</ul>`;
}

function careerRecommendationResultsMarkup() {
  if (state.careerRecommendationsLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your saved recommendations…</span></div>`;
  }
  if (state.careerRecommendationsError && !state.careerRecommendations.length) {
    return `<div class="empty-state"><p class="form-feedback feedback-error" role="alert">${escapeHTML(state.careerRecommendationsError)}</p><button type="button" class="button button-secondary" data-action="retry-career-recommendations">Try again</button></div>`;
  }
  const recommendation = state.careerRecommendations[0];
  if (!recommendation) {
    return emptyPanel({
      iconName: "brief",
      title: "No saved recommendations yet",
      body: "Submit your profile details to request a personalized analysis from the configured backend."
    });
  }
  const recommendations = recommendation.recommendations || [];
  return `
    ${state.careerRecommendationsError ? `<p class="form-feedback feedback-error" role="alert">${escapeHTML(state.careerRecommendationsError)}</p>` : ""}
    <p class="helper-text">${escapeHTML(recommendation.scoring_note)} Scores indicate compatibility, not a probability of employment or a hiring guarantee.</p>
    <div class="career-recommendation-list">
      ${recommendations.map((item, index) => {
        const score = Math.max(0, Math.min(100, Number(item.compatibility_score) || 0));
        const resources = [...(item.verified_certifications || []), ...(item.verified_learning_resources || [])];
        return `
          <article class="career-recommendation-card">
            <div class="career-recommendation-heading">
              <div><span class="field-hint">MATCH ${index + 1}</span><h3>${escapeHTML(item.career_path)}</h3><span class="helper-text">${escapeHTML(item.career_domain)}</span></div>
              <strong class="career-score">${score.toFixed(1)}<small>/100</small></strong>
            </div>
            <div class="career-score-track" role="img" aria-label="Compatibility score ${score.toFixed(1)} out of 100"><span style="width:${score}%"></span></div>
            <p>${escapeHTML(item.fit_explanation)}</p>
            <div class="career-result-columns">
              <div><strong>Matching skills</strong><p>${escapeHTML((item.matching_skills || []).join(", ") || "None listed")}</p></div>
              <div><strong>Skills to develop</strong><p>${escapeHTML((item.missing_skills || []).join(", ") || "None listed")}</p></div>
            </div>
            <p><strong>Technologies:</strong> ${escapeHTML((item.required_technologies || []).join(", ") || "Not specified")}</p>
            <p><strong>Learning difficulty:</strong> ${escapeHTML(item.learning_difficulty)}. ${escapeHTML(item.difficulty_explanation)}</p>
            <div class="career-result-columns">
              <div><strong>Relevant roles</strong><p>${escapeHTML((item.relevant_job_roles || []).join(", ") || "Not specified")}</p></div>
              <div><strong>Preparation estimate</strong><p>${escapeHTML(String(item.preparation_timeline_weeks))} weeks</p></div>
            </div>
            <details><summary>Projects, timeline and verified resources</summary>
              ${(item.beginner_projects || []).map((project) => `<div class="career-project"><strong>${escapeHTML(project.title)}</strong><p>${escapeHTML(project.description)}</p><span class="helper-text">${escapeHTML((project.skills_practiced || []).join(", "))}</span></div>`).join("")}
              <ol class="career-result-list">${(item.preparation_timeline || []).map((phase) => `<li><strong>${escapeHTML(phase.focus)}</strong> · ${escapeHTML(String(phase.duration_weeks))} weeks <span class="helper-text">${escapeHTML((phase.milestones || []).join("; "))}</span></li>`).join("")}</ol>
              ${verifiedResourceList(resources)}
            </details>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

function careerRecommendationFormMarkup() {
  const profile = state.profile || {};
  return `
    <form class="feature-form" data-career-recommendation-form>
      <div class="form-grid">
        <div><label for="recommendation-degree">Degree / program</label><input id="recommendation-degree" name="degree" minlength="2" maxlength="120" value="${escapeHTML(profile.degree || "")}" required></div>
        <div><label for="recommendation-department">Department</label><input id="recommendation-department" name="department" minlength="2" maxlength="120" value="${escapeHTML(profile.department || "")}" required></div>
        <div><label for="recommendation-graduation-year">Graduation year</label><input id="recommendation-graduation-year" name="graduation_year" type="number" min="1970" max="${new Date().getFullYear() + 10}" value="${escapeHTML(profile.graduationYear || "")}" required></div>
        <div><label for="recommendation-goals">Career goals <span class="field-hint">Required; separate entries with commas</span></label><input id="recommendation-goals" name="career_goals" maxlength="5000" placeholder="e.g. Build software products, work in cloud engineering" required></div>
        <div><label for="recommendation-skills">Technical skills <span class="field-hint">Optional</span></label><input id="recommendation-skills" name="technical_skills" maxlength="5000" placeholder="e.g. SQL, data analysis"></div>
        <div><label for="recommendation-languages">Programming languages <span class="field-hint">Optional</span></label><input id="recommendation-languages" name="programming_languages" maxlength="3000" placeholder="e.g. Python, Java"></div>
        <div class="field-span"><label for="recommendation-interests">Interests <span class="field-hint">Optional</span></label><input id="recommendation-interests" name="interests" maxlength="3000" value="${escapeHTML(profile.interests || "")}" placeholder="Separate entries with commas"></div>
        <div class="field-span"><label for="recommendation-domains">Preferred domains <span class="field-hint">Optional; use exact career domain names</span></label><input id="recommendation-domains" name="preferred_domains" maxlength="3000" placeholder="e.g. Data Analytics, Cloud Computing"></div>
        <div class="field-span"><label for="recommendation-experience">Experience <span class="field-hint">Optional</span></label><textarea id="recommendation-experience" name="experience" maxlength="4000" placeholder="Relevant work, volunteering, or practical experience"></textarea></div>
        <div><label for="recommendation-projects">Projects <span class="field-hint">Optional; separate entries with commas</span></label><textarea id="recommendation-projects" name="projects" maxlength="5000" placeholder="Project names or concise descriptions"></textarea></div>
        <div><label for="recommendation-certifications">Certifications <span class="field-hint">Optional; separate entries with commas</span></label><textarea id="recommendation-certifications" name="certifications" maxlength="5000" placeholder="Completed certifications"></textarea></div>
      </div>
      <div class="form-actions"><span class="helper-text">Compatibility scores are indicators, not employment probabilities. Your details are sent to the authenticated FastAPI service.</span><button class="button button-primary" type="submit"${state.careerRecommendationSubmitting ? " disabled" : ""}>${state.careerRecommendationSubmitting ? "Generating…" : "Generate recommendations"} ${icon("spark")}</button></div>
      <p class="form-feedback" role="status" data-career-recommendation-feedback></p>
    </form>
  `;
}

function advisorScreen() {
  const hasStudentAccess = state.user && state.role === "student";
  return `
    ${pageHeader("career-advisor", `<button type="button" class="button button-primary" data-route="assessment">${icon("spark")} Start assessment</button>`)}
    ${!hasStudentAccess ? notice({ title: "Sign in as a student to request recommendations", body: "Recommendations are generated by FastAPI using your submitted profile and server-side Gemini configuration. No sample results are shown.", action: "Sign in to load saved recommendations or submit a profile." }) : ""}
    <div class="section-grid advisor-grid">
      <section class="panel">
        <div class="panel-heading"><div><h2>Career assessment</h2><p>Reflect on interests, strengths and priorities</p></div><span class="feature-index">01</span></div>
        ${emptyPanel({ iconName: "spark", title: "Assessment is not connected", body: "The assessment service is not implemented yet; no answers are submitted or stored." })}
        <button type="button" class="button button-secondary" data-route="assessment">Open assessment ${icon("arrow")}</button>
      </section>
      <section class="panel form-panel career-recommendation-form-panel">
        <div class="panel-heading"><div><h2>Career recommendations</h2><p>Submit verified profile details to the real recommendation API</p></div><span class="feature-index">02</span></div>
        ${hasStudentAccess ? careerRecommendationFormMarkup() : `<p class="helper-text">The authenticated student form is available after account verification.</p>`}
      </section>
    </div>
    <section class="panel career-results-panel">
      <div class="panel-heading"><div><h2>Your saved recommendations</h2><p>Results are persisted to your private Supabase PostgreSQL account.</p></div><button type="button" class="button button-quiet button-small" data-action="retry-career-recommendations"${!hasStudentAccess || state.careerRecommendationsLoading ? " disabled" : ""}>Refresh</button></div>
      ${hasStudentAccess ? careerRecommendationResultsMarkup() : emptyPanel({ iconName: "brief", title: "Sign in to view private results", body: "Recommendation history is scoped to the authenticated student." })}
    </section>
  `;
}

function resumeListMarkup() {
  if (state.resumesLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your private resumes…</span></div>`;
  }
  if (state.resumesError) {
    return `<div class="empty-state"><p class="form-feedback feedback-error" role="alert">${escapeHTML(state.resumesError)}</p><button type="button" class="button button-secondary" data-action="retry-resumes">Try again</button></div>`;
  }
  if (!state.user || !state.resumes.length) {
    return `<div class="empty-state"><span class="empty-icon">${icon("file")}</span><h3>No saved resumes</h3><p>Upload a PDF or DOCX, then analyze it using your selected career roles.</p></div>`;
  }
  return `
    <h3>Your private resumes</h3>
    ${state.resumes.map((resume) => `
      <div class="resume-record">
        <span class="quick-link-icon">${icon("file")}</span>
        <span class="resume-record-copy"><strong>${escapeHTML(resume.originalName)}</strong><small>${Math.ceil(resume.size / 1024)} KB · ${resume.analysis ? "Analysis available" : "Private to you"}</small></span>
        <button type="button" class="button button-secondary button-small" data-action="analyze-resume" data-resume-id="${escapeHTML(resume.id)}"${state.resumeAnalysisLoadingId === resume.id ? " disabled" : ""}>${state.resumeAnalysisLoadingId === resume.id ? "Analyzing…" : "Analyze"}</button>
        ${resume.analysis ? `<button type="button" class="button button-quiet button-small" data-action="view-resume-analysis" data-resume-id="${escapeHTML(resume.id)}">View results</button>` : ""}
        <button type="button" class="icon-button" aria-label="Download ${escapeHTML(resume.originalName)}" data-action="download-resume" data-resume-id="${escapeHTML(resume.id)}">${icon("arrow")}</button>
        <button type="button" class="icon-button" aria-label="Delete ${escapeHTML(resume.originalName)}" data-action="delete-resume" data-resume-id="${escapeHTML(resume.id)}">${icon("close")}</button>
      </div>
    `).join("")}
  `;
}

function privateFilesVaultMarkup() {
  const categoryLabels = {
    all: "All files",
    resumes: "Resumes",
    certificates: "Certificates",
    "learning-materials": "Learning materials",
    "course-thumbnails": "Course thumbnails"
  };
  const visible = state.privateFilesCategory === "all"
    ? state.privateFiles
    : state.privateFiles.filter((file) => file.category === state.privateFilesCategory);

  let bodyMarkup = "";
  if (state.privateFilesLoading) {
    bodyMarkup = `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your private files…</span></div>`;
  } else if (state.privateFilesError) {
    bodyMarkup = `<div class="empty-state"><p class="form-feedback feedback-error" role="alert">${escapeHTML(state.privateFilesError)}</p><button type="button" class="button button-secondary" data-action="retry-private-files">Try again</button></div>`;
  } else if (!visible.length) {
    bodyMarkup = `<div class="empty-state"><span class="empty-icon">${icon("file")}</span><h3>No files in this category</h3><p>Upload certificates, learning PDFs, resumes, or course thumbnails to keep them stored privately under your account.</p></div>`;
  } else {
    bodyMarkup = visible.map((file) => `
      <div class="resume-record">
        <span class="quick-link-icon">${icon("file")}</span>
        <span class="resume-record-copy">
          <strong>${escapeHTML(file.title || file.originalName)}</strong>
          <small>${escapeHTML(categoryLabels[file.category] || file.category)} · ${Math.max(1, Math.ceil((file.size || 0) / 1024))} KB · Private signed download</small>
        </span>
        <button type="button" class="button button-secondary button-small" data-action="download-private-file" data-file-id="${escapeHTML(file.file_id || file.id)}">Download</button>
        <button type="button" class="icon-button" aria-label="Delete ${escapeHTML(file.originalName)}" data-action="delete-private-file" data-file-id="${escapeHTML(file.file_id || file.id)}">${icon("close")}</button>
      </div>
    `).join("");
  }

  return `
    <section class="panel" style="margin-top: 20px;">
      <div class="panel-heading">
        <div>
          <h2>Certificates &amp; Learning Materials</h2>
          <p>Store resumes, certificates, learning PDFs, and thumbnails privately with temporary signed download links.</p>
        </div>
        <button type="button" class="button button-quiet button-small" data-action="retry-private-files"${state.privateFilesLoading ? " disabled" : ""}>Refresh</button>
      </div>
      <form class="feature-form" data-private-file-form>
        <div class="field-grid">
          <div>
            <label for="private-file-category">Category</label>
            <select id="private-file-category" name="category">
              <option value="certificates">Certificate (PDF, PNG, JPG, WebP — max 10 MB)</option>
              <option value="learning-materials">Learning material / PDF (PDF, DOCX, TXT, image — max 15 MB)</option>
              <option value="resumes">Resume (PDF, DOCX, TXT — max 10 MB)</option>
              <option value="course-thumbnails">Course thumbnail (PNG, JPG, WebP — max 5 MB)</option>
            </select>
          </div>
          <div>
            <label for="private-file-title">Label <span class="field-hint">Optional</span></label>
            <input id="private-file-title" name="title" type="text" maxlength="140" placeholder="e.g., AWS Cloud Practitioner Certificate">
          </div>
        </div>
        <label for="private-file-input">File</label>
        <input id="private-file-input" name="file" type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp" required>
        <small class="helper-text">Files are validated on the server and organized strictly under your verified account folder. Downloads use short-lived signed URLs.</small>
        <button class="button button-primary" type="submit"${state.privateFileUploading ? " disabled" : ""}>${state.privateFileUploading ? "Uploading…" : "Upload privately"} ${icon("arrow")}</button>
        <p class="form-feedback" role="status" data-private-file-feedback></p>
      </form>
      <div class="filter-pills" role="tablist" aria-label="Filter files by category">
        ${Object.entries(categoryLabels).map(([key, label]) => `
          <button type="button" class="filter-pill${state.privateFilesCategory === key ? " active" : ""}" data-action="filter-private-files" data-file-category="${escapeHTML(key)}">${escapeHTML(label)}</button>
        `).join("")}
      </div>
      <div class="resume-list" id="private-files-list" aria-live="polite" style="margin-top: 14px;">${bodyMarkup}</div>
    </section>
  `;
}

function resumeCareerSelectors() {
  return `
    <fieldset class="career-role-fieldset">
      <legend>Compare with target career roles <span class="field-hint">Choose 1–5</span></legend>
      <div class="career-role-checkboxes">
        ${careerDomains.map((domain) => `
          <label class="career-role-checkbox">
            <input type="checkbox" name="resume-career-domain" value="${escapeHTML(domain)}"${state.resumeCareerDomains.includes(domain) ? " checked" : ""}>
            <span>${escapeHTML(domain)}</span>
          </label>
        `).join("")}
      </div>
      <small class="helper-text">Skill matches are based on text found in your resume. No hiring or ATS score is produced.</small>
    </fieldset>
  `;
}

function resumeAnalysisMarkup(analysis) {
  if (state.resumeAnalysisError) {
    return `<div class="service-notice" role="alert"><div><strong>Resume analysis unavailable</strong><p>${escapeHTML(state.resumeAnalysisError)}</p></div></div>`;
  }
  if (!analysis) {
    return `<div class="empty-state"><h3>Analysis will appear here</h3><p>Choose an uploaded resume and select one or more career roles to get structured feedback.</p></div>`;
  }
  const personalDetails = [
    ["Name", analysis.personal_details.full_name],
    ["Email", analysis.personal_details.email],
    ["Phone", analysis.personal_details.phone],
    ["Location", analysis.personal_details.location]
  ].filter(([, value]) => value);
  const renderSimpleList = (items, emptyText) => (
    items.length
      ? `<ul class="document-list">${items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`
      : `<p class="helper-text">${escapeHTML(emptyText)}</p>`
  );
  const roleMatches = analysis.career_role_matches.map((role) => `
    <article class="document-role-match">
      <h3>${escapeHTML(role.career_path)}</h3>
      <div class="document-skill-groups">
        <div><strong>Found in resume</strong>${renderSimpleList(role.matching_skills, "No core skills matched in the extracted text.")}</div>
        <div><strong>Skills to develop</strong>${renderSimpleList(role.missing_skills, "All catalogued core skills were found in the extracted text.")}</div>
      </div>
    </article>
  `).join("");
  return `
    <article class="document-analysis-result">
      <div class="document-result-header">
        <div><span class="page-eyebrow">RESUME ANALYSIS</span><h2>${escapeHTML(analysis.original_name)}</h2><p>${analysis.extracted_word_count} extracted words · ${analysis.extracted_page_count} page(s)</p></div>
        <span class="document-state-chip">${escapeHTML(analysis.readability_assessment)} readability</span>
      </div>
      ${analysis.text_was_truncated ? `<p class="analysis-caution" role="status">The resume exceeded the text-processing limit; only the extracted portion shown above was analyzed.</p>` : ""}
      <p class="analysis-limitations">${escapeHTML(analysis.limitations)}</p>
      <div class="document-analysis-grid">
        <section class="panel"><div class="panel-heading"><div><h2>Personal details</h2><p>Detected locally; contact fields are redacted before Gemini analysis.</p></div></div>
          ${personalDetails.length ? `<dl class="personal-detail-list">${personalDetails.map(([label, value]) => `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join("")}</dl>` : `<p class="helper-text">No name, email, phone, or location was detected.</p>`}
          ${analysis.personal_details.links.length ? `<h3>Links</h3><ul>${analysis.personal_details.links.map((link) => `<li>${escapeHTML(link)}</li>`).join("")}</ul>` : ""}
        </section>
        <section class="panel"><div class="panel-heading"><div><h2>Missing sections</h2><p>Sections the analyzer could not find</p></div></div>
          ${analysis.missing_sections.length ? renderSimpleList(analysis.missing_sections.map((section) => section.replaceAll("_", " ")), "No common resume sections were flagged as missing.") : `<p class="helper-text">No common resume sections were flagged as missing.</p>`}
        </section>
      </div>
      <section class="panel"><div class="panel-heading"><div><h2>Career-role comparison</h2><p>Textual core-skill evidence only; not a job eligibility or hiring score</p></div></div><div class="document-role-grid">${roleMatches}</div></section>
      <div class="document-analysis-grid">
        <section class="panel"><div class="panel-heading"><div><h2>Education</h2></div></div>
          ${analysis.education.length ? `<ul class="document-entity-list">${analysis.education.map((item) => `<li><strong>${escapeHTML(item.qualification)}</strong><span>${escapeHTML([item.institution, item.dates].filter(Boolean).join(" · "))}</span>${item.details.length ? renderSimpleList(item.details, "") : ""}</li>`).join("")}</ul>` : `<p class="helper-text">No education details were extracted.</p>`}
        </section>
        <section class="panel"><div class="panel-heading"><div><h2>Skills and certifications</h2></div></div>
          <h3>Skills</h3>${analysis.skills.length ? `<div class="document-tag-list">${analysis.skills.map((skill) => `<span>${escapeHTML(skill)}</span>`).join("")}</div>` : `<p class="helper-text">No skills were extracted.</p>`}
          <h3>Certifications</h3>${renderSimpleList(analysis.certifications, "No certifications were extracted.")}
        </section>
        <section class="panel"><div class="panel-heading"><div><h2>Experience</h2></div></div>
          ${analysis.experience.length ? `<ul class="document-entity-list">${analysis.experience.map((item) => `<li><strong>${escapeHTML(item.role)}</strong><span>${escapeHTML([item.organization, item.dates].filter(Boolean).join(" · "))}</span>${renderSimpleList(item.achievements, "")}</li>`).join("")}</ul>` : `<p class="helper-text">No experience details were extracted.</p>`}
        </section>
        <section class="panel"><div class="panel-heading"><div><h2>Projects</h2></div></div>
          ${analysis.projects.length ? `<ul class="document-entity-list">${analysis.projects.map((project) => `<li><strong>${escapeHTML(project.name)}</strong><span>${escapeHTML(project.description)}</span>${project.technologies.length ? `<div class="document-tag-list">${project.technologies.map((technology) => `<span>${escapeHTML(technology)}</span>`).join("")}</div>` : ""}</li>`).join("")}</ul>` : `<p class="helper-text">No projects were extracted.</p>`}
        </section>
      </div>
      <section class="panel"><div class="panel-heading"><div><h2>Readability and formatting</h2><p>${escapeHTML(analysis.readability_notes)}</p></div></div>
        ${analysis.formatting_issues.length ? renderSimpleList(analysis.formatting_issues, "No text-visible formatting issues were flagged.") : `<p class="helper-text">No text-visible formatting issues were flagged. Visual layout is not evaluated.</p>`}
      </section>
      <section class="panel"><div class="panel-heading"><div><h2>Spelling and grammar</h2><p>Only issues whose original wording appears in the extracted text are shown.</p></div></div>
        ${analysis.language_issues.length ? `<ul class="language-issue-list">${analysis.language_issues.map((issue) => `<li><span class="issue-type">${escapeHTML(issue.issue_type)}</span><div><strong>${escapeHTML(issue.original_text)}</strong><span>${escapeHTML(issue.suggested_text)}</span><p>${escapeHTML(issue.explanation)}</p></div></li>`).join("")}</ul>` : `<p class="helper-text">No specific spelling or grammar issues were identified.</p>`}
      </section>
      <section class="panel"><div class="panel-heading"><div><h2>Recommended improvements</h2></div></div>${renderSimpleList(analysis.improvement_recommendations, "No improvements suggested.")}</section>
      <details class="panel improved-resume-panel"><summary>Review improved resume draft</summary><p class="analysis-limitations">Check every statement for accuracy and edit the draft before using it.</p><pre>${escapeHTML(analysis.improved_resume_draft)}</pre></details>
    </article>
  `;
}

function jobResumeOptions() {
  const resumesWithAnalysis = state.resumes.filter((resume) => resume.analysis);
  return `<option value="">Use my saved profile only</option>${resumesWithAnalysis.map((resume) => `
    <option value="${escapeHTML(resume.id)}"${state.jobAnalysis?.resume_id === resume.id ? " selected" : ""}>${escapeHTML(resume.originalName)}</option>
  `).join("")}`;
}

function jobDescriptionHistoryMarkup() {
  if (state.jobDescriptionsLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading saved job descriptions…</span></div>`;
  }
  if (state.jobDescriptionsError) {
    return `<div class="empty-state"><p class="form-feedback feedback-error" role="alert">${escapeHTML(state.jobDescriptionsError)}</p><button type="button" class="button button-secondary" data-action="retry-job-descriptions">Try again</button></div>`;
  }
  if (!state.jobDescriptions.length) {
    return `<div class="empty-state"><h3>No saved analyses</h3><p>Your private job-description analyses will appear here.</p></div>`;
  }
  return `<div class="job-description-history">${state.jobDescriptions.map((item) => `
    <article class="job-description-history-item${state.selectedJobDescriptionId === item.analysis_id ? " is-selected" : ""}">
      <button type="button" data-action="select-job-analysis" data-analysis-id="${escapeHTML(item.analysis_id)}"><strong>${escapeHTML(item.job_title)}</strong><small>${new Date(item.analyzed_at).toLocaleDateString()}</small></button>
      <button type="button" class="icon-button" aria-label="Delete ${escapeHTML(item.job_title)} analysis" data-action="delete-job-description" data-analysis-id="${escapeHTML(item.analysis_id)}">${icon("close")}</button>
    </article>
  `).join("")}</div>`;
}

function jobAnalysisMarkup(analysis) {
  if (state.jobAnalysisError) {
    return `<div class="service-notice" role="alert"><div><strong>Job description analysis unavailable</strong><p>${escapeHTML(state.jobAnalysisError)}</p></div></div>`;
  }
  if (!analysis) {
    return `<div class="empty-state"><h3>Your job analysis will appear here</h3><p>Paste a complete job description to extract requirements and compare them with your profile.</p></div>`;
  }
  const renderList = (items, emptyText = "No items were extracted.") => (
    items.length ? `<ul class="document-list">${items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : `<p class="helper-text">${escapeHTML(emptyText)}</p>`
  );
  const requirementPanel = (title, matching, missing) => `
    <section class="panel"><div class="panel-heading"><div><h2>${escapeHTML(title)}</h2></div></div>
      <div class="job-requirement-columns"><div><h3>Evidence found (${matching.length})</h3>${renderList(matching, "No matching evidence found.")}</div><div><h3>Gaps to address (${missing.length})</h3>${renderList(missing, "No gaps identified in this category.")}</div></div>
    </section>
  `;
  return `
    <article class="document-analysis-result">
      <div class="document-result-header"><div><span class="page-eyebrow">JOB DESCRIPTION ANALYSIS</span><h2>${escapeHTML(analysis.job_title)}</h2></div><span class="document-state-chip">Private analysis</span></div>
      <p class="analysis-limitations">${escapeHTML(analysis.limitations)}</p>
      <div class="document-analysis-grid">
        <section class="panel"><div class="panel-heading"><div><h2>Required skills</h2></div></div>${renderList(analysis.required_skills)}</section>
        <section class="panel"><div class="panel-heading"><div><h2>Keywords</h2></div></div>${analysis.keywords.length ? `<div class="document-tag-list">${analysis.keywords.map((keyword) => `<span>${escapeHTML(keyword)}</span>`).join("")}</div>` : `<p class="helper-text">No keywords were extracted.</p>`}</section>
      </div>
      ${requirementPanel("Skill match", analysis.matching_skills, analysis.missing_skills)}
      ${requirementPanel("Qualifications", analysis.matching_qualifications, analysis.missing_qualifications)}
      ${requirementPanel("Experience requirements", analysis.matching_experience_requirements, analysis.missing_experience_requirements)}
      <section class="panel"><div class="panel-heading"><div><h2>Responsibilities</h2></div></div>${renderList(analysis.responsibilities)}</section>
      <section class="panel"><div class="panel-heading"><div><h2>Preparation plan</h2><p>Based on extracted requirements and evidence gaps</p></div></div>
        <ol class="preparation-step-list">${analysis.preparation_plan.map((step) => `<li><strong>${escapeHTML(step.title)}</strong><p>${escapeHTML(step.action)}</p><small>${escapeHTML(step.rationale)}</small></li>`).join("")}</ol>
      </section>
      <details class="panel job-description-source"><summary>View saved job description</summary><pre>${escapeHTML(analysis.description)}</pre></details>
    </article>
  `;
}

function analysisTool(route) {
  const details = copy[route];
  let form = "";
  if (route === "resume") {
    form = `
      ${resumeCareerSelectors()}
      <form class="feature-form" data-resume-form>
        <label for="resume-file">Resume file <span class="field-hint">PDF or DOCX, up to 10 MB</span></label>
        <input id="resume-file" name="resume" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required aria-describedby="resume-help">
        <small id="resume-help" class="helper-text">Uploads are validated and stored privately. When you select Analyze, contact details are detected locally and redacted before resume text is sent to Gemini.</small>
        <button class="button button-primary" type="submit">Upload resume privately ${icon("arrow")}</button>
        <p class="form-feedback" role="status" data-feedback></p>
      </form>
      <div class="resume-list" id="resume-list" aria-live="polite">${resumeListMarkup()}</div>
      <div id="resume-analysis-results" aria-live="polite">${resumeAnalysisMarkup(state.resumeAnalysis)}</div>
      ${state.user ? privateFilesVaultMarkup() : ""}
    `;
  } else if (route === "job-matching") {
    form = `
      <form class="feature-form job-description-form" data-job-description-form>
        <label for="job-description">Job description</label>
        <textarea id="job-description" name="description" rows="7" minlength="50" maxlength="12000" placeholder="Paste the role description you'd like to review…" required></textarea>
        <span class="helper-text">50–12,000 characters. The description is sent to Gemini and stored privately in your account for later review or deletion.</span>
        <label for="job-resume">Compare with an analyzed resume <span class="field-hint">Optional</span></label>
        <select id="job-resume" name="resume_id">${jobResumeOptions()}</select>
        <small class="helper-text">Your degree, study year, interests, and selected resume analysis may be used for comparison. Name, email, college, and contact details are excluded.</small>
        <button class="button button-primary" type="submit"${state.jobAnalysisLoading ? " disabled" : ""}>${state.jobAnalysisLoading ? "Analyzing…" : "Analyze job description"} ${icon("arrow")}</button>
        <p class="form-feedback" role="status" data-job-feedback></p>
      </form>
      <section class="job-description-workspace">
        <aside class="panel job-description-history-panel"><div class="panel-heading"><div><h2>Saved analyses</h2><p>Private to your account</p></div></div>${jobDescriptionHistoryMarkup()}</aside>
        <div id="job-description-results">${jobAnalysisMarkup(state.jobAnalysis)}</div>
      </section>
    `;
  } else if (route === "assessment") {
    form = `
      <form class="feature-form" data-offline-form>
        <label for="interest-area">What kind of work interests you?</label>
        <select id="interest-area" required><option value="">Choose an area</option><option>Building software and systems</option><option>Working with data and insights</option><option>Designing products and experiences</option><option>Researching and solving complex problems</option><option>Leading teams and initiatives</option></select>
        <label for="career-priority">What matters most in your next role?</label>
        <select id="career-priority" required><option value="">Choose a priority</option><option>Learning and growth</option><option>Meaningful impact</option><option>Creative problem-solving</option><option>Stability and structure</option><option>Collaboration and community</option></select>
        <label for="assessment-context">Anything else you'd like to consider? <span class="field-hint">Optional</span></label>
        <textarea id="assessment-context" rows="3" maxlength="1000" placeholder="Add context that may help shape your direction…"></textarea>
        <button class="button button-primary" type="submit">Check assessment availability ${icon("arrow")}</button>
        <p class="form-feedback" role="status" data-feedback></p>
      </form>
    `;
  }

  return `
    ${pageHeader(route)}
    ${notice({
      title: route === "resume" ? "Private storage and analysis are available" : route === "job-matching" ? "Job description analysis is available" : "Analysis service unavailable",
      body: details.body,
      action: route === "resume"
        ? "Files and saved analyses are owner-scoped. The original document is never sent to Gemini."
        : "Form inputs are validated locally; no information is sent until an endpoint is available."
    })}
    <section class="panel form-panel">
      <div class="panel-heading"><div><h2>${route === "assessment" ? "A few questions to get started" : route === "resume" ? "Choose a resume to review" : "Analyze a job description"}</h2><p>Required fields are marked in your browser</p></div></div>
      ${form}
    </section>
  `;
}

function interviewCategoryLabel(value) {
  return interviewCategories.find(([category]) => category === value)?.[1] || value;
}

function interviewHistoryMarkup() {
  if (state.interviewsLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your private interview history…</span></div>`;
  }
  if (state.interviewsError) {
    return `<div class="empty-state"><p class="form-feedback feedback-error" role="alert">${escapeHTML(state.interviewsError)}</p><button class="button button-secondary" type="button" data-action="retry-interviews">Try again</button></div>`;
  }
  if (!state.interviews.length) {
    return `<div class="empty-state"><h3>No practice sessions yet</h3><p>Your completed and in-progress interviews will appear here.</p></div>`;
  }
  return `
    <div class="interview-history-list">
      ${state.interviews.map((item) => `
        <article class="interview-history-item${state.interviewSession?.interview_id === item.interview_id ? " is-selected" : ""}">
          <button type="button" data-action="open-interview" data-interview-id="${escapeHTML(item.interview_id)}">
            <strong>${escapeHTML(interviewCategoryLabel(item.category))}</strong>
            <small>${escapeHTML(item.difficulty)} · ${item.answered_count}/${item.question_count} answered</small>
            <small>${new Date(item.updated_at).toLocaleDateString()}${item.overall_score === null ? "" : ` · ${item.overall_score}%`}</small>
          </button>
          <button type="button" class="icon-button" aria-label="Delete ${escapeHTML(interviewCategoryLabel(item.category))} interview" data-action="delete-interview" data-interview-id="${escapeHTML(item.interview_id)}">${icon("close")}</button>
        </article>
      `).join("")}
    </div>
  `;
}

function interviewScoreMarkup(scores, overallScore, scale = 5) {
  const dimensions = [
    ["technical_accuracy", "Technical accuracy"],
    ["clarity", "Clarity"],
    ["relevance", "Relevance"],
    ["problem_solving", "Problem-solving"],
    ["communication_quality", "Communication"]
  ];
  return `
    <div class="interview-score-grid">
      ${dimensions.map(([key, label]) => {
        const score = scores[key];
        const percentage = Math.round(score / scale * 100);
        return `
          <div class="interview-score-card">
            <span>${escapeHTML(label)}</span>
            <strong>${score}${scale === 5 ? "/5" : "%"}</strong>
            <span class="interview-score-track" role="progressbar" aria-label="${escapeHTML(label)}" aria-valuemin="0" aria-valuemax="${scale}" aria-valuenow="${score}"><span style="width:${percentage}%"></span></span>
          </div>
        `;
      }).join("")}
      <div class="interview-score-card interview-overall-score">
        <span>Overall practice score</span><strong>${overallScore}%</strong>
        <span class="interview-score-track" role="progressbar" aria-label="Overall practice score" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${overallScore}"><span style="width:${overallScore}%"></span></span>
      </div>
    </div>
  `;
}

function interviewEvaluationMarkup(question, questionNumber) {
  const evaluation = question.evaluation;
  const renderItems = (items, emptyText) => items.length
    ? `<ul class="interview-feedback-list">${items.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`
    : `<p class="helper-text">${escapeHTML(emptyText)}</p>`;
  return `
    <section class="panel interview-feedback-panel" aria-live="polite">
      <div class="panel-heading"><div><span class="page-eyebrow">QUESTION ${questionNumber} FEEDBACK</span><h2>${escapeHTML(question.topic)}</h2></div><strong class="interview-question-score">${evaluation.overall_score}%</strong></div>
      <p class="interview-question-text">${escapeHTML(question.prompt)}</p>
      <details class="interview-answer-review"><summary>Review your answer</summary><p>${escapeHTML(question.answer || "")}</p></details>
      ${interviewScoreMarkup(evaluation.scores, evaluation.overall_score)}
      <p class="interview-evaluation-copy">${escapeHTML(evaluation.feedback)}</p>
      <div class="interview-feedback-columns">
        <div><h3>What worked</h3>${renderItems(evaluation.strengths, "Keep practicing to identify your strengths.")}</div>
        <div><h3>Try improving</h3>${renderItems(evaluation.improvement_suggestions, "No specific suggestions were returned.")}</div>
      </div>
      ${evaluation.weak_topics.length ? `<p class="interview-weak-topics"><strong>Topics to review:</strong> ${evaluation.weak_topics.map(escapeHTML).join(", ")}</p>` : ""}
      <p class="analysis-limitations">${escapeHTML(evaluation.interpretation_note)}</p>
      ${state.interviewActionError ? `<p class="form-feedback feedback-error" role="alert">${escapeHTML(state.interviewActionError)}</p>` : ""}
      ${questionNumber < state.interviewSession.question_count
        ? `<button type="button" class="button button-primary" data-action="continue-interview">Continue to question ${questionNumber + 1} ${icon("arrow")}</button>`
        : `<button type="button" class="button button-primary" data-action="complete-interview"${state.interviewReportLoading ? " disabled" : ""}>${state.interviewReportLoading ? "Preparing report…" : "Generate final performance report"} ${icon("arrow")}</button>`}
    </section>
  `;
}

function interviewReportMarkup(report) {
  return `
    <article class="panel interview-report-panel" aria-live="polite">
      <div class="panel-heading"><div><span class="page-eyebrow">FINAL PERFORMANCE REPORT</span><h2>Your practice review</h2><p>Completed ${new Date(report.completed_at).toLocaleDateString()}</p></div><strong class="interview-question-score">${report.overall_score}%</strong></div>
      ${interviewScoreMarkup(report.dimension_scores, report.overall_score, 100)}
      <section class="interview-report-section"><h3>Performance summary</h3><p>${escapeHTML(report.performance_summary)}</p></section>
      <section class="interview-feedback-columns">
        <div><h3>Strengths</h3><ul class="interview-feedback-list">${report.strengths.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul></div>
        <div><h3>Topics to review</h3>${report.weak_topics.length ? `<ul class="interview-feedback-list">${report.weak_topics.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : `<p class="helper-text">No recurring weak topics were identified in this session.</p>`}</div>
      </section>
      <section class="interview-report-section"><h3>Improvement roadmap</h3>
        <ol class="interview-roadmap-list">${report.improvement_roadmap.map((step) => `
          <li><strong>${escapeHTML(step.title)}</strong><p>${escapeHTML(step.action)}</p><small>Success signal: ${escapeHTML(step.success_signal)}</small></li>
        `).join("")}</ol>
      </section>
      <p class="analysis-limitations">${escapeHTML(report.interpretation_note)}</p>
    </article>
  `;
}

function speechRecognitionAvailable() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function interviewQuestionMarkup(session) {
  const question = session.questions[session.answered_count];
  if (!question) {
    return `<div class="empty-state"><h3>All answers are saved</h3><p>Generate the final report to see your overall practice scores and improvement roadmap.</p>${state.interviewActionError ? `<p class="form-feedback feedback-error" role="alert">${escapeHTML(state.interviewActionError)}</p>` : ""}<button type="button" class="button button-primary" data-action="complete-interview"${state.interviewReportLoading ? " disabled" : ""}>${state.interviewReportLoading ? "Preparing report…" : "Generate final report"} ${icon("arrow")}</button></div>`;
  }
  return `
    <section class="panel interview-question-panel">
      <div class="panel-heading"><div><span class="page-eyebrow">QUESTION ${session.current_question_number} OF ${session.question_count}</span><h2>${escapeHTML(interviewCategoryLabel(session.category))}</h2><p>${escapeHTML(question.topic)} · ${escapeHTML(session.difficulty)} difficulty</p></div><span class="status-chip">${session.answered_count}/${session.question_count} answered</span></div>
      <p class="interview-question-text">${escapeHTML(question.prompt)}</p>
      <form class="feature-form interview-answer-form" data-interview-answer-form data-question-id="${escapeHTML(question.question_id)}">
        <label for="interview-answer">Your answer</label>
        <textarea id="interview-answer" name="answer" rows="7" maxlength="6000" required placeholder="Explain your approach and reasoning…" ${state.interviewAnswerSubmitting ? "disabled" : ""}>${escapeHTML(state.interviewAnswerText)}</textarea>
        <div class="interview-answer-toolbar">
          <small class="helper-text">Your typed answer is saved to this private session. Speech recognition, when available, transcribes locally in your browser; only the transcript is submitted.${speechRecognitionAvailable() ? "" : " Speech recognition is not supported in this browser."}</small>
          <button type="button" class="button button-secondary button-small" data-action="toggle-interview-speech"${speechRecognitionAvailable() && !state.interviewAnswerSubmitting ? "" : " disabled"} aria-pressed="${state.interviewSpeechListening}">${state.interviewSpeechListening ? "Stop dictation" : "Use speech-to-text"} ${icon("mic")}</button>
        </div>
        ${state.interviewSpeechError ? `<p class="form-feedback feedback-error" role="alert">${escapeHTML(state.interviewSpeechError)}</p>` : `<p class="form-feedback" role="status" aria-live="polite">${state.interviewSpeechListening ? "Listening for your answer…" : ""}</p>`}
        <button class="button button-primary" type="submit"${state.interviewAnswerSubmitting ? " disabled" : ""}>${state.interviewAnswerSubmitting ? "Evaluating…" : "Submit answer"} ${icon("arrow")}</button>
        ${state.interviewActionError ? `<p class="form-feedback feedback-error" role="alert">${escapeHTML(state.interviewActionError)}</p>` : ""}
      </form>
    </section>
  `;
}

function interviewSessionMarkup() {
  const session = state.interviewSession;
  if (state.interviewSessionLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Opening your private interview…</span></div>`;
  }
  if (!session) {
    return `
      <section class="panel interview-start-panel">
        <div class="panel-heading"><div><h2>Start a practice session</h2><p>Choose your focus and work through one question at a time.</p></div><span class="feature-index">01</span></div>
        <form class="feature-form" data-interview-start-form>
          <label for="interview-category">Interview category</label>
          <select id="interview-category" name="category" required>
            ${interviewCategories.map(([value, label]) => `<option value="${value}"${state.interviewCategory === value ? " selected" : ""}>${escapeHTML(label)}</option>`).join("")}
          </select>
          <div class="form-grid">
            <div><label for="interview-difficulty">Difficulty</label><select id="interview-difficulty" name="difficulty" required>${["beginner", "intermediate", "advanced"].map((item) => `<option value="${item}"${state.interviewDifficulty === item ? " selected" : ""}>${escapeHTML(item[0].toUpperCase() + item.slice(1))}</option>`).join("")}</select></div>
            <div><label for="interview-question-count">Number of questions</label><input id="interview-question-count" name="question_count" type="number" min="3" max="10" step="1" value="${state.interviewQuestionCount}" required></div>
          </div>
          <small class="helper-text">AI feedback is for practice and may not always be correct. Your session and typed answers are private to your account.</small>
          <button class="button button-primary" type="submit"${state.interviewStarting ? " disabled" : ""}>${state.interviewStarting ? "Generating questions…" : "Start interview"} ${icon("arrow")}</button>
          ${state.interviewActionError ? `<p class="form-feedback feedback-error" role="alert">${escapeHTML(state.interviewActionError)}</p>` : ""}
        </form>
      </section>
    `;
  }
  if (state.interviewShowFeedback && session.answered_count > 0) {
    const question = session.questions[session.answered_count - 1];
    if (question?.evaluation) {
      return interviewEvaluationMarkup(question, session.answered_count);
    }
  }
  if (session.status === "completed" && session.report) {
    return interviewReportMarkup(session.report);
  }
  if (session.answered_count >= session.question_count) {
    return interviewQuestionMarkup(session);
  }
  return interviewQuestionMarkup(session);
}

function interviewScreen() {
  return `
    ${pageHeader("interviews", state.interviewSession ? `<button type="button" class="button button-secondary" data-action="new-interview">${icon("plus")} New session</button>` : "")}
    ${notice({ title: "Private practice, constructive feedback", body: "Gemini generates questions and coaching from your selected category. Performance scores are practice indicators only, not a hiring prediction.", action: "Speech-to-text is optional, uses browser recognition, and sends only the resulting transcript with your answer." })}
    <div class="interview-workspace">
      <section class="interview-session-column">
        ${state.interviewSessionError ? `<div class="service-notice" role="alert"><div><strong>Interview session unavailable</strong><p>${escapeHTML(state.interviewSessionError)}</p></div></div>` : ""}
        ${interviewSessionMarkup()}
      </section>
      <aside class="panel interview-history-panel"><div class="panel-heading"><div><h2>Your sessions</h2><p>Private to your account</p></div><span class="label-pill">${state.interviews.length}</span></div>${interviewHistoryMarkup()}</aside>
    </div>
  `;
}

function genericFeatureScreen(route) {
  const details = copy[route];
  const action = route === "skills" ? `<button type="button" class="button button-secondary" data-route="career-advisor">${icon("spark")} Career advisor</button>`
    : route === "roadmap" ? `<button type="button" class="button button-secondary" data-route="courses">${icon("book")} Browse learning resources</button>`
      : "";
  return `
    ${pageHeader(route, action)}
    ${notice({ title: "No connected data yet", body: details.body, action: "No placeholder data or results are shown." })}
    <div class="section-grid">
      <section class="panel panel-large">
        <div class="panel-heading"><div><h2>${route === "progress" ? "Progress overview" : route === "skills" ? "Skills overview" : route === "roadmap" ? "Your roadmap" : route === "courses" ? "Recommended resources" : route === "projects" ? "Recommended projects" : "Progress overview"}</h2><p>This area will update from your account</p></div><span class="label-pill"><span class="pill-dot"></span> Awaiting data</span></div>
        ${emptyPanel({ iconName: details.icon, title: route === "progress" ? "Your milestones will appear here" : route === "skills" ? "Your skill profile is ready to build" : route === "roadmap" ? "Your plan will appear here" : route === "courses" ? "No resources are connected yet" : route === "projects" ? "No project matches are available yet" : "Nothing to track just yet", body: details.body })}
      </section>
      <section class="panel">
        <div class="panel-heading"><div><h2>${route === "progress" ? "Milestones" : "What you'll need"}</h2><p>Setup requirements</p></div></div>
        <ul class="check-list">
          <li><span class="check-indicator">${icon("user")}</span><span><strong>Student profile</strong><small>Authenticated account and saved profile</small></span></li>
          <li><span class="check-indicator">${icon("brief")}</span><span><strong>Career direction</strong><small>Assessment results or a selected target role</small></span></li>
          <li><span class="check-indicator">${icon("lock")}</span><span><strong>Connected service</strong><small>Authorized API for this feature</small></span></li>
        </ul>
      </section>
    </div>
  `;
}

function careerDomainOptions(selected) {
  return careerDomains.map((domain) => `
    <option value="${escapeHTML(domain)}"${domain === selected ? " selected" : ""}>${escapeHTML(domain)}</option>
  `).join("");
}

function skillGapResultsMarkup(result) {
  const rows = result.required_skills.map((item) => `
    <tr>
      <th scope="row">${escapeHTML(item.skill)}</th>
      <td><span class="proficiency-chip proficiency-${escapeHTML(item.current_proficiency)}">${escapeHTML(item.current_proficiency.replace("_", " "))}</span></td>
      <td>${escapeHTML(item.required_proficiency)}</td>
      <td><span class="priority-chip priority-${escapeHTML(item.priority)}">${escapeHTML(item.priority)}</span></td>
      <td>${item.estimated_learning_hours}h</td>
    </tr>
  `).join("");
  const skillList = (items) => items.length
    ? `<ul class="skill-chip-list">${items.map((item) => `<li>${escapeHTML(item.skill)}</li>`).join("")}</ul>`
    : `<p class="helper-text">No skills in this group yet.</p>`;
  return `
    <section class="skill-gap-results" aria-live="polite">
      <div class="stats-grid skill-gap-stats">
        <article class="stat-card">
          <span class="stat-label">Skill match</span>
          <strong class="stat-unavailable">${result.skill_match_percentage}%</strong>
          <span class="stat-caption">Compatibility with ${escapeHTML(result.career_path)} requirements</span>
        </article>
        <article class="stat-card">
          <span class="stat-label">Skills ready</span>
          <strong class="stat-unavailable">${result.strong_skills.length}</strong>
          <span class="stat-caption">At or above required proficiency</span>
        </article>
        <article class="stat-card">
          <span class="stat-label">Estimated learning</span>
          <strong class="stat-unavailable">${result.total_estimated_learning_hours}h</strong>
          <span class="stat-caption">Guidance estimate for remaining skill gaps</span>
        </article>
      </div>
      <section class="panel">
        <div class="panel-heading"><div><h2>Recommended learning order</h2><p>Prioritized by the career skill catalogue and your current proficiency</p></div></div>
        ${result.recommended_learning_order.length
          ? `<ol class="learning-order-list">${result.recommended_learning_order.map((skill) => `<li>${escapeHTML(skill)}</li>`).join("")}</ol>`
          : `<div class="empty-state"><h3>All required skills meet the target level</h3><p>Keep practicing to maintain and deepen your strengths.</p></div>`}
      </section>
      <div class="section-grid skill-groups">
        <section class="panel"><div class="panel-heading"><div><h2>Strong skills</h2><p>At or above the required proficiency</p></div><span class="label-pill">${result.strong_skills.length}</span></div>${skillList(result.strong_skills)}</section>
        <section class="panel"><div class="panel-heading"><div><h2>Missing skills</h2><p>Not yet listed in your current skills</p></div><span class="label-pill">${result.missing_skills.length}</span></div>${skillList(result.missing_skills)}</section>
        <section class="panel"><div class="panel-heading"><div><h2>Beginner</h2><p>Skills currently at beginner level</p></div></div>${skillList(result.beginner_skills)}</section>
        <section class="panel"><div class="panel-heading"><div><h2>Intermediate</h2><p>Skills currently at intermediate level</p></div></div>${skillList(result.intermediate_skills)}</section>
        <section class="panel"><div class="panel-heading"><div><h2>Advanced</h2><p>Skills currently at advanced level</p></div></div>${skillList(result.advanced_skills)}</section>
      </div>
      ${result.unmatched_skills.length ? `<p class="helper-text">Not in this career's core catalogue: ${result.unmatched_skills.map(escapeHTML).join(", ")}</p>` : ""}
      <section class="panel skill-table-panel">
        <div class="panel-heading"><div><h2>Required skill comparison</h2><p>Learning hours are estimates, not guarantees</p></div></div>
        <div class="table-scroll"><table><thead><tr><th scope="col">SKILL</th><th scope="col">CURRENT</th><th scope="col">TARGET</th><th scope="col">PRIORITY</th><th scope="col">TIME</th></tr></thead><tbody>${rows}</tbody></table></div>
      </section>
      <button type="button" class="button button-primary" data-route="roadmap">Build a roadmap from these gaps ${icon("arrow")}</button>
    </section>
  `;
}

function skillGapScreen() {
  const result = state.skillGapResult;
  return `
    ${pageHeader("skills", `<button type="button" class="button button-secondary" data-route="roadmap">${icon("route")} Build a roadmap</button>`)}
    <section class="panel form-panel skill-gap-form-panel">
      <div class="panel-heading"><div><h2>Compare your skills with a career path</h2><p>Enter one current skill per line with its proficiency.</p></div><span class="feature-index">01</span></div>
      <form class="feature-form" data-skill-gap-form>
        <label for="skill-gap-career">Career path</label>
        <select id="skill-gap-career" name="career_domain" required>${careerDomainOptions(state.skillGapCareer)}</select>
        <label for="skill-gap-current">Your current skills <span class="field-hint">Optional</span></label>
        <textarea id="skill-gap-current" name="current_skills" rows="6" maxlength="6000" placeholder="Python: intermediate&#10;Git: beginner&#10;SQL: advanced" aria-describedby="skill-gap-help">${escapeHTML(state.currentSkillsText)}</textarea>
        <small id="skill-gap-help" class="helper-text">Use “Skill name: beginner”, “intermediate”, or “advanced”. Your entries are sent securely to the API for this analysis.</small>
        <button class="button button-primary" type="submit"${state.skillGapLoading ? " disabled" : ""}>${state.skillGapLoading ? "Analyzing…" : "Analyze skill gaps"} ${icon("arrow")}</button>
        <p class="form-feedback${state.skillGapError ? " feedback-error" : ""}" role="${state.skillGapError ? "alert" : "status"}" data-skill-gap-feedback>${escapeHTML(state.skillGapError || "")}</p>
      </form>
    </section>
    ${result ? skillGapResultsMarkup(result) : `
      <section class="panel skill-gap-intro">
        <div class="panel-heading"><div><h2>What this analysis compares</h2><p>Results are computed from the server-side career catalogue.</p></div></div>
        <div class="skill-intro-grid">
          <div><strong>Proficiency</strong><span>Beginner, intermediate, or advanced current level against a required target.</span></div>
          <div><strong>Priority</strong><span>Core career skills are ordered into high, medium, and low priority.</span></div>
          <div><strong>Learning time</strong><span>Estimated hours scale with proficiency gaps and are guidance only.</span></div>
        </div>
      </section>
    `}
  `;
}

function safeResourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function inlineRecommendedCoursesMarkup(courses, returnRoute = "roadmap", completedCourseIds = []) {
  if (!Array.isArray(courses) || !courses.length) return "";
  return `
    <div class="topic-course-links">
      <span class="field-hint">RECOMMENDED COURSES</span>
      <div class="topic-course-grid">
        ${courses.map((course) => {
          const isCompleted = completedCourseIds.includes(course.course_id);
          return `
            <button type="button" class="topic-course-card${isCompleted ? " is-completed" : ""}" data-action="open-course-detail" data-course-id="${escapeHTML(course.course_id)}" data-return-route="${escapeHTML(returnRoute)}">
              <span class="topic-course-meta">${escapeHTML(course.provider)} · ${course.is_free ? "Free" : "Paid"} · ${escapeHTML(course.format || "course")}</span>
              <strong>${escapeHTML(course.title)}</strong>
              <span class="topic-course-cta">${isCompleted ? "Completed ✓" : "View course details"} ${icon("arrow")}</span>
            </button>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function resourceListMarkup(resources, completedIds = [], readOnly = false) {
  if (!resources.length) {
    return `<p class="helper-text">No verified resources are available for this section yet.</p>`;
  }
  return `
    <ul class="roadmap-resource-list">
      ${resources.map((resource) => {
        const href = safeResourceUrl(resource.url);
        const completed = completedIds.includes(resource.resource_id);
        return `
          <li>
            <span class="resource-type-label">${escapeHTML((resource.resource_type || "resource").replace("_", " "))}</span>
            <span class="roadmap-resource-copy"><strong>${escapeHTML(resource.title)}</strong><small>${escapeHTML(resource.provider || "Verified resource")}</small></span>
            ${resource.course_id ? `<button type="button" class="button button-quiet button-small" data-action="open-course-detail" data-course-id="${escapeHTML(resource.course_id)}" data-return-route="roadmap">Details</button>` : ""}
            ${href ? `<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">Open external</a>` : `<span class="helper-text">Link unavailable</span>`}
            ${resource.resource_type === "certification" ? progressToggle("certification", resource, "Track certification", completed, readOnly) : ""}
          </li>
        `;
      }).join("")}
    </ul>
  `;
}

function progressToggle(itemType, item, label, completed, readOnly) {
  const itemId = item.id || item.topic_id || item.resource_id;
  const isUpdating = state.roadmapUpdatingItem === itemId;
  const disabled = readOnly || Boolean(state.roadmapUpdatingItem);
  return `
    <button type="button" class="progress-toggle${completed ? " is-complete" : ""}" data-action="toggle-roadmap-item" data-item-type="${escapeHTML(itemType)}" data-item-id="${escapeHTML(itemId)}" data-completed="${completed}" aria-pressed="${completed}"${disabled ? " disabled" : ""}>
      <span class="progress-toggle-mark" aria-hidden="true">${completed ? "✓" : ""}</span>
      <span>${isUpdating ? "Saving…" : completed ? "Completed" : label}</span>
    </button>
  `;
}

function roadmapStagesMarkup(stages, readOnly, completedCourseIds = []) {
  if (!Array.isArray(stages) || !stages.length) return "";
  return `
    <section class="panel roadmap-stages-panel">
      <div class="panel-heading">
        <div>
          <h2>Learning stages &amp; topic courses</h2>
          <p>Work through each stage, complete exercises, and open matching verified courses for every topic</p>
        </div>
      </div>
      <div class="roadmap-stage-list">
        ${stages.map((stage, idx) => `
          <details class="roadmap-stage-card"${idx === 0 ? " open" : ""}>
            <summary>
              <span class="roadmap-week-number">STAGE ${idx + 1}</span>
              <strong>${escapeHTML(stage.title)}</strong>
              <span class="helper-text">${(stage.topics || []).filter((t) => t.completed).length}/${(stage.topics || []).length} topics</span>
            </summary>
            <div class="roadmap-stage-body">
              ${stage.description ? `<p class="helper-text">${escapeHTML(stage.description)}</p>` : ""}
              ${(stage.topics || []).map((topic) => `
                <article class="roadmap-topic-card">
                  <div class="roadmap-topic-header">
                    <div>
                      <h4>${escapeHTML(topic.title)}</h4>
                      ${(topic.subtopics || []).length ? `<div class="tag-row">${topic.subtopics.map((sub) => `<span class="meta-tag">${escapeHTML(sub)}</span>`).join("")}</div>` : ""}
                    </div>
                    ${progressToggle("topic", topic, "Mark topic complete", Boolean(topic.completed), readOnly)}
                  </div>
                  ${(topic.exercises || []).length ? `
                    <div class="roadmap-topic-detail">
                      <strong>Practical exercises</strong>
                      <ul>${topic.exercises.map((ex) => `<li>${escapeHTML(ex)}</li>`).join("")}</ul>
                    </div>
                  ` : ""}
                  ${topic.assignment ? `<p class="roadmap-topic-assignment"><strong>Assignment:</strong> ${escapeHTML(topic.assignment)}</p>` : ""}
                  ${inlineRecommendedCoursesMarkup(topic.recommended_courses || [], "roadmap", completedCourseIds)}
                </article>
              `).join("")}
            </div>
          </details>
        `).join("")}
      </div>
    </section>
  `;
}

function roadmapWeekMarkup(week, readOnly, completedCourseIds = []) {
  const tasks = (week.daily_tasks || []).map((task) => `
    <div class="roadmap-task-row">
      <div><span class="roadmap-day-label">Day ${task.day_in_week}</span><strong>${escapeHTML(task.title)}</strong><p>${escapeHTML(task.description)}</p><small>${task.estimated_minutes} min</small></div>
      ${progressToggle("task", task, "Mark complete", task.completed, readOnly)}
    </div>
  `).join("");
  return `
    <details class="roadmap-week">
      <summary><span class="roadmap-week-number">WEEK ${week.week_number}</span><strong>${escapeHTML(week.weekly_goal)}</strong><span class="roadmap-week-chevron" aria-hidden="true">⌄</span></summary>
      <div class="roadmap-week-content">
        <div class="roadmap-topic-list"><strong>Learning topics</strong><div>${(week.learning_topics || []).map((topic) => `<span>${escapeHTML(topic)}</span>`).join("")}</div></div>
        <div class="roadmap-topic-list"><strong>Technologies</strong><div>${(week.technologies || []).map((technology) => `<span>${escapeHTML(technology)}</span>`).join("")}</div></div>
        <section class="roadmap-subsection"><h4>Daily tasks</h4>${tasks}</section>
        ${week.practical_assignment ? `<section class="roadmap-subsection"><div class="roadmap-track-row"><div><h4>Practical assignment</h4><strong>${escapeHTML(week.practical_assignment.title)}</strong><p>${escapeHTML(week.practical_assignment.instructions)}</p><small>Deliverable: ${escapeHTML(week.practical_assignment.deliverable)}</small></div>${progressToggle("assignment", week.practical_assignment, "Mark assignment complete", week.practical_assignment.completed, readOnly)}</div></section>` : ""}
        <div class="roadmap-check-grid">
          ${week.milestone ? `<section class="roadmap-mini-card"><h4>Milestone</h4><strong>${escapeHTML(week.milestone.title)}</strong><p>${escapeHTML(week.milestone.evidence)}</p>${progressToggle("milestone", week.milestone, "Mark milestone complete", week.milestone.completed, readOnly)}</section>` : ""}
          ${week.assessment ? `<section class="roadmap-mini-card"><h4>Assessment</h4><strong>${escapeHTML(week.assessment.title)}</strong><p>${escapeHTML(week.assessment.instructions)}</p><ul>${(week.assessment.success_criteria || []).map((criterion) => `<li>${escapeHTML(criterion)}</li>`).join("")}</ul>${progressToggle("assessment", week.assessment, "Mark assessment complete", week.assessment.completed, readOnly)}</section>` : ""}
        </div>
        ${(week.recommended_courses || []).length
          ? inlineRecommendedCoursesMarkup(week.recommended_courses, "roadmap", completedCourseIds)
          : `<section class="roadmap-subsection"><h4>Verified learning resources</h4>${resourceListMarkup(week.learning_resources || [], [], readOnly)}</section>`}
      </div>
    </details>
  `;
}

function roadmapDetailsMarkup(roadmap) {
  if (!roadmap) {
    return `<div class="empty-state"><span class="empty-icon">${icon("route")}</span><h3>No roadmap selected</h3><p>Start one of the 16 curated learning paths, generate a personalized roadmap, or select one from your saved history.</p><div class="inline-actions"><button type="button" class="button button-primary button-small" data-action="switch-roadmap-tab" data-tab="explore">Explore 16 paths</button><button type="button" class="button button-secondary button-small" data-action="switch-roadmap-tab" data-tab="ai-generator">AI roadmap generator</button></div></div>`;
  }
  const readOnly = roadmap.status === "superseded" || roadmap.status === "archived";
  const completedCertifications = roadmap.progress?.completed_certification_ids || [];
  const completedCourseIds = roadmap.progress?.completed_course_ids || [];
  const sourceLabel = roadmap.generation_source === "gemini"
    ? `Gemini AI (${roadmap.generation_model || "gemini"})`
    : roadmap.generation_source === "predefined"
      ? "Curated CareerGo Path"
      : "Deterministic Structured Planner";
  const projectMarkup = (roadmap.projects || []).map((project) => `
    <article class="roadmap-project-card">
      <div><span class="roadmap-day-label">WEEKS ${project.week_start}–${project.week_end}</span><h3>${escapeHTML(project.title)}</h3><p>${escapeHTML(project.description)}</p><small>Skills: ${(project.skills_practiced || []).map(escapeHTML).join(", ")}</small></div>
      ${progressToggle("project", project, "Mark project complete", project.completed, readOnly)}
    </article>
  `).join("");
  const gap = roadmap.skill_gap_analysis;
  return `
    <section class="panel roadmap-summary-panel">
      <div class="roadmap-summary-top">
        <div>
          <span class="page-eyebrow">${escapeHTML(roadmap.duration_label)} · ${escapeHTML(roadmap.status)} · ${escapeHTML(sourceLabel)}</span>
          <h2>${escapeHTML(roadmap.career_path)}</h2>
          <p>${escapeHTML(roadmap.overview)}</p>
        </div>
        <strong class="roadmap-progress-percent">${roadmap.progress?.percentage ?? 0}%</strong>
      </div>
      ${roadmap.generation_notice ? `<div class="service-notice" role="status"><div><strong>Deterministic fallback notice</strong><p>${escapeHTML(roadmap.generation_notice)}</p></div></div>` : ""}
      <div class="roadmap-progress-track" role="progressbar" aria-label="Roadmap progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${roadmap.progress?.percentage ?? 0}"><span style="width:${roadmap.progress?.percentage ?? 0}%"></span></div>
      <div class="roadmap-meta-footer">
        <p class="helper-text">${roadmap.progress?.completed_items ?? 0} of ${roadmap.progress?.total_items ?? 0} learning activities complete · ${roadmap.weekly_study_hours} study hours/week${roadmap.difficulty ? ` · ${escapeHTML(roadmap.difficulty)}` : ""}</p>
        <div class="inline-actions">
          ${roadmap.status === "archived"
            ? `<button type="button" class="button button-secondary button-small" data-action="reactivate-roadmap" data-roadmap-id="${escapeHTML(roadmap.roadmap_id)}">Restore active</button>`
            : roadmap.status !== "superseded"
              ? `<button type="button" class="button button-quiet button-small" data-action="archive-roadmap" data-roadmap-id="${escapeHTML(roadmap.roadmap_id)}">Archive</button>`
              : ""}
          <button type="button" class="button button-quiet button-small button-danger-text" data-action="confirm-delete-roadmap" data-roadmap-id="${escapeHTML(roadmap.roadmap_id)}">Delete</button>
        </div>
      </div>
      ${(roadmap.prerequisites || []).length ? `<p class="helper-text"><strong>Prerequisites:</strong> ${roadmap.prerequisites.map(escapeHTML).join(" · ")}</p>` : ""}
      ${gap ? `
        <div class="roadmap-gap-box">
          <strong>Skill gap analysis</strong>
          <p>${escapeHTML(gap.summary || "")}</p>
          <div class="career-result-columns">
            <div><small class="field-hint">CURRENT STRENGTHS</small><p>${escapeHTML((gap.current_strengths || []).join(", ") || "Starting from fundamentals")}</p></div>
            <div><small class="field-hint">PRIORITY GAPS</small><p>${escapeHTML((gap.priority_gaps || []).join(", ") || "All core skills covered")}</p></div>
          </div>
        </div>
      ` : ""}
      ${readOnly ? `<p class="helper-text">This roadmap is ${escapeHTML(roadmap.status)}. Restore it to active to update progress.</p>` : `
        <details class="roadmap-regenerate">
          <summary>Regenerate based on my progress</summary>
          <form class="feature-form" data-roadmap-regenerate-form data-roadmap-id="${escapeHTML(roadmap.roadmap_id)}">
            <label for="roadmap-focus-notes">What should the next version focus on? <span class="field-hint">Optional</span></label>
            <textarea id="roadmap-focus-notes" name="focus_notes" rows="3" maxlength="1000" placeholder="Add updated goals or areas you want to emphasize…">${escapeHTML(state.roadmapFocusNotes)}</textarea>
            <small class="helper-text">Completed tasks, projects, and milestones are preserved in your history.</small>
            <button type="submit" class="button button-secondary"${state.roadmapRegenerating ? " disabled" : ""}>${state.roadmapRegenerating ? "Regenerating…" : "Create revised roadmap"}</button>
            <p class="form-feedback" role="status" data-regenerate-feedback></p>
          </form>
        </details>
      `}
    </section>
    ${roadmapStagesMarkup(roadmap.stages || [], readOnly, completedCourseIds)}
    <section class="panel roadmap-projects-panel"><div class="panel-heading"><div><h2>Practical projects</h2><p>Build and document real portfolio work</p></div></div><div class="roadmap-project-grid">${projectMarkup}</div></section>
    ${(roadmap.recommended_courses || []).length ? `<section class="panel"><div class="panel-heading"><div><h2>Recommended courses for this path</h2><p>Verified tutorials, structured courses, and official docs</p></div><button type="button" class="button button-quiet button-small" data-route="courses">All courses</button></div>${inlineRecommendedCoursesMarkup(roadmap.recommended_courses, "roadmap", completedCourseIds)}</section>` : ""}
    ${(roadmap.certifications || []).length ? `<section class="panel roadmap-certifications"><div class="panel-heading"><div><h2>Verified certifications</h2><p>Only curated resources are shown here</p></div></div>${resourceListMarkup(roadmap.certifications, completedCertifications, readOnly)}</section>` : ""}
    <section class="roadmap-weeks-section">
      <div class="panel-heading"><div><h2>Weekly roadmap</h2><p>${(roadmap.weekly_plans || []).length} weekly goals · ${roadmap.duration_days} days</p></div></div>
      ${(roadmap.weekly_plans || []).map((week) => roadmapWeekMarkup(week, readOnly, completedCourseIds)).join("")}
    </section>
  `;
}

function roadmapHistoryMarkup() {
  if (state.roadmapsLoading) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading your saved roadmaps…</span></div>`;
  }
  if (state.roadmapsError) {
    return `<div class="empty-state"><h3>Roadmaps could not be loaded</h3><p>${escapeHTML(state.roadmapsError)}</p><button class="button button-secondary" type="button" data-action="retry-roadmaps">Try again</button></div>`;
  }
  const filter = state.roadmapStatusFilter || "all";
  const visible = filter === "all"
    ? state.roadmaps
    : state.roadmaps.filter((rm) => rm.status === filter);
  const filterControls = `
    <div class="filter-pills">
      ${[["all", "All"], ["active", "Active"], ["completed", "Completed"], ["archived", "Archived"]].map(([val, label]) => `
        <button type="button" class="filter-pill${filter === val ? " is-active" : ""}" data-action="filter-roadmap-status" data-status="${val}">${label}</button>
      `).join("")}
    </div>
  `;
  if (!visible.length) {
    return `${filterControls}<div class="empty-state"><span class="empty-icon">${icon("route")}</span><h3>No ${filter === "all" ? "saved" : escapeHTML(filter)} roadmaps</h3><p>Start a curated path or create an AI-personalized roadmap.</p></div>`;
  }
  return `
    ${filterControls}
    <div class="roadmap-history-list">
      ${visible.map((roadmap) => `
        <button type="button" class="roadmap-history-item${state.selectedRoadmapId === roadmap.roadmap_id ? " is-selected" : ""}" data-action="select-roadmap" data-roadmap-id="${escapeHTML(roadmap.roadmap_id)}">
          <span class="roadmap-history-icon">${icon("route")}</span>
          <span class="roadmap-history-copy"><strong>${escapeHTML(roadmap.career_path)}</strong><small>${escapeHTML(roadmap.duration_label)} · ${roadmap.progress?.percentage ?? 0}% complete</small></span>
          <span class="status-chip">${escapeHTML(roadmap.status)}</span>
        </button>
      `).join("")}
    </div>
  `;
}

function roadmapCatalogPreviewMarkup(pathDef) {
  if (!pathDef) return "";
  const isStarting = state.roadmapStartingPathId === pathDef.path_id;
  return `
    <section class="panel catalog-preview-panel">
      <div class="panel-heading">
        <div>
          <span class="page-eyebrow">${escapeHTML(pathDef.category)} · ${escapeHTML(pathDef.difficulty)} · ${escapeHTML(pathDef.estimated_duration)}</span>
          <h2>${escapeHTML(pathDef.title)}</h2>
          <p>${escapeHTML(pathDef.overview)}</p>
        </div>
        <div class="inline-actions">
          <button type="button" class="button button-primary" data-action="start-catalog-roadmap" data-path-id="${escapeHTML(pathDef.path_id)}"${isStarting ? " disabled" : ""}>${isStarting ? "Starting…" : "Start this roadmap"} ${icon("arrow")}</button>
          <button type="button" class="button button-quiet button-small" data-action="close-catalog-preview">Close</button>
        </div>
      </div>
      <div class="catalog-preview-meta">
        <div><strong>Prerequisites</strong><p>${(pathDef.prerequisites || []).map(escapeHTML).join(" · ")}</p></div>
        <div><strong>Technologies</strong><div class="tag-row">${(pathDef.technologies || []).map((t) => `<span class="meta-tag">${escapeHTML(t)}</span>`).join("")}</div></div>
      </div>
      <div class="roadmap-stage-list">
        ${(pathDef.stages || []).map((stage, idx) => `
          <details class="roadmap-stage-card"${idx === 0 ? " open" : ""}>
            <summary><span class="roadmap-week-number">STAGE ${idx + 1}</span><strong>${escapeHTML(stage.title)}</strong><span class="helper-text">${(stage.topics || []).length} topics</span></summary>
            <div class="roadmap-stage-body">
              <p class="helper-text">${escapeHTML(stage.description)}</p>
              ${(stage.topics || []).map((topic) => `
                <article class="roadmap-topic-card">
                  <h4>${escapeHTML(topic.title)}</h4>
                  <div class="tag-row">${(topic.subtopics || []).map((sub) => `<span class="meta-tag">${escapeHTML(sub)}</span>`).join("")}</div>
                  ${(topic.exercises || []).length ? `<div class="roadmap-topic-detail"><strong>Practical exercises</strong><ul>${topic.exercises.map((ex) => `<li>${escapeHTML(ex)}</li>`).join("")}</ul></div>` : ""}
                  <p class="roadmap-topic-assignment"><strong>Assignment:</strong> ${escapeHTML(topic.assignment)}</p>
                  ${inlineRecommendedCoursesMarkup(topic.recommended_courses || [], "roadmap")}
                </article>
              `).join("")}
            </div>
          </details>
        `).join("")}
      </div>
      <div class="career-result-columns catalog-bottom-grid">
        <div>
          <h3>Projects</h3>
          <ul class="career-result-list">${(pathDef.projects || []).map((p) => `<li><strong>${escapeHTML(p.title)}</strong> — ${escapeHTML(p.description)}</li>`).join("")}</ul>
        </div>
        <div>
          <h3>Milestones</h3>
          <ul class="career-result-list">${(pathDef.milestones || []).map((m) => `<li><strong>${escapeHTML(m.title)}</strong> — ${escapeHTML(m.evidence)}</li>`).join("")}</ul>
        </div>
      </div>
    </section>
  `;
}

function roadmapExploreMarkup() {
  if (state.roadmapCatalogLoading && !state.roadmapCatalog.length) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading curated learning roadmaps…</span></div>`;
  }
  if (state.roadmapCatalogError) {
    return `<div class="empty-state"><h3>Could not load learning paths</h3><p>${escapeHTML(state.roadmapCatalogError)}</p><button type="button" class="button button-secondary" data-action="retry-roadmap-catalog">Try again</button></div>`;
  }
  const f = state.roadmapCatalogFilters;
  const meta = state.roadmapCatalogMeta;
  const filtered = state.roadmapCatalog.filter((item) => {
    if (f.q) {
      const q = f.q.toLowerCase();
      const hay = [item.title, item.category, item.overview, ...(item.technologies || []), ...(item.core_skills || [])].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.category !== "all" && item.category !== f.category) return false;
    if (f.difficulty !== "all" && item.difficulty !== f.difficulty) return false;
    if (f.technology !== "all" && !(item.technologies || []).includes(f.technology)) return false;
    return true;
  });
  const previewPath = state.previewCatalogPathId
    ? state.roadmapCatalog.find((p) => p.path_id === state.previewCatalogPathId)
    : null;

  return `
    ${previewPath ? roadmapCatalogPreviewMarkup(previewPath) : ""}
    <section class="panel filter-panel">
      <div class="catalog-filter-bar">
        <label class="search-control">${icon("search")}<input type="search" id="roadmap-catalog-search" value="${escapeHTML(f.q)}" placeholder="Search 16 career paths, skills, or tools…"></label>
        <select id="roadmap-catalog-category" aria-label="Filter by category">
          <option value="all">All categories</option>
          ${(meta.categories || []).map((cat) => `<option value="${escapeHTML(cat)}"${f.category === cat ? " selected" : ""}>${escapeHTML(cat)}</option>`).join("")}
        </select>
        <select id="roadmap-catalog-difficulty" aria-label="Filter by difficulty">
          <option value="all">All difficulties</option>
          ${(meta.difficulties || []).map((diff) => `<option value="${escapeHTML(diff)}"${f.difficulty === diff ? " selected" : ""}>${escapeHTML(diff)}</option>`).join("")}
        </select>
        <select id="roadmap-catalog-technology" aria-label="Filter by technology">
          <option value="all">All technologies</option>
          ${(meta.technologies || []).map((tech) => `<option value="${escapeHTML(tech)}"${f.technology === tech ? " selected" : ""}>${escapeHTML(tech)}</option>`).join("")}
        </select>
        ${(f.q || f.category !== "all" || f.difficulty !== "all" || f.technology !== "all")
          ? `<button type="button" class="button button-quiet button-small" data-action="reset-roadmap-filters">Reset</button>`
          : ""}
      </div>
      <p class="helper-text">Showing ${filtered.length} of ${state.roadmapCatalog.length} curated learning roadmaps.</p>
    </section>
    ${filtered.length ? `
      <div class="catalog-card-grid">
        ${filtered.map((pathItem) => {
          const isStarting = state.roadmapStartingPathId === pathItem.path_id;
          const topicCount = (pathItem.stages || []).reduce((sum, s) => sum + (s.topics || []).length, 0);
          return `
            <article class="panel catalog-card">
              <div class="catalog-card-top">
                <span class="meta-tag meta-tag-accent">${escapeHTML(pathItem.category)}</span>
                <span class="status-chip">${escapeHTML(pathItem.difficulty)}</span>
              </div>
              <h3>${escapeHTML(pathItem.title)}</h3>
              <p class="catalog-card-overview">${escapeHTML(pathItem.overview)}</p>
              <div class="tag-row">${(pathItem.technologies || []).slice(0, 5).map((tech) => `<span class="meta-tag">${escapeHTML(tech)}</span>`).join("")}</div>
              <small class="helper-text">${escapeHTML(pathItem.estimated_duration)} · ${(pathItem.stages || []).length} stages · ${topicCount} topics · ${(pathItem.recommended_courses || []).length} courses</small>
              <div class="catalog-card-actions">
                <button type="button" class="button button-secondary button-small" data-action="preview-catalog-path" data-path-id="${escapeHTML(pathItem.path_id)}">Inspect path</button>
                <button type="button" class="button button-primary button-small" data-action="start-catalog-roadmap" data-path-id="${escapeHTML(pathItem.path_id)}"${isStarting ? " disabled" : ""}>${isStarting ? "Starting…" : "Start roadmap"}</button>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    ` : `<div class="empty-state"><h3>No roadmaps match your filters</h3><p>Try clearing one or more filters to browse all 16 paths.</p><button type="button" class="button button-secondary" data-action="reset-roadmap-filters">Clear filters</button></div>`}
  `;
}

function roadmapScreen() {
  const selectedRoadmap = state.roadmaps.find(
    (roadmap) => roadmap.roadmap_id === state.selectedRoadmapId
  );
  const customDuration = state.roadmapDuration === "custom";
  const tab = state.roadmapTab || "explore";
  const profile = state.profile || {};
  const defaultEdu = state.roadmapEducation || (profile.degree ? `${profile.degree} in ${profile.department || ""}`.trim() : "");
  const defaultInterests = state.roadmapInterests || profile.interests || "";
  const pathOptions = state.roadmapCatalog.length
    ? state.roadmapCatalog.map((p) => `<option value="${escapeHTML(p.title)}"${state.roadmapTargetJob === p.title ? " selected" : ""}>${escapeHTML(p.title)}</option>`).join("")
    : careerDomainOptions(state.roadmapCareer);

  return `
    ${pageHeader("roadmap", `<div class="inline-actions"><button type="button" class="button button-secondary button-small" data-route="courses">${icon("book")} Courses</button><button type="button" class="button button-secondary button-small" data-route="skills">${icon("chart")} Skill gaps</button></div>`)}
    <div class="module-tabs" role="tablist" aria-label="Roadmap views">
      <button type="button" role="tab" aria-selected="${tab === "explore"}" class="module-tab${tab === "explore" ? " is-active" : ""}" data-action="switch-roadmap-tab" data-tab="explore">Explore 16 paths (${state.roadmapCatalog.length || 16})</button>
      <button type="button" role="tab" aria-selected="${tab === "ai-generator"}" class="module-tab${tab === "ai-generator" ? " is-active" : ""}" data-action="switch-roadmap-tab" data-tab="ai-generator">AI roadmap generator</button>
      <button type="button" role="tab" aria-selected="${tab === "my-roadmaps"}" class="module-tab${tab === "my-roadmaps" ? " is-active" : ""}" data-action="switch-roadmap-tab" data-tab="my-roadmaps">My saved roadmaps (${state.roadmaps.length})</button>
    </div>

    ${tab === "explore" ? roadmapExploreMarkup() : ""}

    ${tab === "ai-generator" ? `
      <section class="panel roadmap-form-panel">
        <div class="panel-heading"><div><h2>Generate a personalized AI roadmap</h2><p>Powered by Gemini when configured, with verified course recommendations and transparent deterministic fallback if AI is offline.</p></div><span class="feature-index">AI</span></div>
        <form class="feature-form" data-roadmap-form>
          <div class="form-grid">
            <div><label for="roadmap-target-job">Target role / path</label><select id="roadmap-target-job" name="target_job" required>${pathOptions}</select></div>
            <div><label for="roadmap-career">Career domain</label><select id="roadmap-career" name="career_domain" required>${careerDomainOptions(state.roadmapCareer)}</select></div>
            <div><label for="roadmap-duration">Plan duration</label><select id="roadmap-duration" name="duration" required>${roadmapDurations.map(([value, label]) => `<option value="${value}"${state.roadmapDuration === value ? " selected" : ""}>${label}</option>`).join("")}</select></div>
            <div id="custom-duration-field"${customDuration ? "" : " hidden"}><label for="roadmap-custom-days">Custom duration in days</label><input id="roadmap-custom-days" name="custom_duration_days" type="number" min="7" max="365" value="${state.customDurationDays}"${customDuration ? " required" : ""}></div>
            <div><label for="roadmap-study-hours">Weekly learning hours</label><input id="roadmap-study-hours" name="study_hours_per_week" type="number" min="2" max="40" value="${state.weeklyStudyHours}" required></div>
            <div><label for="roadmap-education">Education <span class="field-hint">Optional</span></label><input id="roadmap-education" name="education" maxlength="200" value="${escapeHTML(defaultEdu)}" placeholder="e.g. B.Tech Computer Science, 3rd Year"></div>
            <div><label for="roadmap-experience">Experience <span class="field-hint">Optional</span></label><input id="roadmap-experience" name="experience" maxlength="300" value="${escapeHTML(state.roadmapExperience)}" placeholder="e.g. Academic projects, 1 summer internship"></div>
            <div class="field-span"><label for="roadmap-interests">Career interests <span class="field-hint">Optional; comma separated</span></label><input id="roadmap-interests" name="career_interests" maxlength="400" value="${escapeHTML(defaultInterests)}" placeholder="e.g. Backend APIs, Cloud security, Applied AI"></div>
            <div class="field-span"><label for="roadmap-current-skills">Current technical skills &amp; proficiency</label><textarea id="roadmap-current-skills" name="current_skills" rows="4" maxlength="6000" placeholder="Python: beginner&#10;SQL: intermediate&#10;Git: beginner">${escapeHTML(state.currentSkillsText)}</textarea><small class="helper-text">Use one skill per line: Name: beginner, intermediate, or advanced.</small></div>
            <div class="field-span"><label for="roadmap-focus">Goals or schedule constraints <span class="field-hint">Optional</span></label><textarea id="roadmap-focus" name="focus_notes" rows="3" maxlength="1000" placeholder="e.g. Preparing for campus placements in 3 months, prefer hands-on projects…">${escapeHTML(state.roadmapFocusNotes)}</textarea></div>
          </div>
          <div class="form-actions"><span class="helper-text">Saved privately to your account with verified course recommendations.</span><button class="button button-primary" type="submit"${state.roadmapCreating ? " disabled" : ""}>${state.roadmapCreating ? "Generating roadmap…" : "Generate personalized roadmap"} ${icon("spark")}</button></div>
          <p class="form-feedback" role="status" data-roadmap-feedback></p>
        </form>
      </section>
    ` : ""}

    ${tab === "my-roadmaps" ? `
      <div class="roadmap-workspace">
        <aside class="panel roadmap-history-panel"><div class="panel-heading"><div><h2>Saved roadmaps</h2><p>Your active, completed, and archived plans</p></div></div>${roadmapHistoryMarkup()}</aside>
        <div class="roadmap-detail-column">${roadmapDetailsMarkup(selectedRoadmap)}</div>
      </div>
    ` : ""}
  `;
}

function courseDetailPanelMarkup(course) {
  if (state.selectedCourseLoading) {
    return `<section class="panel course-detail-panel"><div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading course details…</span></div></section>`;
  }
  if (!course) return "";
  const userState = course.user_state || {};
  const href = safeResourceUrl(course.url);
  const busy = state.courseActionBusyId === course.course_id;
  return `
    <section class="panel course-detail-panel">
      <div class="course-detail-header">
        <div>
          <div class="tag-row">
            <span class="meta-tag meta-tag-accent">${escapeHTML(course.category)}</span>
            <span class="meta-tag">${course.is_free ? "Free" : "Paid"}</span>
            <span class="meta-tag">${escapeHTML(course.difficulty)}</span>
            <span class="meta-tag">${escapeHTML(course.format || "course")}</span>
          </div>
          <h2>${escapeHTML(course.title)}</h2>
          <p class="helper-text">Provider: <strong>${escapeHTML(course.provider)}</strong> · Duration: <strong>${escapeHTML(course.duration)}</strong></p>
        </div>
        <div class="inline-actions">
          ${state.courseReturnRoute === "roadmap"
            ? `<button type="button" class="button button-secondary button-small" data-action="back-to-roadmap-from-course">← Back to roadmap</button>`
            : state.courseReturnRoute === "dashboard"
              ? `<button type="button" class="button button-secondary button-small" data-route="dashboard">← Back to dashboard</button>`
              : ""}
          <button type="button" class="button button-quiet button-small" data-action="close-course-detail">Close</button>
        </div>
      </div>
      <p class="course-detail-desc">${escapeHTML(course.description)}</p>
      <div class="course-detail-actions">
        <button type="button" class="button ${userState.saved ? "button-secondary" : "button-quiet"}" data-action="toggle-save-course" data-course-id="${escapeHTML(course.course_id)}" data-saved="${Boolean(userState.saved)}"${busy ? " disabled" : ""}>${userState.saved ? "Saved ✓" : "Save course"}</button>
        <button type="button" class="button ${userState.status === "in_progress" ? "button-primary" : "button-secondary"}" data-action="set-course-progress" data-course-id="${escapeHTML(course.course_id)}" data-status="in_progress"${busy ? " disabled" : ""}>${userState.status === "in_progress" ? "In progress ✓" : "Start learning"}</button>
        <button type="button" class="button ${userState.status === "completed" ? "button-primary" : "button-secondary"}" data-action="set-course-progress" data-course-id="${escapeHTML(course.course_id)}" data-status="completed"${busy ? " disabled" : ""}>${userState.status === "completed" ? "Completed ✓" : "Mark completed"}</button>
        ${href ? `<a class="button button-primary" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">Open on ${escapeHTML(course.provider)} ${icon("arrow")}</a>` : ""}
      </div>
      <div class="career-result-columns course-detail-meta">
        <div>
          <strong>Skills covered</strong>
          <div class="tag-row">${(course.skills_covered || []).map((skill) => `<span class="meta-tag">${escapeHTML(skill)}</span>`).join("")}</div>
        </div>
        <div>
          <strong>Prerequisites</strong>
          <ul class="career-result-list">${(course.prerequisites || []).map((pre) => `<li>${escapeHTML(pre)}</li>`).join("")}</ul>
        </div>
      </div>
      ${(course.related_roadmaps || []).length ? `
        <div class="course-related-roadmaps">
          <strong>Connected learning roadmaps</strong>
          <div class="course-related-grid">
            ${course.related_roadmaps.map((rm) => `
              <button type="button" class="topic-course-card" data-action="open-roadmap-path-from-course" data-path-id="${escapeHTML(rm.path_id)}">
                <span class="topic-course-meta">${escapeHTML(rm.category)} · ${escapeHTML(rm.difficulty)}</span>
                <strong>${escapeHTML(rm.title)}</strong>
                <span class="topic-course-cta">Inspect roadmap ${icon("arrow")}</span>
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}
    </section>
  `;
}

function coursesScreen() {
  const f = state.coursesFilters;
  const meta = state.coursesMeta;
  const filtered = state.courses.filter((course) => {
    if (f.state === "saved" && !course.user_state?.saved) return false;
    if (f.state === "in_progress" && course.user_state?.status !== "in_progress") return false;
    if (f.state === "completed" && course.user_state?.status !== "completed") return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      const hay = [course.title, course.provider, course.description, course.category, ...(course.skills_covered || [])].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.category !== "all" && course.category !== f.category) return false;
    if (f.difficulty !== "all" && course.difficulty !== f.difficulty) return false;
    if (f.pricing === "free" && !course.is_free) return false;
    if (f.pricing === "paid" && course.is_free) return false;
    if (f.provider !== "all" && course.provider !== f.provider) return false;
    return true;
  });

  const savedCount = state.courses.filter((c) => c.user_state?.saved).length;
  const inProgressCount = state.courses.filter((c) => c.user_state?.status === "in_progress").length;
  const completedCount = state.courses.filter((c) => c.user_state?.status === "completed").length;

  return `
    ${pageHeader("courses", `<button type="button" class="button button-secondary button-small" data-route="roadmap">${icon("route")} Open roadmaps</button>`)}

    ${courseDetailPanelMarkup(state.selectedCourseDetail)}

    <div class="module-tabs" role="tablist" aria-label="Course state filter">
      <button type="button" class="module-tab${f.state === "all" ? " is-active" : ""}" data-action="filter-courses-state" data-state="all">All courses (${state.courses.length})</button>
      <button type="button" class="module-tab${f.state === "saved" ? " is-active" : ""}" data-action="filter-courses-state" data-state="saved">Saved (${savedCount})</button>
      <button type="button" class="module-tab${f.state === "in_progress" ? " is-active" : ""}" data-action="filter-courses-state" data-state="in_progress">In progress (${inProgressCount})</button>
      <button type="button" class="module-tab${f.state === "completed" ? " is-active" : ""}" data-action="filter-courses-state" data-state="completed">Completed (${completedCount})</button>
    </div>

    <section class="panel filter-panel">
      <div class="catalog-filter-bar courses-filter-bar">
        <label class="search-control">${icon("search")}<input type="search" id="courses-search-input" value="${escapeHTML(f.q)}" placeholder="Search verified courses, skills, or providers…"></label>
        <select id="courses-category-filter" aria-label="Filter by category">
          <option value="all">All 11 categories</option>
          ${(meta.categories || []).map((cat) => `<option value="${escapeHTML(cat)}"${f.category === cat ? " selected" : ""}>${escapeHTML(cat)}</option>`).join("")}
        </select>
        <select id="courses-difficulty-filter" aria-label="Filter by difficulty">
          <option value="all">All difficulties</option>
          ${(meta.difficulties || []).map((diff) => `<option value="${escapeHTML(diff)}"${f.difficulty === diff ? " selected" : ""}>${escapeHTML(diff)}</option>`).join("")}
        </select>
        <select id="courses-pricing-filter" aria-label="Filter by pricing">
          <option value="all">Free &amp; paid</option>
          <option value="free"${f.pricing === "free" ? " selected" : ""}>Free only</option>
          <option value="paid"${f.pricing === "paid" ? " selected" : ""}>Paid / Cert</option>
        </select>
        <select id="courses-provider-filter" aria-label="Filter by provider">
          <option value="all">All providers</option>
          ${(meta.providers || []).map((prov) => `<option value="${escapeHTML(prov)}"${f.provider === prov ? " selected" : ""}>${escapeHTML(prov)}</option>`).join("")}
        </select>
        ${(f.q || f.category !== "all" || f.difficulty !== "all" || f.pricing !== "all" || f.provider !== "all" || f.state !== "all")
          ? `<button type="button" class="button button-quiet button-small" data-action="reset-course-filters">Reset</button>`
          : ""}
      </div>
      <p class="helper-text">Showing ${filtered.length} verified courses. External links open directly on the original provider's website.</p>
    </section>

    ${state.coursesLoading && !state.courses.length
      ? `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Loading verified courses…</span></div>`
      : state.coursesError
        ? `<div class="empty-state"><h3>Courses could not be loaded</h3><p>${escapeHTML(state.coursesError)}</p><button type="button" class="button button-secondary" data-action="retry-courses">Try again</button></div>`
        : filtered.length
          ? `<div class="catalog-card-grid">
              ${filtered.map((course) => {
                const us = course.user_state || {};
                const href = safeResourceUrl(course.url);
                const busy = state.courseActionBusyId === course.course_id;
                return `
                  <article class="panel catalog-card course-card">
                    <div class="catalog-card-top">
                      <span class="meta-tag meta-tag-accent">${escapeHTML(course.category)}</span>
                      <div class="inline-actions">
                        <span class="meta-tag ${course.is_free ? "meta-tag-free" : ""}">${course.is_free ? "Free" : "Paid"}</span>
                        <span class="status-chip">${escapeHTML(course.difficulty)}</span>
                      </div>
                    </div>
                    <h3>${escapeHTML(course.title)}</h3>
                    <small class="course-provider-line">${escapeHTML(course.provider)} · ${escapeHTML(course.duration)} · ${escapeHTML(course.format || "course")}</small>
                    <p class="catalog-card-overview">${escapeHTML(course.description)}</p>
                    <div class="tag-row">${(course.skills_covered || []).slice(0, 4).map((skill) => `<span class="meta-tag">${escapeHTML(skill)}</span>`).join("")}</div>
                    <div class="course-card-actions">
                      <button type="button" class="button button-secondary button-small" data-action="open-course-detail" data-course-id="${escapeHTML(course.course_id)}">Details</button>
                      <button type="button" class="button button-quiet button-small" data-action="toggle-save-course" data-course-id="${escapeHTML(course.course_id)}" data-saved="${Boolean(us.saved)}"${busy ? " disabled" : ""}>${us.saved ? "Saved ✓" : "Save"}</button>
                      ${us.status === "completed"
                        ? `<span class="status-chip status-chip-complete">Completed ✓</span>`
                        : `<button type="button" class="button button-primary button-small" data-action="set-course-progress" data-course-id="${escapeHTML(course.course_id)}" data-status="${us.status === "in_progress" ? "completed" : "in_progress"}"${busy ? " disabled" : ""}>${us.status === "in_progress" ? "Mark completed" : "Start"}</button>`}
                      ${href ? `<a class="button button-quiet button-small" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">Provider ↗</a>` : ""}
                    </div>
                  </article>
                `;
              }).join("")}
            </div>`
          : `<div class="empty-state"><h3>No matching courses found</h3><p>Try adjusting your search or filter selections.</p><button type="button" class="button button-secondary" data-action="reset-course-filters">Show all courses</button></div>`}
  `;
}

function progressScreen() {
  const selectedRoadmap = state.roadmaps.find(
    (roadmap) => roadmap.roadmap_id === state.selectedRoadmapId
  );
  return `
    ${pageHeader("progress", `<button type="button" class="button button-primary" data-route="roadmap">${icon("route")} Open roadmaps</button>`)}
    <section class="panel progress-intro"><div class="panel-heading"><div><h2>Learning progress</h2><p>Mark tasks, projects, assessments, milestones, and certifications as you complete them.</p></div></div></section>
    <div class="roadmap-workspace progress-workspace">
      <aside class="panel roadmap-history-panel"><div class="panel-heading"><div><h2>Your plans</h2><p>Choose a roadmap to track</p></div></div>${roadmapHistoryMarkup()}</aside>
      <div class="roadmap-detail-column">${roadmapDetailsMarkup(selectedRoadmap)}</div>
    </div>
  `;
}

function studentPlacementScreen() {
  const data = state.placement.cache[placementCacheKey("placement-opportunities")];
  const commonHeader = `<button type="button" class="button button-secondary button-small" data-action="refresh-placement">${icon("spark")} Refresh</button>`;
  if (!data) return `${pageHeader("placement-opportunities", commonHeader)}${placementLoadNotice("placement-opportunities") || emptyPanel({ title: "Loading opportunities", body: "Published drives from your college will appear here." })}`;

  const applications = data.applications || [];
  const applicationsByDrive = new Map(applications.map((application) => [application.drive_id, application]));
  const drives = data.drives || [];
  const opportunityCards = drives.map((drive) => {
    const application = applicationsByDrive.get(drive.drive_id);
    const reasons = Array.isArray(drive.eligibility_reasons) ? drive.eligibility_reasons : [];
    const deadline = drive.application_deadline
      ? new Date(drive.application_deadline).toLocaleDateString()
      : "No deadline provided";
    return `
      <article class="panel placement-opportunity-card">
        <div class="panel-heading"><div><span class="eyebrow">${escapeHTML(drive.company_name || "College placement drive")}</span><h2>${escapeHTML(drive.role_title || "Role details unavailable")}</h2></div>${application ? placementStatus(application.status) : drive.eligible ? `<span class="status-chip">Eligible</span>` : `<span class="status-chip status-chip-muted">Not eligible</span>`}</div>
        <p>${escapeHTML(drive.description || "No description provided.")}</p>
        <dl class="placement-opportunity-meta">
          <div><dt>Location</dt><dd>${escapeHTML(drive.location || "Not specified")}</dd></div>
          <div><dt>Apply by</dt><dd>${escapeHTML(deadline)}</dd></div>
        </dl>
        ${application
          ? `<p class="helper-text">Application submitted. Current status: <strong>${escapeHTML(String(application.status || "submitted").replaceAll("_", " "))}</strong>.</p>`
          : reasons.length
            ? `<div class="placement-eligibility-reasons"><strong>Eligibility requirements not met</strong><ul>${reasons.map((reason) => `<li>${escapeHTML(reason)}</li>`).join("")}</ul></div>`
            : ""}
        <div class="form-actions"><span class="helper-text">Eligibility is evaluated using your saved profile and preparation data.</span><button type="button" class="button button-primary" data-action="apply-placement-drive" data-drive-id="${escapeHTML(drive.drive_id)}"${!drive.eligible || application ? " disabled" : ""}>${application ? "Applied" : drive.eligible ? "Apply now" : "Not eligible"}</button></div>
      </article>
    `;
  }).join("");
  const applicationRows = applications.map((application) => `
    <tr><td><strong>${escapeHTML(application.company_name || "Placement drive")}</strong></td><td>${escapeHTML(application.role_title || "—")}</td><td>${placementStatus(application.status)}</td><td>${escapeHTML(application.created_at ? new Date(application.created_at).toLocaleDateString() : "—")}</td></tr>
  `).join("");
  return `
    ${pageHeader("placement-opportunities", commonHeader)}
    <section class="placement-opportunity-list">${opportunityCards || emptyPanel({ iconName: "calendar", title: "No published drives yet", body: "Your placement department has not published any opportunities for your college." })}</section>
    <section class="panel table-panel"><div class="panel-heading"><div><h2>My applications</h2><p>Track applications submitted to placement drives.</p></div></div>${placementTable(["COMPANY", "ROLE", "STATUS", "SUBMITTED"], applicationRows, "Your submitted applications will appear here.")}</section>
  `;
}

function tableScreen(route) {
  const details = copy[route];
  const data = state.placement.cache[placementCacheKey(route)];
  const commonHeader = `<button type="button" class="button button-secondary button-small" data-action="refresh-placement">${icon("spark")} Refresh</button>`;
  if (!data) return `${pageHeader(route, commonHeader)}${placementLoadNotice(route) || emptyPanel({ title: "Loading records", body: "Authorized records will appear when they are available." })}`;

  if (route === "students") {
    const students = data.items || [];
    const departments = [...new Set(students.map((student) => student.department).filter(Boolean))].sort();
    const years = [...new Set(students.map((student) => student.graduation_year).filter(Boolean))].sort((a, b) => a - b);
    const rows = students.map((student) => `
      <tr>
        <td><button class="table-link" type="button" data-action="student-detail" data-student-uid="${escapeHTML(student.uid)}">${escapeHTML(student.full_name)}</button><small>${escapeHTML(student.email || "")}</small></td>
        <td>${escapeHTML(student.department || "—")}</td>
        <td>${displayMetric(student.graduation_year)}</td>
        <td>${displayMetric(student.skill_match_percentage, "%")}</td>
        <td>${displayMetric(student.roadmap_progress, "%")}</td>
        <td>${placementStatus(student.resume_status)}</td>
        <td>${displayMetric(student.interview_average, "%")}</td>
        <td>${displayMetric(student.readiness_score, "%")}</td>
      </tr>`).join("");
    return `
      ${pageHeader(route, commonHeader)}
      <section class="panel table-panel">
        <form class="table-toolbar placement-filter-form" data-placement-form="student-filter">
          <label class="search-control">${icon("search")}<input type="search" name="search" value="${escapeHTML(state.placement.filters.search)}" aria-label="Search students" placeholder="Search students…"></label>
          <label><span class="sr-only">Department</span><select name="department_id" aria-label="Filter by department"><option value="">All departments</option>${departments.map((name) => `<option value="${escapeHTML(name)}"${state.placement.filters.departmentId === name ? " selected" : ""}>${escapeHTML(name)}</option>`).join("")}</select></label>
          <label><span class="sr-only">Graduation year</span><select name="graduation_year" aria-label="Filter by graduation year"><option value="">All graduation years</option>${years.map((year) => `<option value="${year}"${String(state.placement.filters.graduationYear) === String(year) ? " selected" : ""}>${year}</option>`).join("")}</select></label>
          <button type="submit" class="button button-secondary button-small">Apply filters</button>
        </form>
        <p class="helper-text">${data.total} student records${data.truncated ? " shown; result limit reached, narrow filters to view a smaller cohort" : ""}. Readiness is an indicator only and requires at least two available activity signals.</p>
        ${placementTable(["STUDENT", "DEPARTMENT", "GRADUATION", "SKILL MATCH", "ROADMAP", "RESUME", "INTERVIEW", "READINESS"], rows, "Students appear after they are assigned to your college and save their profile.")}
      </section>
    `;
  }

  if (route === "departments") {
    const items = Array.isArray(data) ? data : data.departments || [];
    const collegeOptions = (data.colleges || []).map((college) => `<option value="${escapeHTML(college.college_id)}">${escapeHTML(college.name)}</option>`).join("");
    const rows = items.map((item) => `
      <tr><td><strong>${escapeHTML(item.name)}</strong></td><td>${escapeHTML(item.code || "—")}</td><td>${escapeHTML(item.collegeId || "—")}</td>
      <td><select id="department-status-${escapeHTML(item.department_id)}" aria-label="Department status">${["active", "inactive"].map((status) => `<option value="${status}"${item.status === status ? " selected" : ""}>${status}</option>`).join("")}</select>
      <button class="button button-quiet button-small" type="button" data-action="save-department-status" data-department-id="${escapeHTML(item.department_id)}">Save</button></td></tr>`).join("");
    return `
      ${pageHeader(route, commonHeader)}
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Add a department</h2><p>Department records are scoped to one college.</p></div></div>
        <form class="feature-form" data-placement-form="department">
          <div class="form-grid"><div><label for="department-name">Name</label><input id="department-name" name="name" required minlength="2" maxlength="100"></div>
          <div><label for="department-code">Code</label><input id="department-code" name="code" maxlength="24"></div>
          ${state.role === "super_admin" ? `<div><label for="department-college">College</label><select id="department-college" name="college_id" required><option value="">Choose a college</option>${collegeOptions}</select></div>` : ""}
          </div><button class="button button-primary" type="submit">Create department</button><p class="form-feedback" role="status" data-feedback></p>
        </form>
      </section>
      <section class="panel table-panel">${placementTable(["DEPARTMENT", "CODE", "COLLEGE", "STATUS"], rows, "No departments have been configured.")}</section>`;
  }

  if (route === "skill-analytics") {
    const rows = (data.items || []).map((item) => `<tr><td>${escapeHTML(item.department)}</td><td><strong>${escapeHTML(item.missing_skill)}</strong></td><td>${item.students_with_gap}</td></tr>`).join("");
    return `${pageHeader(route, commonHeader)}<section class="panel"><div class="panel-heading"><div><h2>Missing skill trends</h2><p>${escapeHTML(data.note || "Counts are calculated from saved career recommendations.")}</p></div></div>${placementTable(["DEPARTMENT", "SKILL GAP", "STUDENTS"], rows, "No saved recommendation skill gaps are available for this college.")}</section>`;
  }

  if (route === "training") {
    const programs = Array.isArray(data) ? data : data.programs || [];
    const rows = programs.map((program) => `<tr><td><strong>${escapeHTML(program.name)}</strong><small>${escapeHTML(program.provider || "")}</small></td><td>${escapeHTML(program.starts_on || "")} – ${escapeHTML(program.ends_on || "")}</td><td>${placementStatus(program.status)}</td><td><button class="button button-quiet button-small" data-action="view-training-enrollments" data-program-id="${escapeHTML(program.program_id)}">View participants</button><select id="program-status-${escapeHTML(program.program_id)}" aria-label="Training program status"><option value="draft"${program.status === "draft" ? " selected" : ""}>draft</option><option value="published"${program.status === "published" ? " selected" : ""}>published</option><option value="closed"${program.status === "closed" ? " selected" : ""}>closed</option></select><button class="button button-quiet button-small" data-action="save-program-status" data-program-id="${escapeHTML(program.program_id)}">Save</button></td></tr>`).join("");
    const participants = state.placement.trainingEnrollments || [];
    const participantRows = participants.map((item) => `<tr><td>${escapeHTML(item.student_name)}</td><td>${escapeHTML(item.student_email || "—")}</td><td><input id="enrollment-progress-${escapeHTML(item.enrollment_id)}" type="number" min="0" max="100" value="${Number(item.progressPercentage) || 0}" aria-label="Progress for ${escapeHTML(item.student_name)}"></td><td><select id="enrollment-status-${escapeHTML(item.enrollment_id)}" aria-label="Training status for ${escapeHTML(item.student_name)}">${["enrolled", "in_progress", "completed", "withdrawn"].map((status) => `<option value="${status}"${item.status === status ? " selected" : ""}>${status.replaceAll("_", " ")}</option>`).join("")}</select></td><td><button class="button button-quiet button-small" data-action="save-training-progress" data-enrollment-id="${escapeHTML(item.enrollment_id)}">Save progress</button></td></tr>`).join("");
    return `
      ${pageHeader(route, commonHeader)}
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Create a training program</h2><p>Training details are stored with your college scope.</p></div></div>
        <form class="feature-form" data-placement-form="training">
          <div class="form-grid"><div><label for="training-name">Program name</label><input id="training-name" name="name" required minlength="3" maxlength="120"></div>
          <div><label for="training-provider">Provider</label><input id="training-provider" name="provider" maxlength="120"></div>
          <div><label for="training-start">Start date</label><input id="training-start" name="starts_on" type="date" required></div>
          <div><label for="training-end">End date</label><input id="training-end" name="ends_on" type="date" required></div>
          <div><label for="training-capacity">Capacity</label><input id="training-capacity" name="capacity" type="number" min="1" max="10000"></div>
          <div><label for="training-status">Visibility</label><select id="training-status" name="status"><option value="draft">Draft</option><option value="published">Published</option></select></div>
          <div class="field-span"><label for="training-description">Description</label><textarea id="training-description" name="description" rows="3" minlength="10" maxlength="2000" required></textarea></div>
          </div><button class="button button-primary" type="submit">Create program</button><p class="form-feedback" role="status" data-feedback></p>
        </form>
      </section>
      <section class="panel table-panel"><div class="panel-heading"><div><h2>Programs</h2><p>Update status or inspect enrolled students.</p></div></div>${placementTable(["PROGRAM", "DATES", "STATUS", "ACTIONS"], rows, "No training programs are configured.")}</section>
      ${state.placement.trainingEnrollmentProgramId ? `<section class="panel table-panel"><div class="panel-heading"><div><h2>Training progress</h2><p>Update enrollment status and completion percentage.</p></div><button class="button button-quiet button-small" data-action="close-training-enrollments">Close</button></div>${placementTable(["STUDENT", "EMAIL", "PROGRESS %", "STATUS", "ACTIONS"], participantRows, "No students are enrolled in this program.")}</section>` : ""}
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Enroll students</h2><p>Enter Supabase user IDs from your authorized student directory, separated by commas or spaces.</p></div></div>
        <form class="feature-form" data-placement-form="training-enrollment"><label for="enrollment-program">Program</label><select id="enrollment-program" name="program_id" required><option value="">Choose a program</option>${programs.map((program) => `<option value="${escapeHTML(program.program_id)}">${escapeHTML(program.name)}</option>`).join("")}</select>
        <label for="enrollment-uids">Student UIDs</label><textarea id="enrollment-uids" name="student_uids" rows="3" required maxlength="20000"></textarea><button class="button button-secondary" type="submit">Enroll students</button><p class="form-feedback" role="status" data-feedback></p></form>
      </section>`;
  }

  if (route === "drives") {
    const rows = data.map((drive) => `<tr><td><strong>${escapeHTML(drive.companyName)}</strong><small>${escapeHTML(drive.location || "")}</small></td><td>${escapeHTML(drive.roleTitle)}</td><td>${escapeHTML(String(drive.applicationDeadline || "").slice(0, 10))}</td><td>${placementStatus(drive.status)}</td><td><select id="drive-status-${escapeHTML(drive.drive_id)}" aria-label="Drive status">${["draft", "published", "closed"].map((status) => `<option value="${status}"${drive.status === status ? " selected" : ""}>${status}</option>`).join("")}</select><button class="button button-quiet button-small" data-action="save-drive-status" data-drive-id="${escapeHTML(drive.drive_id)}">Save</button></td></tr>`).join("");
    return `
      ${pageHeader(route, commonHeader)}
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Create a placement drive</h2><p>Eligibility is evaluated from saved student-profile and readiness signals when available.</p></div></div>
        <form class="feature-form" data-placement-form="drive">
          <div class="form-grid"><div><label for="drive-company">Employer</label><input id="drive-company" name="company_name" required minlength="2" maxlength="160"></div>
          <div><label for="drive-role">Role</label><input id="drive-role" name="role_title" required minlength="2" maxlength="160"></div>
          <div><label for="drive-location">Location</label><input id="drive-location" name="location" maxlength="160"></div>
          <div><label for="drive-deadline">Application deadline</label><input id="drive-deadline" name="application_deadline" type="datetime-local" required></div>
          <div><label for="drive-departments">Eligible departments</label><input id="drive-departments" name="department_ids" placeholder="Department names, comma separated"></div>
          <div><label for="drive-years">Graduation years</label><input id="drive-years" name="graduation_years" placeholder="2026, 2027"></div>
          <div><label for="drive-readiness">Minimum readiness signal</label><input id="drive-readiness" name="minimum_readiness_score" type="number" min="0" max="100"></div>
          <div><label for="drive-skills">Required skills</label><input id="drive-skills" name="required_skills" placeholder="Python, SQL"></div>
          <div><label for="drive-status">Status</label><select id="drive-status" name="status"><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></div>
          <div class="field-span"><label for="drive-description">Description</label><textarea id="drive-description" name="description" rows="3" minlength="10" maxlength="4000" required></textarea></div>
          </div><button class="button button-primary" type="submit">Create drive</button><p class="form-feedback" role="status" data-feedback></p>
        </form>
      </section>
      <section class="panel table-panel">${placementTable(["EMPLOYER", "ROLE", "DEADLINE", "STATUS", "ACTIONS"], rows, "No placement drives have been created.")}</section>`;
  }

  if (route === "applications") {
    const rows = data.map((application) => `<tr><td><strong>${escapeHTML(application.student_name)}</strong><small>${escapeHTML(application.student_email || "")}</small></td><td>${escapeHTML(application.company_name || "")}<small>${escapeHTML(application.role_title || "")}</small></td><td>${escapeHTML(String(application.applied_at || "").slice(0, 10))}</td><td>${placementStatus(application.status)}</td><td><select id="application-status-${escapeHTML(application.application_id)}" aria-label="New application status">${["under_review", "shortlisted", "rejected", "selected"].map((status) => `<option value="${status}"${application.status === status ? " selected" : ""}>${status.replaceAll("_", " ")}</option>`).join("")}</select><button class="button button-quiet button-small" data-action="save-application-status" data-application-id="${escapeHTML(application.application_id)}">Update</button></td></tr>`).join("");
    return `${pageHeader(route, commonHeader)}<section class="panel table-panel">${placementTable(["STUDENT", "OPPORTUNITY", "APPLIED", "STATUS", "UPDATE"], rows, "Applications submitted to published drives will appear here.")}</section>`;
  }

  if (route === "colleges") {
    const rows = data.map((college) => `<tr><td><strong>${escapeHTML(college.name)}</strong></td><td>${escapeHTML(college.location || "—")}</td><td>${escapeHTML(college.domain || "—")}</td><td>${placementStatus(college.status)}</td><td><select id="college-status-${escapeHTML(college.college_id)}" aria-label="College status"><option value="active"${college.status === "active" ? " selected" : ""}>active</option><option value="inactive"${college.status === "inactive" ? " selected" : ""}>inactive</option></select><button class="button button-quiet button-small" data-action="save-college-status" data-college-id="${escapeHTML(college.college_id)}">Save</button></td></tr>`).join("");
    return `${pageHeader(route, commonHeader)}
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Add a college</h2><p>Platform-wide institution records.</p></div></div><form class="feature-form" data-placement-form="college"><div class="form-grid"><div><label for="college-name">Name</label><input id="college-name" name="name" required minlength="2" maxlength="160"></div><div><label for="college-location">Location</label><input id="college-location" name="location" maxlength="160"></div><div><label for="college-domain">Email domain</label><input id="college-domain" name="domain" maxlength="120"></div></div><button class="button button-primary" type="submit">Create college</button><p class="form-feedback" role="status" data-feedback></p></form></section>
      <section class="panel table-panel">${placementTable(["COLLEGE", "LOCATION", "DOMAIN", "STATUS", "ACTIONS"], rows, "No colleges have been added.")}</section>`;
  }

  if (route === "users" || route === "roles") {
    const users = route === "users" ? data.users : data.users;
    const collegeOptions = data.colleges.map((college) => `<option value="${escapeHTML(college.college_id)}">${escapeHTML(college.name)}</option>`).join("");
    const rows = users.map((user) => `<tr><td><strong>${escapeHTML(user.display_name || "User")}</strong></td><td>${escapeHTML(user.email || "")}</td><td>${escapeHTML(user.college_id || "—")}</td><td>${placementStatus(user.role)}</td>${route === "roles" ? `<td><select id="role-${escapeHTML(user.uid)}" aria-label="Role for ${escapeHTML(user.email || user.uid)}"><option value="student"${user.role === "student" ? " selected" : ""}>student</option><option value="placement_officer"${user.role === "placement_officer" ? " selected" : ""}>placement officer</option><option value="super_admin"${user.role === "super_admin" ? " selected" : ""}>super admin</option></select><select id="role-college-${escapeHTML(user.uid)}" aria-label="College assignment for ${escapeHTML(user.email || user.uid)}"><option value="">No college</option>${data.colleges.map((college) => `<option value="${escapeHTML(college.college_id)}"${user.college_id === college.college_id ? " selected" : ""}>${escapeHTML(college.name)}</option>`).join("")}</select><button class="button button-quiet button-small" data-action="save-user-role" data-user-uid="${escapeHTML(user.uid)}">Save</button></td>` : `<td>${escapeHTML(String(user.created_at || "—").slice(0, 10))}</td>`}</tr>`).join("");
    const inviteForm = route === "users" ? `<section class="panel form-panel"><div class="panel-heading"><div><h2>Invite a user</h2><p>A one-time password reset email lets the new user set their own credential.</p></div></div><form class="feature-form" data-placement-form="invite"><div class="form-grid"><div><label for="invite-name">Name</label><input id="invite-name" name="display_name" required minlength="2" maxlength="80"></div><div><label for="invite-email">Email</label><input id="invite-email" name="email" type="email" required></div><div><label for="invite-role">Role</label><select id="invite-role" name="role"><option value="student">Student</option><option value="placement_officer">Placement officer</option></select></div><div><label for="invite-college">College</label><select id="invite-college" name="college_id" required><option value="">Choose a college</option>${collegeOptions}</select></div></div><button class="button button-primary" type="submit">Create account and send reset email</button><p class="form-feedback" role="status" data-feedback></p></form></section>` : "";
    return `${pageHeader(route, commonHeader)}${inviteForm}<section class="panel table-panel">${placementTable(route === "roles" ? ["USER", "EMAIL", "COLLEGE", "ROLE", "ACCESS"] : ["USER", "EMAIL", "COLLEGE", "ROLE", "CREATED"], rows, "No accounts are available.")}</section>`;
  }

  if (route === "catalogue") {
    const type = state.placement.catalogueType || "careers";
    const entries = data[type] || [];
    const rows = entries.map((entry) => `<tr><td><strong>${escapeHTML(entry.name || entry.title || entry.entry_id)}</strong></td><td>${escapeHTML(entry.category || "—")}</td><td>${escapeHTML(entry.status || "active")}</td><td><button class="button button-quiet button-small" data-action="toggle-catalogue-entry" data-entry-id="${escapeHTML(entry.entry_id)}" data-entry-status="${escapeHTML(entry.status || "active")}">Set ${entry.status === "inactive" ? "active" : "inactive"}</button></td></tr>`).join("");
    return `${pageHeader(route, commonHeader)}<section class="panel form-panel"><div class="panel-heading"><div><h2>Manage catalogue</h2><p>Updates are stored in Supabase PostgreSQL and audited.</p></div></div><label for="catalogue-type">Catalogue type</label><select id="catalogue-type"><option value="careers"${type === "careers" ? " selected" : ""}>Career roles</option><option value="skills"${type === "skills" ? " selected" : ""}>Skills</option></select>
      <form class="feature-form" data-placement-form="catalogue"><div class="form-grid"><div><label for="catalogue-name">Name</label><input id="catalogue-name" name="name" required minlength="2" maxlength="160"></div><div><label for="catalogue-category">Category</label><input id="catalogue-category" name="category" maxlength="100"></div><div class="field-span"><label for="catalogue-description">Description</label><textarea id="catalogue-description" name="description" rows="2" maxlength="2000"></textarea></div></div><button class="button button-primary" type="submit">Add ${type === "careers" ? "career role" : "skill"}</button><p class="form-feedback" role="status" data-feedback></p></form></section>
      <section class="panel table-panel">${placementTable(["ENTRY", "CATEGORY", "STATUS", "ACTIONS"], rows, "No catalogue entries are stored in PostgreSQL.")}</section>`;
  }

  if (route === "ai-usage") {
    const items = Array.isArray(data) ? data : data.items || [];
    const rows = items.map((item) => `<tr><td>${escapeHTML(item.feature || "—")}</td><td>${escapeHTML(item.model || "—")}</td><td>${escapeHTML(item.status || "—")}</td><td>${displayMetric(item.total_tokens ?? item.totalTokens)}</td><td>${escapeHTML(String(item.created_at || item.createdAt || "").slice(0, 10))}</td></tr>`).join("");
    return `${pageHeader(route, commonHeader)}<section class="panel table-panel">${placementTable(["FEATURE", "MODEL", "STATUS", "TOKENS", "DATE"], rows, "No AI usage events have been recorded.")}</section>`;
  }

  if (route === "audit-logs") {
    const rows = data.map((item) => `<tr><td>${escapeHTML(item.action || "—")}</td><td>${escapeHTML(item.actorUid || "—")}</td><td>${escapeHTML(item.targetUid || item.targetId || "—")}</td><td>${escapeHTML(String(item.createdAt || "").slice(0, 19))}</td></tr>`).join("");
    return `${pageHeader(route, commonHeader)}<section class="panel table-panel">${placementTable(["EVENT", "ACTOR", "TARGET", "TIMESTAMP"], rows, "No administrative events have been recorded.")}</section>`;
  }

  if (route === "system-settings") {
    return `${pageHeader(route, commonHeader)}<section class="panel form-panel"><div class="panel-heading"><div><h2>Platform settings</h2><p>Operational settings only. API keys and private credentials cannot be managed here.</p></div></div>
      <form class="feature-form" data-placement-form="settings"><label class="setting-row"><span><strong>Maintenance mode</strong></span><input type="checkbox" name="maintenance_mode"${data.maintenanceMode ? " checked" : ""}></label>
      <label for="settings-support-email">Support email</label><input id="settings-support-email" name="support_email" type="email" value="${escapeHTML(data.supportEmail || "")}">
      <label for="settings-upload-limit">Maximum upload size (MB)</label><input id="settings-upload-limit" name="maximum_upload_megabytes" type="number" min="1" max="50" value="${escapeHTML(data.maximumUploadMegabytes ?? "")}">
      <label for="settings-ai-features">Enabled AI feature identifiers</label><input id="settings-ai-features" name="allowed_ai_features" value="${escapeHTML((data.allowedAiFeatures || []).join(", "))}">
      <button class="button button-primary" type="submit">Save settings</button><p class="form-feedback" role="status" data-feedback></p></form></section>`;
  }

  return `${pageHeader(route, commonHeader)}${notice({ title: "Workspace unavailable", body: details.body, action: "No sample records are displayed." })}`;
}

function reportScreen(route) {
  const isExport = route === "exports";
  const data = state.placement.cache[placementCacheKey(route)];
  const report = data?.report;
  const departments = data?.departments || [];
  const reportLabels = {
    readiness: "Student readiness",
    department_skills: "Department skill gaps",
    roadmap_completion: "Roadmap completion",
    career_interests: "Career interests",
    applications: "Placement applications",
    training_progress: "Training progress"
  };
  const reportRows = report?.rows || [];
  const columns = [...new Set(reportRows.flatMap((row) => Object.keys(row)))];
  const reportTable = columns.length
    ? placementTable(
      columns.map((column) => column.replaceAll("_", " ").toUpperCase()),
      reportRows.map((row) => `<tr>${columns.map((column) => `<td>${escapeHTML(row[column] === null || row[column] === undefined ? "—" : typeof row[column] === "object" ? JSON.stringify(row[column]) : row[column])}</td>`).join("")}</tr>`),
      "No records matched the report filters."
    )
    : emptyPanel({ iconName: "chart", title: "No report data", body: "No records matched the selected filters." });
  const scoreRows = reportRows.filter((row) => Number.isFinite(row.readiness_score));
  const buckets = [
    { label: "0–39", count: scoreRows.filter((row) => row.readiness_score < 40).length },
    { label: "40–59", count: scoreRows.filter((row) => row.readiness_score >= 40 && row.readiness_score < 60).length },
    { label: "60–79", count: scoreRows.filter((row) => row.readiness_score >= 60 && row.readiness_score < 80).length },
    { label: "80–100", count: scoreRows.filter((row) => row.readiness_score >= 80).length }
  ];
  const maxBucket = Math.max(1, ...buckets.map((bucket) => bucket.count));
  return `
    ${pageHeader(route, `<button class="button button-secondary button-small" type="button" data-action="refresh-placement">${icon("spark")} Refresh</button>`)}
    ${isExport ? `
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Export a placement report</h2><p>Exports use only data authorized for your college or super-admin role.</p></div></div>
        <form class="feature-form" data-placement-form="report-filter"><div class="form-grid">
          <div><label for="export-report-type">Report</label><select id="export-report-type" name="report_type">${Object.entries(reportLabels).map(([value, label]) => `<option value="${value}"${state.placement.reportType === value ? " selected" : ""}>${label}</option>`).join("")}</select></div>
          <div><label for="export-department">Department</label><select id="export-department" name="department_id"><option value="">All departments</option>${departments.map((department) => `<option value="${escapeHTML(department.name)}"${state.placement.filters.departmentId === department.name ? " selected" : ""}>${escapeHTML(department.name)}</option>`).join("")}</select></div>
        </div><button class="button button-secondary" type="submit">Load report preview</button><p class="form-feedback" role="status" data-feedback></p></form>
        <div class="form-actions"><button type="button" class="button button-primary" data-action="export-placement-report" data-format="xlsx">Export Excel</button><button type="button" class="button button-secondary" data-action="export-placement-report" data-format="pdf">Export PDF</button><button type="button" class="button button-quiet" data-action="export-placement-report" data-format="csv">Export CSV</button></div>
      </section>
    ` : `
      <section class="panel form-panel"><div class="panel-heading"><div><h2>Readiness filters</h2><p>Scores require at least two available activity signals.</p></div></div>
        <form class="feature-form" data-placement-form="report-filter"><label for="readiness-department">Department</label><select id="readiness-department" name="department_id"><option value="">All departments</option>${departments.map((department) => `<option value="${escapeHTML(department.name)}"${state.placement.filters.departmentId === department.name ? " selected" : ""}>${escapeHTML(department.name)}</option>`).join("")}</select><button class="button button-secondary" type="submit">Apply filter</button><p class="form-feedback" role="status" data-feedback></p></form>
      </section>
    `}
    ${!data ? placementLoadNotice(route) : ""}
    ${report ? `
      ${!isExport ? `<section class="panel"><div class="panel-heading"><div><h2>Readiness distribution</h2><p>Based on ${scoreRows.length} students with enough activity to calculate a score.</p></div></div>
        ${scoreRows.length ? `<div class="readiness-bars" role="img" aria-label="Readiness score distribution">${buckets.map((bucket) => `<div class="readiness-bar-item"><div class="readiness-bar-track"><span style="height:${Math.round(bucket.count / maxBucket * 100)}%"></span></div><strong>${bucket.count}</strong><small>${bucket.label}</small></div>`).join("")}</div>` : emptyPanel({ iconName: "chart", title: "Not enough data for a distribution", body: "Students need at least two saved readiness signals before a score can be included." })}
      </section>` : ""}
      <section class="panel table-panel"><div class="panel-heading"><div><h2>${escapeHTML(reportLabels[report.report_type] || "Report data")}</h2><p>${reportRows.length} rows · generated ${escapeHTML(String(report.generated_at || "").slice(0, 19))}</p></div></div>${reportTable}</section>
    ` : ""}
    ${notice({ title: "Readiness is not a hiring prediction", body: "It summarizes available preparation activity and does not estimate job selection or employment probability.", action: "Missing profile or activity data remains unscored rather than being fabricated." })}
  `;
}

function safeHttpsUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

function userAvatarMarkup(className = "avatar", fallbackText = "?") {
  const photoUrl = safeHttpsUrl(state.user?.photoURL || "");
  if (photoUrl) {
    return `<span class="${className} avatar-has-photo"><img src="${escapeHTML(photoUrl)}" alt="" referrerpolicy="no-referrer"></span>`;
  }
  return `<span class="${className}">${escapeHTML(fallbackText)}</span>`;
}

function googleGIconMarkup() {
  return `<svg class="google-g-svg" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
}

function authScreen(route) {
  const register = route === "register";
  const action = register ? "Create account" : "Sign in";
  const supabaseReady = isSupabaseConfigured();
  return `
    <div class="auth-wrap">
      ${pageHeader(route)}
      <section class="panel auth-panel">
        <div class="auth-mark auth-mark-logo"><img src="/assets/aistudio/CareerGo_Climb_Toward_Success_no_bg_ec1504c8.png" alt="CareerGo — Grow, Get Hired, Succeed"></div>
        <h2>${state.passwordRecoveryMode ? "Set a new password" : (register ? "Your next chapter starts here." : "Good to see you again.")}</h2>
        <p class="auth-subtitle">${state.passwordRecoveryMode ? "Enter a new password for your CareerGo account." : (register ? "Create an account to begin your career journey." : "Sign in to continue to CareerGo.")}</p>
        ${!supabaseReady && !state.authError ? notice({ title: "Supabase setup needed", body: "Authentication is secure only when Supabase is configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in your server environment.", action: "This form never stores credentials in the browser or a demo account." }) : ""}
        ${state.authError ? `<div class="service-notice" role="alert"><span class="notice-symbol">${icon("lock")}</span><div><strong>Could not verify your account</strong><p>${escapeHTML(state.authError)}</p><button class="text-button" type="button" data-action="retry-auth">Retry verification</button></div></div>` : ""}
        ${state.passwordRecoveryMode
          ? `<form class="feature-form auth-form" id="password-recovery-form">
               <label for="recovery-password">New password</label>
               <input id="recovery-password" name="password" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required>
               <label for="recovery-confirm">Confirm new password</label>
               <input id="recovery-confirm" name="confirm" type="password" autocomplete="new-password" minlength="8" placeholder="Enter your new password again" required>
               <button class="button button-primary button-full" type="submit">Update password ${icon("arrow")}</button>
               <p class="form-feedback" role="status" data-feedback></p>
             </form>`
          : `<button type="button" class="button button-google button-full" data-action="google-signin"${!supabaseReady ? " disabled" : ""}>${googleGIconMarkup()}<span>Continue with Google</span></button>
             <div class="auth-divider">or use email</div>
             <form class="feature-form auth-form" id="auth-form">
               ${register ? `<label for="auth-name">Full name</label><input id="auth-name" name="name" type="text" autocomplete="name" minlength="2" maxlength="80" placeholder="Your name" required>` : ""}
               <label for="auth-email">Email address</label>
               <input id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@college.edu" required>
               <label for="auth-password">Password</label>
               <input id="auth-password" name="password" type="password" autocomplete="${register ? "new-password" : "current-password"}" minlength="${register ? "8" : "1"}" placeholder="${register ? "At least 8 characters" : "Your password"}" required>
               ${register ? `<label for="auth-confirm">Confirm password</label><input id="auth-confirm" name="confirm" type="password" autocomplete="new-password" minlength="8" placeholder="Enter your password again" required>` : `<button class="inline-link forgot-link" type="button" data-action="reset-password">Forgot password?</button>`}
               <button class="button button-primary button-full" type="submit"${!supabaseReady ? " disabled" : ""}>${action} ${icon("arrow")}</button>
               <p class="form-feedback" role="status" data-feedback></p>
             </form>`}
        <p class="auth-switch">${register ? "Already have an account?" : "New to CareerGo?"} <button type="button" class="inline-link" data-route="${register ? "login" : "register"}">${register ? "Sign in" : "Create an account"}</button></p>
        <button type="button" class="text-button auth-back" data-route="dashboard">Back to workspace</button>
        <p class="auth-legal"><a href="/privacy">Privacy Policy</a> &middot; <a href="/terms">Terms of Service</a></p>
      </section>
    </div>
  `;
}

function onboardingScreen() {
  const resolvedName = state.profile?.fullName || state.user?.displayName || "";
  return `
    ${pageHeader("onboarding")}
    ${!state.user ? notice({ title: "Sign in to save your profile", body: "Profile information is saved to your authenticated Supabase account. Sign in or create an account to continue.", action: "Your form data is not stored locally." }) : ""}
    <section class="panel form-panel">
      <div class="panel-heading"><div><h2>Tell us about your studies</h2><p>Fields marked required are needed to save your profile</p></div><span class="feature-index">01</span></div>
      <form class="feature-form profile-form" data-profile-form>
        <div class="form-grid">
          <div><label for="profile-name">Full name</label><input id="profile-name" name="fullName" type="text" value="${escapeHTML(resolvedName)}" minlength="2" maxlength="80" autocomplete="name" required></div>
          <div><label for="profile-college">College / university</label><input id="profile-college" name="college" type="text" value="${escapeHTML(state.profile?.college || "")}" maxlength="150" placeholder="Your institution" required></div>
          <div><label for="profile-degree">Degree / program</label><input id="profile-degree" name="degree" type="text" value="${escapeHTML(state.profile?.degree || "")}" maxlength="100" placeholder="e.g. B.Tech Computer Science" required></div>
          <div><label for="profile-department">Department</label><input id="profile-department" name="department" type="text" value="${escapeHTML(state.profile?.department || "")}" minlength="2" maxlength="120" placeholder="e.g. Computer Science" required></div>
          <div><label for="profile-graduation-year">Graduation year</label><input id="profile-graduation-year" name="graduationYear" type="number" min="1970" max="${new Date().getFullYear() + 10}" value="${escapeHTML(state.profile?.graduationYear || "")}" required></div>
          <div><label for="profile-year">Current study year</label><select id="profile-year" name="studyYear" required><option value="">Select your year</option><option value="1"${state.profile?.studyYear === "1" ? " selected" : ""}>First year</option><option value="2"${state.profile?.studyYear === "2" ? " selected" : ""}>Second year</option><option value="3"${state.profile?.studyYear === "3" ? " selected" : ""}>Third year</option><option value="4"${state.profile?.studyYear === "4" ? " selected" : ""}>Fourth year</option><option value="5"${state.profile?.studyYear === "5" ? " selected" : ""}>Postgraduate</option></select></div>
          <div class="field-span"><label for="profile-interests">Career interests <span class="field-hint">Optional</span></label><input id="profile-interests" name="interests" type="text" value="${escapeHTML(state.profile?.interests || "")}" maxlength="250" placeholder="e.g. Software engineering, product design"></div>
        </div>
        <div class="form-actions"><span class="helper-text">Your profile is stored in the private student_profiles table protected by Row Level Security.</span><button class="button button-primary" type="submit">Save profile ${icon("arrow")}</button></div>
        <p class="form-feedback" role="status" data-feedback></p>
      </form>
    </section>
  `;
}

function profileScreen() {
  const displayName = state.user?.displayName || "Account holder";
  const displayEmail = state.user?.email || "";
  const initial = (displayName || displayEmail || "?").slice(0, 1).toUpperCase();
  const accountDetails = state.user && state.role
    ? `<div class="account-row">${userAvatarMarkup("avatar avatar-large", initial)}<span><strong>${escapeHTML(displayName)}</strong><small>${escapeHTML(displayEmail)}</small></span><span class="status-chip">${escapeHTML(activeWorkspace().label)}</span></div>
       <div class="profile-actions">${state.role === "student" ? `<button type="button" class="button button-secondary" data-route="onboarding">Edit student profile</button>` : ""}<button type="button" class="button button-quiet" data-action="sign-out">Sign out</button></div>`
    : state.user
      ? `<div class="account-row">${userAvatarMarkup("avatar avatar-large", initial)}<span><strong>Role verification required</strong><small>${escapeHTML(displayEmail)}</small></span><span class="status-chip status-chip-muted">Restricted</span></div><div class="profile-actions"><button type="button" class="button button-primary" data-action="retry-auth">Retry verification</button><button type="button" class="button button-quiet" data-action="sign-out">Sign out</button></div>`
      : `<div class="account-row"><span class="avatar avatar-large">?</span><span><strong>Not signed in</strong><small>Sign in to access your account settings.</small></span><span class="status-chip status-chip-muted">Guest</span></div>
         <div class="profile-actions"><button type="button" class="button button-primary" data-route="login">Sign in</button><button type="button" class="button button-secondary" data-route="register">Create account</button></div>`;
  return `
    ${pageHeader("profile")}
    <div class="section-grid profile-grid">
      <section class="panel"><div class="panel-heading"><div><h2>Your account</h2><p>Supabase Authentication status</p></div></div>${accountDetails}</section>
      <section class="panel"><div class="panel-heading"><div><h2>Preferences</h2><p>Manage your workspace preferences</p></div></div>
        <div class="setting-row"><span class="setting-icon">${icon("bell")}</span><span><strong>Notifications</strong><small>Notification preferences are not connected</small></span><span class="label-pill">Unavailable</span></div>
      </section>
    </div>
    ${!state.user ? notice({ title: "Your profile is private", body: "Student details are saved to your authenticated Supabase account, not to this browser.", action: "No personal profile information is read or written while signed out." }) : ""}
  `;
}

function unavailableSettingsScreen(route) {
  const details = copy[route];
  return `
    ${pageHeader(route)}
    ${notice({ title: "Admin service not connected", body: details.body, action: "Workspace preview does not grant administrator permissions." })}
    <section class="panel"><div class="panel-heading"><div><h2>${pages[route].title}</h2><p>Protected administration area</p></div><span class="label-pill"><span class="pill-dot"></span> Access not configured</span></div>
      ${emptyPanel({ iconName: details.icon, title: "No administrative data available", body: "This area requires a verified super-admin identity and corresponding backend API." })}
    </section>
  `;
}

function renderScreen() {
  if (!state.authReady && !isPublicRoute(state.route)) {
    return `<div class="loading-state"><span class="loading-spinner" aria-hidden="true"></span><span>Verifying your Supabase account…</span></div>`;
  }
  if (state.user && !state.role && !isPublicRoute(state.route)) {
    return `<div class="auth-wrap"><section class="panel auth-panel"><div class="auth-mark auth-mark-logo"><img src="/assets/aistudio/CareerGo_Climb_Toward_Success_no_bg_ec1504c8.png" alt="CareerGo — Grow, Get Hired, Succeed"></div><h2>Account verification required</h2><p class="auth-subtitle">${escapeHTML(state.authError || "Your workspace stays locked until the backend verifies your account role.")}</p><button class="button button-primary button-full" data-action="retry-auth">Retry verification</button><button class="button button-secondary button-full" data-action="sign-out">Sign out</button></section></div>`;
  }
  if (state.route === "dashboard" || state.route === "officer-dashboard" || state.route === "admin-dashboard") return homeScreen(state.route);
  if (state.route === "career-advisor") return advisorScreen();
  if (state.route === "interviews") return interviewScreen();
  if (state.route === "assessment" || state.route === "resume" || state.route === "job-matching") return analysisTool(state.route);
  if (state.route === "skills") return skillGapScreen();
  if (state.route === "roadmap") return roadmapScreen();
  if (state.route === "courses") return coursesScreen();
  if (state.route === "progress") return progressScreen();
  if (state.route === "placement-opportunities") return studentPlacementScreen();
  if (state.route === "projects") return genericFeatureScreen(state.route);
  if (state.route === "profile") return profileScreen();
  if (state.route === "onboarding") return onboardingScreen();
  if (state.route === "login" || state.route === "register") return authScreen(state.route);
  if (state.route === "readiness" || state.route === "exports") return reportScreen(state.route);
  if ([
    "students", "departments", "skill-analytics", "drives", "applications",
    "colleges", "users", "roles", "catalogue", "audit-logs", "training",
    "ai-usage", "system-settings"
  ].includes(state.route)) return tableScreen(state.route);
  return genericFeatureScreen(state.route);
}

function render() {
  const resolvedRoute = authorizedRoute(state.route);
  if (resolvedRoute !== state.route) {
    state.route = resolvedRoute;
    history.replaceState({ route: resolvedRoute }, "", `#${resolvedRoute}`);
  }
  renderNavigation();
  document.querySelector("#breadcrumb-current").textContent = pages[state.route]?.title || "Dashboard";
  content.innerHTML = renderScreen();
  content.scrollTop = 0;
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", String(state.menuOpen));
  document.querySelector("#menu-toggle").setAttribute("aria-label", state.menuOpen ? "Close navigation" : "Open navigation");
  document.querySelector("#sidebar-scrim").hidden = !state.menuOpen;
  const setupCard = document.querySelector("#setup-card");
  if (setupCard) setupCard.hidden = state.route !== "login";
  sidebar.classList.toggle("sidebar-open", state.menuOpen);
  document.body.classList.toggle("menu-open", state.menuOpen);
  updateConnectionStatus();
  updateAccountUI();
  if (state.route === "resume" && state.user && !state.resumesLoading && state.resumesLoadedFor !== state.user.uid) {
    void loadResumeRecords(state.user);
  }
  if (state.route === "resume" && state.user && !state.privateFilesLoading && state.privateFilesLoadedFor !== state.user.uid) {
    void loadPrivateFiles(state.user);
  }
  if (state.route === "job-matching" && state.user && !state.resumesLoading && state.resumesLoadedFor !== state.user.uid) {
    void loadResumeRecords(state.user);
  }
  if (
    state.route === "job-matching"
    && state.user
    && !state.jobDescriptionsLoading
    && state.jobDescriptionsLoadedFor !== state.user.uid
  ) {
    void loadJobDescriptionHistory(state.user);
  }
  if (
    ["career-advisor", "dashboard"].includes(state.route)
    && state.user
    && state.role === "student"
    && !state.careerRecommendationsLoading
    && state.careerRecommendationsLoadedFor !== state.user.uid
  ) {
    void loadCareerRecommendations(state.user);
  }
  if (
    ["dashboard", "roadmap", "progress"].includes(state.route)
    && state.user
    && state.role === "student"
    && !state.roadmapsLoading
    && state.roadmapsLoadedFor !== state.user.uid
  ) {
    void loadRoadmaps(state.user);
  }
  if (
    state.route === "roadmap"
    && state.user
    && state.role === "student"
    && !state.roadmapCatalogLoading
    && state.roadmapCatalogLoadedFor !== state.user.uid
  ) {
    void loadRoadmapCatalog(state.user);
  }
  if (
    state.route === "courses"
    && state.user
    && state.role === "student"
    && !state.coursesLoading
    && state.coursesLoadedFor !== state.user.uid
  ) {
    void loadCourses(state.user);
  }
  if (
    state.route === "dashboard"
    && state.user
    && state.role === "student"
    && !state.myLearningLoading
    && state.myLearningLoadedFor !== state.user.uid
  ) {
    void loadMyLearning(state.user);
  }
  if (
    ["dashboard", "interviews"].includes(state.route)
    && state.user
    && state.role === "student"
    && !state.interviewsLoading
    && state.interviewsLoadedFor !== state.user.uid
  ) {
    void loadInterviewHistory(state.user);
  }
  if (
    placementRoutes.has(state.route)
    && state.user
    && !Object.prototype.hasOwnProperty.call(state.placement.cache, placementCacheKey(state.route))
    && !state.placement.errors[placementCacheKey(state.route)]
  ) {
    void loadPlacementScreen(state.route);
  }
}

function updateConnectionStatus() {
  document.querySelector("#connection-dot").classList.toggle("is-online", state.apiOnline);
  document.querySelector("#connection-label").textContent = API_CONFIGURATION_ERROR
    ? "API URL required"
    : state.apiOnline
      ? "API connected"
      : "API offline";
  document.querySelector("#connection-label").title = state.apiOnline
    ? "The API health endpoint is responding. Sign in to use connected learning features."
    : API_CONFIGURATION_ERROR || "The API health endpoint could not be reached.";
}

function setAvatarElement(element, photoUrl, initial) {
  if (!element) return;
  if (photoUrl) {
    element.classList.add("avatar-has-photo");
    element.innerHTML = `<img src="${escapeHTML(photoUrl)}" alt="" referrerpolicy="no-referrer">`;
  } else {
    element.classList.remove("avatar-has-photo");
    element.textContent = initial;
  }
}

function updateAccountUI() {
  const displayName = state.user?.displayName || state.user?.email || "Your account";
  const initial = displayName.slice(0, 1).toUpperCase();
  const photoUrl = safeHttpsUrl(state.user?.photoURL || "");
  document.querySelector("#user-name").textContent = displayName;
  document.querySelector("#user-role").textContent = state.role
    ? (state.user?.email || activeWorkspace().label)
    : state.user
      ? "Verifying access"
      : "Not signed in";
  setAvatarElement(document.querySelector("#user-avatar"), photoUrl, initial);
  setAvatarElement(document.querySelector(".top-avatar"), photoUrl, initial);
}

function toast(message, type = "info") {
  toastRegion.innerHTML = `<div class="toast toast-${type}" role="status"><span class="toast-mark">${type === "error" ? "!" : "✓"}</span><span>${escapeHTML(message)}</span></div>`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastRegion.innerHTML = ""; }, 4200);
}

function showDialog(title, message, actions = [{ label: "Got it", action: "close", primary: true }]) {
  document.querySelector("#dialog-title").textContent = title;
  document.querySelector("#dialog-message").textContent = message;
  const actionsElement = document.querySelector("#dialog-actions");
  actionsElement.innerHTML = actions.map((item) => `
    <button type="${item.type || "button"}" class="button ${item.primary ? "button-primary" : "button-secondary"}" data-dialog-action="${escapeHTML(item.action)}">${escapeHTML(item.label)}</button>
  `).join("");
  if (!dialog.open) dialog.showModal();
}

function authErrorMessage(error) {
  const msg = String(error?.message || "");
  if (/invalid login credentials/i.test(msg)) return "The email or password was not accepted.";
  if (/email not confirmed/i.test(msg)) return "Check your inbox and confirm your email address before signing in.";
  if (/user already registered/i.test(msg)) return "An account already exists for this email.";
  if (/password should be at least/i.test(msg)) return "Choose a stronger password with at least 8 characters.";
  if (/rate limit|too many requests/i.test(msg)) return "Too many attempts. Wait a little and try again.";
  if (/provider is not enabled/i.test(msg)) return "Google sign-in is not enabled yet in Supabase Authentication → Providers → Google.";
  if (/failed to fetch|network/i.test(msg)) return "Network unavailable. Check your connection and try again.";
  return msg || "The request could not be completed.";
}

function homeRouteForRole(role) {
  const route = workspaceHome[role];
  if (!route) throw new Error("Your account has no supported role.");
  return route;
}

function resetInterviewState() {
  state.interviewViewEpoch += 1;
  state.interviewHistoryEpoch += 1;
  interviewRecognition?.abort();
  interviewRecognition = null;
  state.interviews = [];
  state.interviewsError = null;
  state.interviewsLoading = false;
  state.interviewsLoadedFor = null;
  state.interviewSession = null;
  state.interviewSessionError = null;
  state.interviewSessionLoading = false;
  state.interviewStarting = false;
  state.interviewAnswerSubmitting = false;
  state.interviewReportLoading = false;
  state.interviewActionError = null;
  state.interviewAnswerText = "";
  state.interviewShowFeedback = false;
  state.interviewCategory = "technical";
  state.interviewDifficulty = "beginner";
  state.interviewQuestionCount = 5;
  state.interviewSpeechListening = false;
  state.interviewSpeechError = null;
  state.pendingInterviewDelete = null;
}

function initializeAuthenticatedSession(user) {
  if (state.user?.uid !== user.uid) {
    state.authEpoch += 1;
    if (dialog.open) dialog.close();
    resetInterviewState();
    state.user = user;
    state.careerRecommendations = [];
    state.careerRecommendationsError = null;
    state.careerRecommendationsLoading = false;
    state.careerRecommendationsLoadedFor = null;
    state.careerRecommendationSubmitting = false;
    state.placement.cache = {};
    state.placement.errors = {};
    state.placement.loading.clear();
    state.placement.filters = { search: "", departmentId: "", graduationYear: "" };
    state.placement.reportType = "readiness";
    state.placement.trainingEnrollmentProgramId = null;
    state.placement.trainingEnrollments = [];
    state.resumeCareerDomains = ["Software Development"];
    state.skillGapResult = null;
    state.skillGapError = null;
    state.skillGapLoading = false;
    state.currentSkillsText = "";
    state.roadmapFocusNotes = "";
    state.roadmaps = [];
    state.roadmapsError = null;
    state.roadmapsLoading = false;
    state.roadmapsLoadedFor = null;
    state.selectedRoadmapId = null;
    state.roadmapCatalog = [];
    state.roadmapCatalogError = null;
    state.roadmapCatalogLoading = false;
    state.roadmapCatalogLoadedFor = null;
    state.previewCatalogPathId = null;
    state.roadmapStartingPathId = null;
    state.pendingRoadmapDelete = null;
    state.roadmapCreating = false;
    state.roadmapUpdatingItem = null;
    state.roadmapRegenerating = false;
    state.courses = [];
    state.coursesError = null;
    state.coursesLoading = false;
    state.coursesLoadedFor = null;
    state.selectedCourseId = null;
    state.selectedCourseDetail = null;
    state.selectedCourseLoading = false;
    state.courseActionBusyId = null;
    state.courseReturnRoute = null;
    state.myLearning = null;
    state.myLearningError = null;
    state.myLearningLoading = false;
    state.myLearningLoadedFor = null;
    state.resumes = [];
    state.resumesError = null;
    state.resumesLoading = false;
    state.resumesLoadedFor = null;
    state.resumeAnalysis = null;
    state.resumeAnalysisLoadingId = null;
    state.resumeAnalysisError = null;
    state.pendingResumeDelete = null;
    state.privateFiles = [];
    state.privateFilesCategory = "all";
    state.privateFilesLoading = false;
    state.privateFilesError = null;
    state.privateFilesLoadedFor = null;
    state.privateFileUploading = false;
    state.pendingPrivateFileDelete = null;
    state.jobDescriptions = [];
    state.jobDescriptionsError = null;
    state.jobDescriptionsLoading = false;
    state.jobDescriptionsLoadedFor = null;
    state.selectedJobDescriptionId = null;
    state.jobAnalysis = null;
    state.jobAnalysisError = null;
    state.jobAnalysisLoading = false;
    state.pendingJobDescriptionDelete = null;
  }
  const epoch = state.authEpoch;
  const existingTask = sessionTasks.get(user.uid);
  if (existingTask?.epoch === epoch) return existingTask.promise;

  const task = (async () => {
    state.user = user;
    state.role = null;
    state.authReady = false;
    state.authError = null;
    render();
    try {
      const principal = await provisionAuthenticatedUser(user);
      if (state.authEpoch !== epoch || state.user?.uid !== user.uid) return;
      const workspace = roleWorkspace[principal.role];
      if (!workspace) throw new Error("Your account has no supported workspace role.");
      state.role = workspace;
      state.collegeId = principal.collegeId || null;
      state.authReady = true;
      state.authError = null;
      if (workspace === "student") {
        try {
          const profile = await getStudentProfile(user);
          if (state.authEpoch !== epoch || state.user?.uid !== user.uid) return;
          state.profile = profile;
        } catch (error) {
          if (state.authEpoch !== epoch || state.user?.uid !== user.uid) return;
          state.profile = null;
          console.error("Could not load the student profile:", error);
        }
      } else {
        state.profile = null;
      }
      if (state.route === "login" || state.route === "register") {
        state.route = homeRouteForRole(principal.role);
      } else if (!isPublicRoute(state.route) && !roleRoutes[workspace].has(state.route)) {
        state.route = homeRouteForRole(principal.role);
      }
      state.resumesLoadedFor = null;
      state.privateFilesLoadedFor = null;
      state.jobDescriptionsLoadedFor = null;
    } catch (error) {
      if (state.authEpoch !== epoch || state.user?.uid !== user.uid) return;
      state.role = null;
      state.authReady = true;
      state.authError = authErrorMessage(error);
      if (!isPublicRoute(state.route)) state.route = "login";
      console.error("Could not verify the authenticated Supabase account:", error);
    }
    if (state.authEpoch === epoch && state.user?.uid === user.uid) render();
  })();
  const trackedTask = task.finally(() => {
    if (sessionTasks.get(user.uid)?.promise === trackedTask) {
      sessionTasks.delete(user.uid);
    }
  });
  sessionTasks.set(user.uid, { epoch, promise: trackedTask });
  return trackedTask;
}

function handleAuthStateChange(user) {
  if (user) {
    void initializeAuthenticatedSession(user);
    return;
  }
  if (state.user) state.authEpoch += 1;
  if (dialog.open) dialog.close();
  resetInterviewState();
  state.user = null;
  state.role = null;
  state.profile = null;
  state.careerRecommendations = [];
  state.careerRecommendationsError = null;
  state.careerRecommendationsLoading = false;
  state.careerRecommendationsLoadedFor = null;
  state.careerRecommendationSubmitting = false;
  state.resumes = [];
  state.resumesError = null;
  state.resumesLoading = false;
  state.resumesLoadedFor = null;
  state.resumeAnalysis = null;
  state.resumeAnalysisLoadingId = null;
  state.resumeAnalysisError = null;
  state.pendingResumeDelete = null;
  state.resumeCareerDomains = ["Software Development"];
  state.privateFiles = [];
  state.privateFilesCategory = "all";
  state.privateFilesLoading = false;
  state.privateFilesError = null;
  state.privateFilesLoadedFor = null;
  state.privateFileUploading = false;
  state.pendingPrivateFileDelete = null;
  state.jobDescriptions = [];
  state.jobDescriptionsError = null;
  state.jobDescriptionsLoading = false;
  state.jobDescriptionsLoadedFor = null;
  state.selectedJobDescriptionId = null;
  state.jobAnalysis = null;
  state.jobAnalysisError = null;
  state.jobAnalysisLoading = false;
  state.pendingJobDescriptionDelete = null;
  state.skillGapResult = null;
  state.skillGapError = null;
  state.skillGapLoading = false;
  state.currentSkillsText = "";
  state.roadmapFocusNotes = "";
  state.roadmaps = [];
  state.roadmapsError = null;
  state.roadmapsLoading = false;
  state.roadmapsLoadedFor = null;
  state.selectedRoadmapId = null;
  state.roadmapCatalog = [];
  state.roadmapCatalogError = null;
  state.roadmapCatalogLoading = false;
  state.roadmapCatalogLoadedFor = null;
  state.previewCatalogPathId = null;
  state.roadmapStartingPathId = null;
  state.pendingRoadmapDelete = null;
  state.roadmapCreating = false;
  state.roadmapUpdatingItem = null;
  state.roadmapRegenerating = false;
  state.courses = [];
  state.coursesError = null;
  state.coursesLoading = false;
  state.coursesLoadedFor = null;
  state.selectedCourseId = null;
  state.selectedCourseDetail = null;
  state.selectedCourseLoading = false;
  state.courseActionBusyId = null;
  state.courseReturnRoute = null;
  state.myLearning = null;
  state.myLearningError = null;
  state.myLearningLoading = false;
  state.myLearningLoadedFor = null;
  state.authReady = true;
  state.authError = null;
  if (!isPublicRoute(state.route)) state.route = "login";
  render();
}

async function loadResumeRecords(user) {
  const authEpoch = state.authEpoch;
  state.resumesLoading = true;
  state.resumesError = null;
  state.resumesLoadedFor = user.uid;
  const list = document.querySelector("#resume-list");
  if (list) list.innerHTML = resumeListMarkup();
  try {
    const resumes = await listOwnResumes(user);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.resumes = resumes;
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.resumesError = error.message || "Could not load your private resumes.";
    console.error("Could not load private resume metadata:", error);
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.resumesLoading = false;
      if (["resume", "job-matching"].includes(state.route)) render();
    }
  }
}

async function loadPrivateFiles(user) {
  const authEpoch = state.authEpoch;
  state.privateFilesLoading = true;
  state.privateFilesError = null;
  state.privateFilesLoadedFor = user.uid;
  try {
    const response = await listPrivateFiles(user, { limit: 100 });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.privateFiles = Array.isArray(response?.items) ? response.items : [];
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.privateFilesError = error.message || "Could not load your private files.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.privateFilesLoading = false;
      if (state.route === "resume") render();
    }
  }
}

async function loadJobDescriptionHistory(user) {
  const authEpoch = state.authEpoch;
  state.jobDescriptionsLoading = true;
  state.jobDescriptionsError = null;
  state.jobDescriptionsLoadedFor = user.uid;
  render();
  try {
    const response = await listJobDescriptions(user);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.jobDescriptions = response.items;
    if (!state.jobDescriptions.some((item) => item.analysis_id === state.selectedJobDescriptionId)) {
      state.selectedJobDescriptionId = state.jobDescriptions[0]?.analysis_id || null;
    }
    if (!state.jobAnalysis && state.selectedJobDescriptionId) {
      state.jobAnalysis = state.jobDescriptions.find(
        (item) => item.analysis_id === state.selectedJobDescriptionId
      ) || null;
    }
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.jobDescriptionsError = error.message || "Could not load saved job descriptions.";
    console.error("Could not load private job-description history:", error);
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.jobDescriptionsLoading = false;
      if (state.route === "job-matching") render();
    }
  }
}

async function loadInterviewHistory(user) {
  const authEpoch = state.authEpoch;
  const historyEpoch = state.interviewHistoryEpoch;
  state.interviewsLoading = true;
  state.interviewsError = null;
  state.interviewsLoadedFor = user.uid;
  render();
  try {
    const response = await listInterviews(user);
    if (
      state.user?.uid !== user.uid
      || state.authEpoch !== authEpoch
      || state.interviewHistoryEpoch !== historyEpoch
    ) return;
    state.interviews = response.items;
  } catch (error) {
    if (
      state.user?.uid !== user.uid
      || state.authEpoch !== authEpoch
      || state.interviewHistoryEpoch !== historyEpoch
    ) return;
    state.interviewsError = error.message || "Could not load interview history.";
    console.error("Could not load private interview history:", error);
  } finally {
    if (
      state.user?.uid === user.uid
      && state.authEpoch === authEpoch
      && state.interviewHistoryEpoch === historyEpoch
    ) {
      state.interviewsLoading = false;
      if (["dashboard", "interviews"].includes(state.route)) render();
    }
  }
}

function updateInterviewHistory(session) {
  state.interviewHistoryEpoch += 1;
  state.interviewsLoading = false;
  if (state.user) state.interviewsLoadedFor = state.user.uid;
  const historyItem = {
    interview_id: session.interview_id,
    category: session.category,
    difficulty: session.difficulty,
    question_count: session.question_count,
    answered_count: session.answered_count,
    status: session.status,
    overall_score: session.report?.overall_score ?? null,
    created_at: session.created_at,
    updated_at: session.updated_at
  };
  state.interviews = [
    historyItem,
    ...state.interviews.filter((item) => item.interview_id !== session.interview_id)
  ];
}

async function handleInterviewStart(form) {
  if (!form.reportValidity()) return;
  const user = state.user;
  if (!user || state.role !== "student") {
    toast("Sign in as a student before starting an interview.", "error");
    return;
  }
  const formData = new FormData(form);
  const questionCount = Number(formData.get("question_count"));
  const request = {
    category: String(formData.get("category")),
    difficulty: String(formData.get("difficulty")),
    question_count: questionCount
  };
  if (!Number.isInteger(questionCount) || questionCount < 3 || questionCount > 10) {
    toast("Choose between three and ten questions.", "error");
    return;
  }
  const authEpoch = state.authEpoch;
  const viewEpoch = ++state.interviewViewEpoch;
  state.interviewCategory = request.category;
  state.interviewDifficulty = request.difficulty;
  state.interviewQuestionCount = questionCount;
  state.interviewStarting = true;
  state.interviewActionError = null;
  state.interviewSessionError = null;
  render();
  try {
    const session = await createInterview(user, request);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewSession = session;
    state.interviewShowFeedback = false;
    state.interviewAnswerText = "";
    updateInterviewHistory(session);
    toast("Your private interview session is ready.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewActionError = error.message || "Could not start the interview.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch && state.interviewViewEpoch === viewEpoch) {
      state.interviewStarting = false;
      render();
    }
  }
}

async function handleInterviewAnswer(form) {
  if (!form.reportValidity()) return;
  const user = state.user;
  const session = state.interviewSession;
  if (!user || state.role !== "student" || !session) {
    toast("Open a valid interview session before submitting an answer.", "error");
    return;
  }
  const question = session.questions[session.answered_count];
  if (!question) {
    toast("There is no unanswered question in this session.", "error");
    return;
  }
  const answer = String(new FormData(form).get("answer") || "").trim();
  if (!answer) {
    toast("Enter an answer before submitting.", "error");
    return;
  }
  const authEpoch = state.authEpoch;
  const viewEpoch = state.interviewViewEpoch;
  state.interviewAnswerText = answer;
  state.interviewAnswerSubmitting = true;
  state.interviewActionError = null;
  state.interviewSpeechError = null;
  interviewRecognition?.abort();
  interviewRecognition = null;
  state.interviewSpeechListening = false;
  render();
  try {
    const updatedSession = await submitInterviewAnswer(user, session.interview_id, {
      question_id: question.question_id,
      answer
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewSession = updatedSession;
    state.interviewShowFeedback = true;
    state.interviewAnswerText = "";
    updateInterviewHistory(updatedSession);
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewActionError = error.message || "Could not submit your answer.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch && state.interviewViewEpoch === viewEpoch) {
      state.interviewAnswerSubmitting = false;
      render();
    }
  }
}

async function handleInterviewCompletion() {
  const user = state.user;
  const session = state.interviewSession;
  if (!user || state.role !== "student" || !session) {
    toast("Open a valid interview session before requesting its report.", "error");
    return;
  }
  const authEpoch = state.authEpoch;
  const viewEpoch = state.interviewViewEpoch;
  state.interviewReportLoading = true;
  state.interviewActionError = null;
  render();
  try {
    const completed = await completeInterview(user, session.interview_id);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewSession = completed;
    state.interviewShowFeedback = false;
    updateInterviewHistory(completed);
    toast("Your final practice report is ready.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewActionError = error.message || "Could not generate the final report.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch && state.interviewViewEpoch === viewEpoch) {
      state.interviewReportLoading = false;
      render();
    }
  }
}

async function openInterviewSession(interviewId) {
  const user = state.user;
  if (!user || state.role !== "student") return;
  const authEpoch = state.authEpoch;
  const viewEpoch = ++state.interviewViewEpoch;
  interviewRecognition?.abort();
  interviewRecognition = null;
  state.interviewSpeechListening = false;
  state.interviewSpeechError = null;
  state.interviewSessionLoading = true;
  state.interviewStarting = false;
  state.interviewAnswerSubmitting = false;
  state.interviewReportLoading = false;
  state.interviewSessionError = null;
  state.interviewSession = null;
  state.interviewActionError = null;
  state.interviewAnswerText = "";
  render();
  try {
    const session = await getInterview(user, interviewId);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewSession = session;
    state.interviewShowFeedback = (
      session.status === "in_progress" && session.answered_count > 0
    );
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch || state.interviewViewEpoch !== viewEpoch) return;
    state.interviewSessionError = error.message || "Could not open this interview session.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch && state.interviewViewEpoch === viewEpoch) {
      state.interviewSessionLoading = false;
      render();
    }
  }
}

function toggleInterviewSpeechInput() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    state.interviewSpeechError = "Speech-to-text is not supported in this browser.";
    render();
    return;
  }
  if (interviewRecognition && state.interviewSpeechListening) {
    interviewRecognition.stop();
    return;
  }
  const recognition = new Recognition();
  interviewRecognition = recognition;
  recognition.lang = navigator.language || "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    if (interviewRecognition !== recognition) return;
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) {
      state.interviewAnswerText = [state.interviewAnswerText, transcript]
        .filter(Boolean)
        .join(" ")
        .slice(0, 6000);
    }
  };
  recognition.onerror = (event) => {
    if (interviewRecognition !== recognition) return;
    state.interviewSpeechError = event.error === "not-allowed"
      ? "Microphone permission was denied. You can type your answer instead."
      : `Speech recognition failed (${event.error}). You can type your answer instead.`;
  };
  recognition.onend = () => {
    if (interviewRecognition !== recognition) return;
    interviewRecognition = null;
    state.interviewSpeechListening = false;
    render();
  };
  state.interviewSpeechError = null;
  state.interviewSpeechListening = true;
  render();
  try {
    recognition.start();
  } catch (error) {
    interviewRecognition = null;
    state.interviewSpeechListening = false;
    state.interviewSpeechError = error.message || "Speech recognition could not be started.";
    render();
  }
}

function parseCurrentSkills(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > 100) {
    throw new Error("Enter no more than 100 skills.");
  }
  const skills = lines.map((line) => {
    const separator = line.lastIndexOf(":");
    if (separator < 1) {
      throw new Error(`Add a proficiency after “${line}”, for example: Python: intermediate.`);
    }
    const skill = line.slice(0, separator).trim();
    const proficiency = line.slice(separator + 1).trim().toLowerCase();
    if (skill.length < 2 || skill.length > 100) {
      throw new Error("Skill names must be between 2 and 100 characters.");
    }
    if (!["beginner", "intermediate", "advanced"].includes(proficiency)) {
      throw new Error(`Use beginner, intermediate, or advanced proficiency for “${skill}”.`);
    }
    return { skill, proficiency };
  });
  const normalized = skills.map((item) => item.skill.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  if (new Set(normalized).size !== normalized.length) {
    throw new Error("Remove duplicate skills before continuing.");
  }
  return skills;
}

function parseRecommendationList(value, fieldName, maximumItems) {
  const items = splitList(value);
  if (items.length > maximumItems) {
    throw new Error(`Enter no more than ${maximumItems} ${fieldName}.`);
  }
  if (items.some((item) => item.length > 500)) {
    throw new Error(`Each ${fieldName} entry must be no longer than 500 characters.`);
  }
  return items;
}

function careerRecommendationRequestFromForm(form) {
  const data = new FormData(form);
  const preferredDomains = parseRecommendationList(
    data.get("preferred_domains"),
    "preferred domains",
    careerDomains.length
  );
  const domainsByName = new Map(careerDomains.map((domain) => [domain.toLowerCase(), domain]));
  const normalizedDomains = preferredDomains.map((domain) => domainsByName.get(domain.toLowerCase()));
  if (normalizedDomains.some((domain) => !domain)) {
    throw new Error("Choose preferred domains using the career names shown in the domain catalogue.");
  }
  const graduationYear = Number(data.get("graduation_year"));
  if (!Number.isInteger(graduationYear)) {
    throw new Error("Enter a valid graduation year.");
  }
  return {
    degree: String(data.get("degree") || "").trim(),
    department: String(data.get("department") || "").trim(),
    graduation_year: graduationYear,
    technical_skills: parseRecommendationList(data.get("technical_skills"), "technical skills", 50),
    programming_languages: parseRecommendationList(data.get("programming_languages"), "programming languages", 30),
    interests: parseRecommendationList(data.get("interests"), "interests", 30),
    preferred_domains: normalizedDomains,
    experience: String(data.get("experience") || "").trim(),
    projects: parseRecommendationList(data.get("projects"), "projects", 20),
    certifications: parseRecommendationList(data.get("certifications"), "certifications", 30),
    career_goals: parseRecommendationList(data.get("career_goals"), "career goals", 10)
  };
}

async function loadCareerRecommendations(user) {
  const authEpoch = state.authEpoch;
  state.careerRecommendationsLoading = true;
  state.careerRecommendationsError = null;
  state.careerRecommendationsLoadedFor = user.uid;
  render();
  try {
    const response = await listCareerRecommendations(user);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.careerRecommendations = response.items;
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.careerRecommendationsError = error.message || "Could not load saved career recommendations.";
    console.error("Could not load private career recommendations:", error);
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.careerRecommendationsLoading = false;
      if (["career-advisor", "dashboard"].includes(state.route)) render();
    }
  }
}

async function handleCareerRecommendationSubmit(form) {
  if (!form.reportValidity() || !state.user || state.role !== "student") return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  const feedback = form.querySelector("[data-career-recommendation-feedback]");
  const button = form.querySelector('[type="submit"]');
  const originalButtonMarkup = button.innerHTML;
  let request;
  try {
    request = careerRecommendationRequestFromForm(form);
  } catch (error) {
    feedback.textContent = error.message;
    feedback.classList.add("feedback-error");
    return;
  }
  state.careerRecommendationSubmitting = true;
  state.careerRecommendationsError = null;
  button.disabled = true;
  button.textContent = "Generating…";
  feedback.textContent = "";
  feedback.classList.remove("feedback-error");
  try {
    const result = await createCareerRecommendation(user, request);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.careerRecommendations = [
      result,
      ...state.careerRecommendations.filter((item) => item.recommendation_id !== result.recommendation_id)
    ];
    state.careerRecommendationsLoadedFor = user.uid;
    state.careerRecommendationsError = null;
    state.careerRecommendationSubmitting = false;
    render();
    toast("Career recommendations were generated and saved.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.careerRecommendationsError = error.message || "Could not generate career recommendations.";
    feedback.textContent = state.careerRecommendationsError;
    feedback.classList.add("feedback-error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.careerRecommendationSubmitting = false;
    }
    if (form.isConnected) {
      button.disabled = false;
      button.innerHTML = originalButtonMarkup;
    }
  }
}

async function loadRoadmaps(user) {
  state.roadmapsLoading = true;
  state.roadmapsError = null;
  state.roadmapsLoadedFor = user.uid;
  render();
  try {
    const response = await listRoadmaps(user, 50, "all");
    if (state.user?.uid !== user.uid) return;
    state.roadmaps = response.items || [];
    if (!state.roadmaps.some((item) => item.roadmap_id === state.selectedRoadmapId)) {
      state.selectedRoadmapId = state.roadmaps[0]?.roadmap_id || null;
    }
  } catch (error) {
    if (state.user?.uid !== user.uid) return;
    state.roadmapsError = error.message || "Could not load your saved roadmaps.";
    console.error("Could not load private roadmaps:", error);
  } finally {
    if (state.user?.uid === user.uid) {
      state.roadmapsLoading = false;
      if (["dashboard", "roadmap", "progress"].includes(state.route)) render();
    }
  }
}

async function loadRoadmapCatalog(user) {
  state.roadmapCatalogLoading = true;
  state.roadmapCatalogError = null;
  state.roadmapCatalogLoadedFor = user.uid;
  render();
  try {
    const response = await listRoadmapCatalog(user);
    if (state.user?.uid !== user.uid) return;
    state.roadmapCatalog = response.items || [];
    if (response.filters) state.roadmapCatalogMeta = response.filters;
  } catch (error) {
    if (state.user?.uid !== user.uid) return;
    state.roadmapCatalogError = error.message || "Could not load curated learning paths.";
  } finally {
    if (state.user?.uid === user.uid) {
      state.roadmapCatalogLoading = false;
      if (state.route === "roadmap") render();
    }
  }
}

async function loadCourses(user) {
  state.coursesLoading = true;
  state.coursesError = null;
  state.coursesLoadedFor = user.uid;
  render();
  try {
    const response = await listCourses(user);
    if (state.user?.uid !== user.uid) return;
    state.courses = response.items || [];
    if (response.filters) state.coursesMeta = response.filters;
  } catch (error) {
    if (state.user?.uid !== user.uid) return;
    state.coursesError = error.message || "Could not load verified courses.";
  } finally {
    if (state.user?.uid === user.uid) {
      state.coursesLoading = false;
      if (state.route === "courses") render();
    }
  }
}

async function loadMyLearning(user) {
  state.myLearningLoading = true;
  state.myLearningError = null;
  state.myLearningLoadedFor = user.uid;
  render();
  try {
    const response = await getMyLearning(user);
    if (state.user?.uid !== user.uid) return;
    state.myLearning = response;
  } catch (error) {
    if (state.user?.uid !== user.uid) return;
    state.myLearningError = error.message || "Could not load your My Learning summary.";
  } finally {
    if (state.user?.uid === user.uid) {
      state.myLearningLoading = false;
      if (state.route === "dashboard") render();
    }
  }
}

async function openCourseDetail(courseId, returnRoute = null) {
  if (!state.user || !courseId) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  state.selectedCourseId = courseId;
  state.selectedCourseLoading = true;
  if (returnRoute) state.courseReturnRoute = returnRoute;
  if (state.route !== "courses") {
    navigate("courses");
  } else {
    render();
  }
  try {
    const detail = await getCourse(user, courseId);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.selectedCourseDetail = detail;
    state.myLearningLoadedFor = null;
    if (state.courses.length) {
      state.courses = state.courses.map((item) => (
        item.course_id === detail.course_id ? { ...item, user_state: detail.user_state } : item
      ));
    }
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    toast(error.message || "Could not load course details.", "error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.selectedCourseLoading = false;
      if (state.route === "courses") render();
    }
  }
}

async function handleStartPredefinedRoadmap(pathId) {
  if (!state.user || !pathId) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  state.roadmapStartingPathId = pathId;
  render();
  try {
    const roadmap = await createRoadmap(user, {
      mode: "predefined",
      path_id: pathId,
      duration: "90_days",
      study_hours_per_week: state.weeklyStudyHours || 8
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.roadmaps = [roadmap, ...state.roadmaps.filter((item) => item.roadmap_id !== roadmap.roadmap_id)];
    state.selectedRoadmapId = roadmap.roadmap_id;
    state.roadmapTab = "my-roadmaps";
    state.previewCatalogPathId = null;
    state.roadmapsLoadedFor = user.uid;
    state.myLearningLoadedFor = null;
    toast(`Started the ${roadmap.career_path} roadmap.`, "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    toast(error.message || "Could not start this learning path.", "error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.roadmapStartingPathId = null;
      render();
    }
  }
}

async function handleCourseSaveToggle(courseId, currentlySaved) {
  if (!state.user || !courseId) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  state.courseActionBusyId = courseId;
  render();
  try {
    const res = currentlySaved ? await unsaveCourse(user, courseId) : await saveCourse(user, courseId);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.courses = state.courses.map((c) => (
      c.course_id === courseId ? { ...c, user_state: { ...(c.user_state || {}), ...res.user_state } } : c
    ));
    if (state.selectedCourseDetail?.course_id === courseId) {
      state.selectedCourseDetail = {
        ...state.selectedCourseDetail,
        user_state: { ...(state.selectedCourseDetail.user_state || {}), ...res.user_state }
      };
    }
    state.myLearningLoadedFor = null;
    toast(currentlySaved ? "Removed from saved courses." : "Course saved to My Learning.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    toast(error.message || "Could not update saved course.", "error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.courseActionBusyId = null;
      render();
    }
  }
}

async function handleCourseProgressAction(courseId, status) {
  if (!state.user || !courseId) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  state.courseActionBusyId = courseId;
  render();
  try {
    const res = await updateCourseProgress(user, courseId, {
      status,
      linked_roadmap_id: state.selectedRoadmapId || undefined
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.courses = state.courses.map((c) => (
      c.course_id === courseId ? { ...c, user_state: { ...(c.user_state || {}), ...res.user_state } } : c
    ));
    if (state.selectedCourseDetail?.course_id === courseId) {
      state.selectedCourseDetail = {
        ...state.selectedCourseDetail,
        user_state: { ...(state.selectedCourseDetail.user_state || {}), ...res.user_state }
      };
    }
    state.myLearningLoadedFor = null;
    if (res.synced_roadmap_ids?.length) {
      state.roadmapsLoadedFor = null;
    }
    toast(status === "completed" ? "Course marked completed and synced with your learning progress." : "Course started and added to your learning tracker.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    toast(error.message || "Could not update course progress.", "error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.courseActionBusyId = null;
      render();
    }
  }
}

async function handleRoadmapStatusChange(roadmapId, status) {
  if (!state.user || !roadmapId) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  try {
    const updated = status === "archived"
      ? await archiveRoadmap(user, roadmapId)
      : await updateRoadmapStatus(user, roadmapId, status);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    replaceRoadmap(updated);
    state.myLearningLoadedFor = null;
    render();
    toast(status === "archived" ? "Roadmap archived." : "Roadmap restored to active.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    toast(error.message || "Could not update roadmap status.", "error");
  }
}

async function handleSkillGapSubmit(form) {
  if (!form.reportValidity() || !state.user) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  const data = new FormData(form);
  const feedback = form.querySelector("[data-skill-gap-feedback]");
  const button = form.querySelector('[type="submit"]');
  const originalButtonMarkup = button.innerHTML;
  state.skillGapCareer = String(data.get("career_domain"));
  state.roadmapCareer = state.skillGapCareer;
  state.currentSkillsText = String(data.get("current_skills") || "");
  state.skillGapError = null;
  let currentSkills;
  try {
    currentSkills = parseCurrentSkills(state.currentSkillsText);
  } catch (error) {
    state.skillGapError = error.message;
    feedback.textContent = error.message;
    feedback.classList.add("feedback-error");
    return;
  }
  state.skillGapLoading = true;
  button.disabled = true;
  button.textContent = "Analyzing…";
  feedback.textContent = "";
  feedback.classList.remove("feedback-error");
  try {
    const result = await analyzeSkillGap(user, {
      career_domain: state.skillGapCareer,
      current_skills: currentSkills
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.skillGapResult = result;
    state.skillGapLoading = false;
    render();
    toast("Skill gap analysis is ready.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.skillGapError = error.message || "Could not analyze your skills.";
    feedback.textContent = state.skillGapError;
    feedback.classList.add("feedback-error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.skillGapLoading = false;
    }
    if (form.isConnected) {
      button.disabled = false;
      button.innerHTML = originalButtonMarkup;
    }
  }
}

async function handleRoadmapSubmit(form) {
  if (!form.reportValidity() || !state.user) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  const data = new FormData(form);
  const feedback = form.querySelector("[data-roadmap-feedback]");
  const button = form.querySelector('[type="submit"]');
  const originalButtonMarkup = button.innerHTML;
  state.roadmapCareer = String(data.get("career_domain") || state.roadmapCareer);
  state.roadmapTargetJob = String(data.get("target_job") || "").trim();
  state.roadmapEducation = String(data.get("education") || "").trim();
  state.roadmapExperience = String(data.get("experience") || "").trim();
  state.roadmapInterests = String(data.get("career_interests") || "").trim();
  state.roadmapDuration = String(data.get("duration"));
  state.customDurationDays = Number(data.get("custom_duration_days") || state.customDurationDays);
  state.weeklyStudyHours = Number(data.get("study_hours_per_week"));
  state.currentSkillsText = String(data.get("current_skills") || "");
  state.roadmapFocusNotes = String(data.get("focus_notes") || "");
  let currentSkills;
  try {
    currentSkills = parseCurrentSkills(state.currentSkillsText);
  } catch (error) {
    feedback.textContent = error.message;
    feedback.classList.add("feedback-error");
    return;
  }
  const request = {
    mode: "ai",
    target_job: state.roadmapTargetJob || state.roadmapCareer,
    career_domain: state.roadmapCareer,
    education: state.roadmapEducation,
    experience: state.roadmapExperience,
    career_interests: state.roadmapInterests,
    duration: state.roadmapDuration,
    current_skills: currentSkills,
    study_hours_per_week: state.weeklyStudyHours,
    focus_notes: state.roadmapFocusNotes
  };
  if (state.roadmapDuration === "custom") {
    request.custom_duration_days = state.customDurationDays;
  }
  state.roadmapCreating = true;
  button.disabled = true;
  button.textContent = "Generating roadmap…";
  feedback.textContent = "";
  feedback.classList.remove("feedback-error");
  try {
    const roadmap = await createRoadmap(user, request);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.roadmaps = [roadmap, ...state.roadmaps.filter(
      (item) => item.roadmap_id !== roadmap.roadmap_id
    )];
    state.selectedRoadmapId = roadmap.roadmap_id;
    state.roadmapTab = "my-roadmaps";
    state.roadmapsError = null;
    state.roadmapsLoadedFor = state.user.uid;
    state.myLearningLoadedFor = null;
    state.roadmapCreating = false;
    render();
    toast(
      roadmap.generation_source === "gemini"
        ? "AI roadmap generated with Gemini and saved."
        : "Structured fallback roadmap generated and saved.",
      "success"
    );
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    feedback.textContent = error.message || "Could not generate your roadmap.";
    feedback.classList.add("feedback-error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.roadmapCreating = false;
    }
    if (form.isConnected) {
      button.disabled = false;
      button.innerHTML = originalButtonMarkup;
    }
  }
}

async function handleRoadmapRegenerate(form) {
  if (!form.reportValidity() || !state.user) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  const roadmapId = form.dataset.roadmapId;
  const feedback = form.querySelector("[data-regenerate-feedback]");
  const button = form.querySelector('[type="submit"]');
  const originalButtonMarkup = button.innerHTML;
  state.roadmapFocusNotes = String(new FormData(form).get("focus_notes") || "");
  state.roadmapRegenerating = true;
  button.disabled = true;
  button.textContent = "Regenerating…";
  feedback.textContent = "";
  feedback.classList.remove("feedback-error");
  try {
    const roadmap = await regenerateRoadmap(user, roadmapId, {
      focus_notes: state.roadmapFocusNotes
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.roadmaps = [
      roadmap,
      ...state.roadmaps.filter((item) => item.roadmap_id !== roadmap.roadmap_id)
        .map((item) => item.roadmap_id === roadmapId
          ? { ...item, status: "superseded", updated_at: roadmap.generated_at }
          : item)
    ];
    state.selectedRoadmapId = roadmap.roadmap_id;
    state.roadmapRegenerating = false;
    render();
    toast("A revised roadmap was generated.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    feedback.textContent = error.message || "Could not regenerate your roadmap.";
    feedback.classList.add("feedback-error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.roadmapRegenerating = false;
    }
    if (form.isConnected) {
      button.disabled = false;
      button.innerHTML = originalButtonMarkup;
    }
  }
}

function replaceRoadmap(roadmap) {
  state.roadmaps = state.roadmaps.map((item) => (
    item.roadmap_id === roadmap.roadmap_id ? roadmap : item
  ));
}

async function handleRoadmapProgress(actionButton) {
  if (!state.user) return;
  const user = state.user;
  const authEpoch = state.authEpoch;
  const roadmap = state.roadmaps.find(
    (item) => item.roadmap_id === state.selectedRoadmapId
  );
  if (!roadmap) return;
  const itemId = actionButton.dataset.itemId;
  state.roadmapUpdatingItem = itemId;
  render();
  try {
    const updated = await updateRoadmapProgress(user, roadmap.roadmap_id, {
      item_type: actionButton.dataset.itemType,
      item_id: itemId,
      completed: actionButton.dataset.completed !== "true"
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    replaceRoadmap(updated);
    state.myLearningLoadedFor = null;
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    toast(error.message || "Could not update roadmap progress.", "error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.roadmapUpdatingItem = null;
      if (["roadmap", "progress"].includes(state.route)) render();
    }
    if (actionButton.isConnected) actionButton.disabled = false;
  }
}

async function handleAuthSubmit(form) {
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const feedback = form.querySelector("[data-feedback]");
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  feedback.textContent = "";
  try {
    if (state.route === "register") {
      if (data.get("password") !== data.get("confirm")) {
        form.querySelector("#auth-confirm").setCustomValidity("Passwords do not match.");
        form.querySelector("#auth-confirm").reportValidity();
        form.querySelector("#auth-confirm").setCustomValidity("");
        return;
      }
      const result = await registerAccount(
        String(data.get("email")).trim(),
        String(data.get("password")),
        String(data.get("name")).trim()
      );
      if (result.needsEmailVerification || !result.user) {
        feedback.textContent = "Account created. Check your inbox to verify your email, then sign in.";
        feedback.classList.remove("feedback-error");
        toast("Check your email to confirm your new account.", "success");
        form.reset();
        return;
      }
      await initializeAuthenticatedSession(result.user);
      toast("Your account was created.", "success");
    } else {
      const result = await signIn(String(data.get("email")).trim(), String(data.get("password")));
      await initializeAuthenticatedSession(result.user);
      toast("You are signed in.", "success");
    }
    if (state.role) navigate(homeRouteForRole(state.role));
    else feedback.textContent = state.authError || "Your workspace could not be verified.";
  } catch (error) {
    feedback.textContent = authErrorMessage(error);
    feedback.classList.add("feedback-error");
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
  }
}

async function handlePasswordRecoverySubmit(form) {
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const password = String(data.get("password") || "");
  const confirm = String(data.get("confirm") || "");
  const feedback = form.querySelector("[data-feedback]");
  const submitButton = form.querySelector('[type="submit"]');
  if (password !== confirm) {
    form.querySelector("#recovery-confirm").setCustomValidity("Passwords do not match.");
    form.querySelector("#recovery-confirm").reportValidity();
    form.querySelector("#recovery-confirm").setCustomValidity("");
    return;
  }
  submitButton.disabled = true;
  feedback.textContent = "";
  try {
    await updateAccountPassword(password);
    state.passwordRecoveryMode = false;
    toast("Your password has been updated.", "success");
    navigate(state.role ? homeRouteForRole(state.role) : "login");
  } catch (error) {
    feedback.textContent = authErrorMessage(error);
    feedback.classList.add("feedback-error");
  } finally {
    submitButton.disabled = false;
  }
}

async function handleProfileSave(form) {
  if (!form.reportValidity()) return;
  if (!state.user) {
    toast("Sign in before saving your profile.", "error");
    navigate("login");
    return;
  }
  const data = new FormData(form);
  const feedback = form.querySelector("[data-feedback]");
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const profile = {
      fullName: String(data.get("fullName")).trim(),
      college: String(data.get("college")).trim(),
      degree: String(data.get("degree")).trim(),
      department: String(data.get("department")).trim(),
      graduationYear: Number(data.get("graduationYear")),
      studyYear: String(data.get("studyYear")),
      interests: String(data.get("interests") || "").trim()
    };
    await updateAccountProfile(state.user, profile.fullName);
    await saveStudentProfile(state.user, profile);
    state.profile = profile;
    toast("Your profile was saved to your account.", "success");
    navigate(homeRouteForRole(state.role));
  } catch (error) {
    feedback.textContent = authErrorMessage(error);
    feedback.classList.add("feedback-error");
  } finally {
    button.disabled = false;
  }
}

async function handleResumeUpload(form) {
  if (!form.reportValidity()) return;
  const file = form.querySelector("#resume-file").files[0];
  const button = form.querySelector('[type="submit"]');
  const feedback = form.querySelector("[data-feedback]");
  const user = state.user;
  if (!user || state.role !== "student") {
    toast("Sign in as a student before uploading a resume.", "error");
    return;
  }
  const authEpoch = state.authEpoch;
  button.disabled = true;
  button.classList.add("is-loading");
  feedback.textContent = "";
  feedback.classList.remove("feedback-error");
  try {
    const resume = await uploadResumeToApi(user, file);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.resumes = await listOwnResumes(user);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.resumesLoadedFor = user.uid;
    feedback.textContent = "Resume uploaded and stored privately. Select Analyze to review it.";
    form.reset();
    render();
    toast(`${resume.original_name || resume.originalName || file.name} was uploaded to your private account.`, "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    feedback.textContent = error.message || "Resume upload failed.";
    feedback.classList.add("feedback-error");
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      button.disabled = false;
      button.classList.remove("is-loading");
    }
  }
}

async function handleResumeAnalysis(resumeId) {
  const user = state.user;
  if (!user || state.role !== "student") {
    toast("Sign in as a student before analyzing a resume.", "error");
    return;
  }
  const resume = state.resumes.find((item) => item.id === resumeId);
  if (!resume) {
    toast("That resume is no longer in your account.", "error");
    return;
  }
  const careerDomains = [...document.querySelectorAll('input[name="resume-career-domain"]:checked')]
    .map((input) => input.value);
  if (careerDomains.length < 1 || careerDomains.length > 5) {
    toast("Choose between one and five career roles before analysis.", "error");
    return;
  }
  const authEpoch = state.authEpoch;
  state.resumeAnalysisLoadingId = resumeId;
  state.resumeAnalysisError = null;
  render();
  try {
    const analysis = await analyzeResume(user, resumeId, careerDomains);
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.resumeAnalysis = analysis;
    state.resumes = state.resumes.map((item) => (
      item.id === resumeId ? { ...item, analysis } : item
    ));
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.resumeAnalysisError = error.message || "Resume analysis failed.";
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.resumeAnalysisLoadingId = null;
      render();
    }
  }
}

async function handleJobDescriptionSubmit(form) {
  if (!form.reportValidity()) return;
  const user = state.user;
  if (!user || state.role !== "student") {
    toast("Sign in as a student before analyzing a job description.", "error");
    return;
  }
  const formData = new FormData(form);
  const description = String(formData.get("description") || "").trim();
  const resumeId = String(formData.get("resume_id") || "").trim() || null;
  const button = form.querySelector('[type="submit"]');
  const feedback = form.querySelector("[data-job-feedback]");
  const authEpoch = state.authEpoch;
  state.jobAnalysisLoading = true;
  state.jobAnalysisError = null;
  feedback.textContent = "";
  feedback.classList.remove("feedback-error");
  button.disabled = true;
  button.textContent = "Analyzing…";
  try {
    const analysis = await analyzeJobDescription(user, { description, resume_id: resumeId });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.jobAnalysis = analysis;
    state.selectedJobDescriptionId = analysis.analysis_id;
    state.jobDescriptions = [
      analysis,
      ...state.jobDescriptions.filter((item) => item.analysis_id !== analysis.analysis_id)
    ];
    state.jobDescriptionsLoadedFor = user.uid;
    form.reset();
    render();
    toast("Job description analyzed and saved privately.", "success");
  } catch (error) {
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.jobAnalysisError = error.message || "Job description analysis failed.";
    feedback.textContent = state.jobAnalysisError;
    feedback.classList.add("feedback-error");
    const results = document.querySelector("#job-description-results");
    if (results) results.innerHTML = jobAnalysisMarkup(null);
  } finally {
    if (state.user?.uid === user.uid && state.authEpoch === authEpoch) {
      state.jobAnalysisLoading = false;
      render();
    }
  }
}

async function checkApiHealth() {
  if (!API_BASE_URL) return;
  try {
    const response = await fetch(`${API_BASE_URL}/health`, { signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error(`Health endpoint returned HTTP ${response.status}.`);
    const health = await response.json();
    if (health.status !== "ok") throw new Error("Health endpoint reported an unhealthy status.");
    state.apiOnline = true;
  } catch (error) {
    state.apiOnline = false;
    console.info("API health check unavailable:", error.message);
  }
}

async function handleGoogleSignIn(button) {
  button.disabled = true;
  button.classList.add("is-loading");
  try {
    const result = await signInWithGoogle();
    if (result?.redirected) {
      return;
    }
    if (result?.user) {
      await initializeAuthenticatedSession(result.user);
      if (state.role) navigate(homeRouteForRole(state.role));
      else toast(state.authError || "Your account could not be verified.", "error");
    }
  } catch (error) {
    toast(authErrorMessage(error), "error");
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
  }
}

async function handleResumeAction(action, resumeId) {
  const resume = state.resumes.find((item) => item.id === resumeId);
  if (!resume) {
    toast("That resume is no longer in your account.", "error");
    return;
  }
  if (action === "download-resume") {
    try {
      const file = await downloadPrivateResume(resume);
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = resume.originalName;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
    return;
  }
  if (action === "analyze-resume") {
    await handleResumeAnalysis(resumeId);
    return;
  }
  if (action === "view-resume-analysis") {
    state.resumeAnalysis = resume.analysis || null;
    state.resumeAnalysisError = state.resumeAnalysis ? null : "No saved analysis is available for this resume.";
    const results = document.querySelector("#resume-analysis-results");
    if (results) results.innerHTML = resumeAnalysisMarkup(state.resumeAnalysis);
    results?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  state.pendingResumeDelete = resumeId;
  showDialog("Delete this private resume?", "The file and its metadata will be permanently removed from your account.", [
    { label: "Cancel", action: "close" },
    { label: "Delete resume", action: "delete-resume", primary: true }
  ]);
}

async function handlePrivateFileUpload(form) {
  const feedback = form.querySelector("[data-private-file-feedback]");
  const fileInput = form.querySelector('input[name="file"]');
  const categoryInput = form.querySelector('select[name="category"]');
  const titleInput = form.querySelector('input[name="title"]');
  const file = fileInput?.files?.[0];
  if (!state.user) {
    toast("Sign in before uploading files.", "error");
    return;
  }
  if (!file) {
    if (feedback) {
      feedback.textContent = "Select a file to upload.";
      feedback.classList.add("feedback-error");
    }
    return;
  }
  const user = state.user;
  const authEpoch = state.authEpoch;
  state.privateFileUploading = true;
  if (feedback) {
    feedback.textContent = "Uploading privately…";
    feedback.classList.remove("feedback-error");
  }
  try {
    const uploaded = await uploadPrivateFile(user, {
      file,
      category: categoryInput?.value || "learning-materials",
      title: titleInput?.value?.trim() || ""
    });
    if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
    state.privateFiles = [uploaded, ...state.privateFiles.filter((item) => (item.file_id || item.id) !== (uploaded.file_id || uploaded.id))];
    if (uploaded.category === "resumes") {
      state.resumes = [uploaded, ...state.resumes.filter((item) => item.id !== uploaded.id)];
    }
    form.reset();
    toast("File uploaded privately.", "success");
    render();
  } catch (error) {
    if (feedback) {
      feedback.textContent = authErrorMessage(error);
      feedback.classList.add("feedback-error");
    }
    toast(authErrorMessage(error), "error");
  } finally {
    state.privateFileUploading = false;
  }
}

async function handlePrivateFileAction(action, fileId) {
  const record = state.privateFiles.find((item) => (item.file_id || item.id) === fileId);
  if (!record) {
    toast("That file is no longer in your account.", "error");
    return;
  }
  if (action === "download-private-file") {
    try {
      const blob = await downloadPrivateFile(state.user, record);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = record.originalName || "file";
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
    return;
  }
  state.pendingPrivateFileDelete = fileId;
  showDialog("Delete this private file?", "The file object and its metadata will be permanently removed from your account.", [
    { label: "Cancel", action: "close" },
    { label: "Delete file", action: "delete-private-file", primary: true }
  ]);
}

function handleJobDescriptionAction(action, analysisId) {
  const analysis = state.jobDescriptions.find((item) => item.analysis_id === analysisId);
  if (!analysis) {
    toast("That analysis is no longer in your account.", "error");
    return;
  }
  if (action === "select-job-analysis") {
    state.selectedJobDescriptionId = analysisId;
    state.jobAnalysis = analysis;
    state.jobAnalysisError = null;
    render();
    return;
  }
  state.pendingJobDescriptionDelete = analysisId;
  showDialog("Delete this saved analysis?", "The job description and its analysis will be permanently removed from your account.", [
    { label: "Cancel", action: "close" },
    { label: "Delete analysis", action: "delete-job-description", primary: true }
  ]);
}

function splitList(value) {
  return String(value || "").split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
}

function formNumber(value) {
  return value === "" || value === null || value === undefined ? null : Number(value);
}

async function handlePlacementForm(form) {
  if (!form.reportValidity()) return;
  const formType = form.dataset.placementForm;
  const values = new FormData(form);
  const feedback = form.querySelector("[data-feedback]");
  const button = form.querySelector('[type="submit"]');
  if (button) button.disabled = true;
  if (feedback) {
    feedback.textContent = "";
    feedback.classList.remove("feedback-error");
  }
  try {
    if (formType === "student-filter") {
      state.placement.filters = {
        search: String(values.get("search") || "").trim(),
        departmentId: String(values.get("department_id") || ""),
        graduationYear: String(values.get("graduation_year") || "")
      };
      delete state.placement.cache.students;
      delete state.placement.errors.students;
      render();
      void loadPlacementScreen("students");
      return;
    }
    if (formType === "report-filter") {
      if (state.route === "exports") state.placement.reportType = String(values.get("report_type") || "readiness");
      state.placement.filters.departmentId = String(values.get("department_id") || "");
      state.placement.cache = {};
      state.placement.errors = {};
      render();
      void loadPlacementScreen(state.route, true);
      return;
    }

    if (!state.user) throw new Error("Sign in before changing placement data.");
    if (formType === "department") {
      const payload = {
        name: String(values.get("name")).trim(),
        code: String(values.get("code") || "").trim() || null
      };
      if (state.role === "super_admin") payload.college_id = String(values.get("college_id"));
      await placementApiRequest(state.user, "/api/v1/placement/departments", "POST", payload);
    } else if (formType === "training") {
      const payload = {
        name: String(values.get("name")).trim(),
        description: String(values.get("description")).trim(),
        provider: String(values.get("provider") || "").trim() || null,
        starts_on: String(values.get("starts_on")),
        ends_on: String(values.get("ends_on")),
        department_ids: splitList(values.get("department_ids")),
        target_graduation_years: splitList(values.get("target_graduation_years")).map(Number),
        capacity: formNumber(values.get("capacity")),
        status: String(values.get("status") || "draft")
      };
      await placementApiRequest(state.user, "/api/v1/placement/training-programs", "POST", payload);
    } else if (formType === "training-enrollment") {
      const programId = String(values.get("program_id"));
      const studentUids = String(values.get("student_uids") || "").split(/[\s,;]+/).filter(Boolean);
      await placementApiRequest(
        state.user,
        `/api/v1/placement/training-programs/${encodeURIComponent(programId)}/enrollments`,
        "POST",
        { student_uids: studentUids }
      );
    } else if (formType === "drive") {
      const deadline = new Date(String(values.get("application_deadline")));
      if (Number.isNaN(deadline.getTime())) throw new Error("Enter a valid application deadline.");
      const payload = {
        company_name: String(values.get("company_name")).trim(),
        role_title: String(values.get("role_title")).trim(),
        location: String(values.get("location") || "").trim() || null,
        description: String(values.get("description")).trim(),
        application_deadline: deadline.toISOString(),
        eligibility: {
          department_ids: splitList(values.get("department_ids")),
          graduation_years: splitList(values.get("graduation_years")).map(Number),
          minimum_readiness_score: formNumber(values.get("minimum_readiness_score")),
          required_skills: splitList(values.get("required_skills"))
        },
        status: String(values.get("status") || "draft")
      };
      await placementApiRequest(state.user, "/api/v1/placement/drives", "POST", payload);
    } else if (formType === "college") {
      const payload = {
        name: String(values.get("name")).trim(),
        location: String(values.get("location") || "").trim() || null,
        domain: String(values.get("domain") || "").trim() || null
      };
      await placementApiRequest(state.user, "/api/v1/admin/colleges", "POST", payload);
    } else if (formType === "invite") {
      const email = String(values.get("email")).trim();
      const created = await placementApiRequest(state.user, "/api/v1/admin/users/invitations", "POST", {
        email,
        display_name: String(values.get("display_name")).trim(),
        role: String(values.get("role")),
        college_id: String(values.get("college_id"))
      });
      refreshPlacementData("users");
      try {
        await sendPasswordReset(email);
        toast(`Account created for ${created.email}; password reset instructions were sent.`, "success");
      } catch (error) {
        toast(`Account created, but the password reset email could not be sent: ${authErrorMessage(error)}`, "error");
      }
      form.reset();
      return;
    } else if (formType === "catalogue") {
      const catalogue = state.placement.catalogueType || "careers";
      await placementApiRequest(state.user, `/api/v1/admin/catalogue/${catalogue}/entries`, "POST", {
        name: String(values.get("name")).trim(),
        category: String(values.get("category") || "").trim() || null,
        description: String(values.get("description") || "").trim() || null
      });
    } else if (formType === "settings") {
      const settings = { maintenance_mode: form.querySelector('[name="maintenance_mode"]').checked };
      const email = String(values.get("support_email") || "").trim();
      const maxUpload = String(values.get("maximum_upload_megabytes") || "").trim();
      const features = String(values.get("allowed_ai_features") || "").trim();
      if (email) settings.support_email = email;
      if (maxUpload) settings.maximum_upload_megabytes = Number(maxUpload);
      settings.allowed_ai_features = features ? splitList(features) : [];
      await placementApiRequest(state.user, "/api/v1/admin/settings", "PATCH", settings);
    } else {
      return;
    }

    toast("Placement data was saved.", "success");
    form.reset();
    refreshPlacementData(state.route);
  } catch (error) {
    if (feedback) {
      feedback.textContent = error.message || "The placement request could not be completed.";
      feedback.classList.add("feedback-error");
    } else {
      toast(error.message || "The placement request could not be completed.", "error");
    }
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
}

async function handlePlacementAction(button) {
  const action = button.dataset.action;
  if (action === "refresh-placement") {
    refreshPlacementData(state.route);
    return;
  }
  if (!state.user) return;
  try {
    if (action === "apply-placement-drive") {
      await placementApiRequest(
        state.user,
        `/api/v1/placement/student/drives/${encodeURIComponent(button.dataset.driveId)}/applications`,
        "POST",
        {}
      );
      refreshPlacementData(state.route);
      toast("Your application was submitted.", "success");
    } else if (action === "student-detail") {
      const student = await placementApiRequest(
        state.user,
        `/api/v1/placement/students/${encodeURIComponent(button.dataset.studentUid)}`
      );
      showDialog(
        student.full_name,
        [
          `Department: ${student.department || "Not provided"}`,
          `Graduation year: ${student.graduation_year || "Not provided"}`,
          `Career interests: ${student.career_interests.join(", ") || student.interests.join(", ") || "Not provided"}`,
          `Skill match: ${displayMetric(student.skill_match_percentage, "%")}`,
          `Missing skills: ${student.missing_skills.join(", ") || "No saved recommendation gaps"}`,
          `Roadmap progress: ${displayMetric(student.roadmap_progress, "%")}`,
          `Resume: ${student.resume_status.replaceAll("_", " ")}`,
          `Mock interview average: ${displayMetric(student.interview_average, "%")}`,
          `Readiness: ${displayMetric(student.readiness_score, "%")} (not an employment prediction)`
        ].join("\n")
      );
    } else if (action === "save-department-status") {
      const id = button.dataset.departmentId;
      await placementApiRequest(state.user, `/api/v1/placement/departments/${encodeURIComponent(id)}`, "PATCH", {
        status: document.querySelector(`#department-status-${CSS.escape(id)}`).value
      });
      refreshPlacementData(state.route);
      toast("Department status updated.", "success");
    } else if (action === "save-program-status") {
      const id = button.dataset.programId;
      await placementApiRequest(state.user, `/api/v1/placement/training-programs/${encodeURIComponent(id)}`, "PATCH", {
        status: document.querySelector(`#program-status-${CSS.escape(id)}`).value
      });
      refreshPlacementData(state.route);
      toast("Training program status updated.", "success");
    } else if (action === "view-training-enrollments") {
      const items = await placementApiRequest(
        state.user,
        `/api/v1/placement/training-programs/${encodeURIComponent(button.dataset.programId)}/enrollments`
      );
      state.placement.trainingEnrollmentProgramId = button.dataset.programId;
      state.placement.trainingEnrollments = items;
      render();
    } else if (action === "close-training-enrollments") {
      state.placement.trainingEnrollmentProgramId = null;
      state.placement.trainingEnrollments = [];
      render();
    } else if (action === "save-training-progress") {
      const id = button.dataset.enrollmentId;
      const progress = Number(document.querySelector(`#enrollment-progress-${CSS.escape(id)}`).value);
      const enrollmentStatus = document.querySelector(`#enrollment-status-${CSS.escape(id)}`).value;
      await placementApiRequest(
        state.user,
        `/api/v1/placement/training-enrollments/${encodeURIComponent(id)}`,
        "PATCH",
        { progress_percentage: progress, status: enrollmentStatus }
      );
      state.placement.cache = {};
      state.placement.errors = {};
      state.placement.trainingEnrollments = await placementApiRequest(
        state.user,
        `/api/v1/placement/training-programs/${encodeURIComponent(state.placement.trainingEnrollmentProgramId)}/enrollments`
      );
      render();
      toast("Training progress updated.", "success");
    } else if (action === "save-drive-status") {
      const id = button.dataset.driveId;
      await placementApiRequest(state.user, `/api/v1/placement/drives/${encodeURIComponent(id)}`, "PATCH", {
        status: document.querySelector(`#drive-status-${CSS.escape(id)}`).value
      });
      refreshPlacementData(state.route);
      toast("Placement drive status updated.", "success");
    } else if (action === "save-application-status") {
      const id = button.dataset.applicationId;
      const field = document.querySelector(`#application-status-${CSS.escape(id)}`);
      await placementApiRequest(state.user, `/api/v1/placement/applications/${encodeURIComponent(id)}/status`, "PATCH", {
        status: field.value
      });
      refreshPlacementData(state.route);
      toast("Application status updated.", "success");
    } else if (action === "save-college-status") {
      const id = button.dataset.collegeId;
      await placementApiRequest(state.user, `/api/v1/admin/colleges/${encodeURIComponent(id)}`, "PATCH", {
        status: document.querySelector(`#college-status-${CSS.escape(id)}`).value
      });
      refreshPlacementData(state.route);
      toast("College status updated.", "success");
    } else if (action === "save-user-role") {
      const uid = button.dataset.userUid;
      const role = document.querySelector(`#role-${CSS.escape(uid)}`).value;
      const collegeId = document.querySelector(`#role-college-${CSS.escape(uid)}`).value || null;
      await placementApiRequest(state.user, `/api/v1/admin/users/${encodeURIComponent(uid)}/role`, "PUT", {
        role,
        collegeId: role === "super_admin" ? null : collegeId
      });
      refreshPlacementData(state.route);
      toast("Account role updated. The user must refresh their sign-in to receive current permissions.", "success");
    } else if (action === "toggle-catalogue-entry") {
      const catalogue = state.placement.catalogueType || "careers";
      const status = button.dataset.entryStatus === "inactive" ? "active" : "inactive";
      await placementApiRequest(
        state.user,
        `/api/v1/admin/catalogue/${catalogue}/entries/${encodeURIComponent(button.dataset.entryId)}`,
        "PATCH",
        { status }
      );
      refreshPlacementData(state.route);
      toast("Catalogue entry status updated.", "success");
    } else if (action === "export-placement-report") {
      const reportType = state.route === "readiness"
        ? "readiness"
        : document.querySelector("#export-report-type")?.value || state.placement.reportType;
      const departmentId = document.querySelector("#export-department")?.value
        || document.querySelector("#readiness-department")?.value
        || "";
      const query = placementQuery({ format: button.dataset.format, department_id: departmentId });
      await downloadPlacementReport(state.user, `/api/v1/placement/reports/${encodeURIComponent(reportType)}/export?${query}`);
      toast("Report export downloaded.", "success");
    }
  } catch (error) {
    toast(error.message || "The placement request could not be completed.", "error");
  }
}

document.addEventListener("click", async (event) => {
  const routeButton = event.target.closest("[data-route]");
  if (routeButton) {
    event.preventDefault();
    if (routeButton.dataset.route === "roadmap" && state.route === "skills") {
      const careerInput = document.querySelector("#skill-gap-career");
      const currentSkillsInput = document.querySelector("#skill-gap-current");
      if (careerInput) {
        state.skillGapCareer = careerInput.value;
        state.roadmapCareer = careerInput.value;
      } else if (state.skillGapResult) {
        state.roadmapCareer = state.skillGapCareer;
      }
      if (currentSkillsInput) state.currentSkillsText = currentSkillsInput.value;
    }
    navigate(routeButton.dataset.route);
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  switch (actionButton.dataset.action) {
    case "refresh-placement":
    case "apply-placement-drive":
    case "student-detail":
    case "save-department-status":
    case "save-program-status":
    case "view-training-enrollments":
    case "close-training-enrollments":
    case "save-training-progress":
    case "save-drive-status":
    case "save-application-status":
    case "save-college-status":
    case "save-user-role":
    case "toggle-catalogue-entry":
    case "export-placement-report":
      await handlePlacementAction(actionButton);
      break;
    case "unavailable":
      showDialog("Service not connected", "This action needs an authenticated backend endpoint. Nothing was changed.");
      break;
    case "notifications":
      showDialog("Notifications unavailable", "Notifications will appear here when an authenticated notification service is connected.");
      break;
    case "google-signin":
      await handleGoogleSignIn(actionButton);
      break;
    case "retry-auth":
      if (!isSupabaseConfigured()) {
        await bootstrapSupabaseAuth(true);
      } else if (state.user) {
        await initializeAuthenticatedSession(state.user);
      } else {
        navigate("login");
      }
      break;
    case "download-resume":
    case "delete-resume":
    case "analyze-resume":
    case "view-resume-analysis":
      await handleResumeAction(actionButton.dataset.action, actionButton.dataset.resumeId);
      break;
    case "select-job-analysis":
    case "delete-job-description":
      handleJobDescriptionAction(actionButton.dataset.action, actionButton.dataset.analysisId);
      break;
    case "retry-job-descriptions":
      state.jobDescriptionsLoadedFor = null;
      state.jobDescriptionsError = null;
      render();
      break;
    case "retry-resumes":
      state.resumesLoadedFor = null;
      state.resumesError = null;
      render();
      break;
    case "retry-private-files":
      state.privateFilesLoadedFor = null;
      state.privateFilesError = null;
      render();
      break;
    case "filter-private-files":
      state.privateFilesCategory = actionButton.dataset.fileCategory || "all";
      render();
      break;
    case "download-private-file":
    case "delete-private-file":
      await handlePrivateFileAction(actionButton.dataset.action, actionButton.dataset.fileId);
      break;
    case "retry-interviews":
      state.interviewsLoadedFor = null;
      state.interviewsError = null;
      render();
      break;
    case "new-interview":
      state.interviewViewEpoch += 1;
      interviewRecognition?.abort();
      interviewRecognition = null;
      state.interviewSpeechListening = false;
      state.interviewSession = null;
      state.interviewSessionLoading = false;
      state.interviewStarting = false;
      state.interviewAnswerSubmitting = false;
      state.interviewReportLoading = false;
      state.interviewSessionError = null;
      state.interviewActionError = null;
      state.interviewAnswerText = "";
      state.interviewShowFeedback = false;
      render();
      break;
    case "open-interview":
      await openInterviewSession(actionButton.dataset.interviewId);
      break;
    case "continue-interview":
      state.interviewShowFeedback = false;
      state.interviewActionError = null;
      state.interviewAnswerText = "";
      render();
      break;
    case "complete-interview":
      await handleInterviewCompletion();
      break;
    case "toggle-interview-speech":
      toggleInterviewSpeechInput();
      break;
    case "delete-interview": {
      const interview = state.interviews.find(
        (item) => item.interview_id === actionButton.dataset.interviewId
      );
      if (!interview) {
        toast("That interview session is no longer in your history.", "error");
        break;
      }
      state.pendingInterviewDelete = interview.interview_id;
      showDialog(
        "Delete this interview session?",
        "The questions, your answers, feedback, and report will be permanently removed.",
        [
          { label: "Cancel", action: "close" },
          { label: "Delete session", action: "delete-interview", primary: true }
        ]
      );
      break;
    }
    case "select-roadmap":
      state.selectedRoadmapId = actionButton.dataset.roadmapId;
      state.roadmapTab = "my-roadmaps";
      render();
      break;
    case "resume-roadmap":
      state.selectedRoadmapId = actionButton.dataset.roadmapId;
      state.roadmapTab = "my-roadmaps";
      navigate("roadmap");
      break;
    case "switch-roadmap-tab":
      state.roadmapTab = actionButton.dataset.tab || "explore";
      render();
      break;
    case "filter-roadmap-status":
      state.roadmapStatusFilter = actionButton.dataset.status || "all";
      render();
      break;
    case "preview-catalog-path":
      state.previewCatalogPathId = actionButton.dataset.pathId;
      render();
      break;
    case "close-catalog-preview":
      state.previewCatalogPathId = null;
      render();
      break;
    case "start-catalog-roadmap":
      await handleStartPredefinedRoadmap(actionButton.dataset.pathId);
      break;
    case "archive-roadmap":
      await handleRoadmapStatusChange(actionButton.dataset.roadmapId, "archived");
      break;
    case "reactivate-roadmap":
      await handleRoadmapStatusChange(actionButton.dataset.roadmapId, "active");
      break;
    case "confirm-delete-roadmap":
      state.pendingRoadmapDelete = actionButton.dataset.roadmapId;
      showDialog(
        "Delete this roadmap?",
        "This roadmap and its tracked task progress will be permanently deleted from your account.",
        [
          { label: "Cancel", action: "close" },
          { label: "Delete roadmap", action: "delete-roadmap", primary: true }
        ]
      );
      break;
    case "open-course-detail":
      await openCourseDetail(actionButton.dataset.courseId, actionButton.dataset.returnRoute || null);
      break;
    case "close-course-detail":
      state.selectedCourseId = null;
      state.selectedCourseDetail = null;
      state.courseReturnRoute = null;
      render();
      break;
    case "back-to-roadmap-from-course":
      state.courseReturnRoute = null;
      state.roadmapTab = state.selectedRoadmapId ? "my-roadmaps" : "explore";
      navigate("roadmap");
      break;
    case "open-roadmap-path-from-course":
      state.roadmapTab = "explore";
      state.previewCatalogPathId = actionButton.dataset.pathId;
      navigate("roadmap");
      break;
    case "toggle-save-course":
      await handleCourseSaveToggle(actionButton.dataset.courseId, actionButton.dataset.saved === "true");
      break;
    case "set-course-progress":
      await handleCourseProgressAction(actionButton.dataset.courseId, actionButton.dataset.status);
      break;
    case "filter-courses-state":
      state.coursesFilters.state = actionButton.dataset.state || "all";
      render();
      break;
    case "reset-course-filters":
      state.coursesFilters = { q: "", category: "all", difficulty: "all", pricing: "all", provider: "all", state: "all" };
      render();
      break;
    case "reset-roadmap-filters":
      state.roadmapCatalogFilters = { q: "", category: "all", difficulty: "all", technology: "all" };
      render();
      break;
    case "retry-courses":
      state.coursesLoadedFor = null;
      state.coursesError = null;
      render();
      break;
    case "retry-roadmap-catalog":
      state.roadmapCatalogLoadedFor = null;
      state.roadmapCatalogError = null;
      render();
      break;
    case "retry-my-learning":
      state.myLearningLoadedFor = null;
      state.myLearningError = null;
      render();
      break;
    case "toggle-roadmap-item":
      await handleRoadmapProgress(actionButton);
      break;
    case "retry-roadmaps":
      state.roadmapsLoadedFor = null;
      state.roadmapsError = null;
      render();
      break;
    case "retry-career-recommendations":
      state.careerRecommendationsLoadedFor = null;
      state.careerRecommendationsError = null;
      render();
      break;
    case "reset-password": {
      const emailInput = document.querySelector("#auth-email");
      if (!emailInput.reportValidity()) return;
      try {
        await sendPasswordReset(emailInput.value.trim());
        toast("If the account exists, Supabase will send password reset instructions.", "success");
      } catch (error) {
        toast(authErrorMessage(error), "error");
      }
      break;
    }
    case "sign-out":
      showDialog("Sign out?", "You can sign back in to access your account.", [
        { label: "Cancel", action: "close" },
        { label: "Sign out", action: "sign-out", primary: true }
      ]);
      break;
  }
});

document.addEventListener("change", (event) => {
  if (event.target.id === "catalogue-type") {
    state.placement.catalogueType = event.target.value;
    render();
    return;
  }
  if (event.target.name === "resume-career-domain") {
    state.resumeCareerDomains = [...document.querySelectorAll('input[name="resume-career-domain"]:checked')]
      .map((input) => input.value);
    if (state.resumeCareerDomains.length > 5) {
      event.target.checked = false;
      state.resumeCareerDomains = [...document.querySelectorAll('input[name="resume-career-domain"]:checked')]
        .map((input) => input.value);
      toast("Choose no more than five career roles.", "error");
    }
    return;
  }
  if (event.target.id === "roadmap-career") {
    state.roadmapCareer = event.target.value;
    return;
  }
  if (event.target.id === "roadmap-target-job") {
    state.roadmapTargetJob = event.target.value;
    return;
  }
  if (event.target.id === "roadmap-catalog-category") {
    state.roadmapCatalogFilters.category = event.target.value;
    render();
    return;
  }
  if (event.target.id === "roadmap-catalog-difficulty") {
    state.roadmapCatalogFilters.difficulty = event.target.value;
    render();
    return;
  }
  if (event.target.id === "roadmap-catalog-technology") {
    state.roadmapCatalogFilters.technology = event.target.value;
    render();
    return;
  }
  if (event.target.id === "courses-category-filter") {
    state.coursesFilters.category = event.target.value;
    render();
    return;
  }
  if (event.target.id === "courses-difficulty-filter") {
    state.coursesFilters.difficulty = event.target.value;
    render();
    return;
  }
  if (event.target.id === "courses-pricing-filter") {
    state.coursesFilters.pricing = event.target.value;
    render();
    return;
  }
  if (event.target.id === "courses-provider-filter") {
    state.coursesFilters.provider = event.target.value;
    render();
    return;
  }
  if (event.target.id === "skill-gap-career") {
    state.skillGapCareer = event.target.value;
    state.roadmapCareer = event.target.value;
    state.skillGapResult = null;
    state.skillGapError = null;
    document.querySelector(".skill-gap-results")?.remove();
    const feedback = document.querySelector("[data-skill-gap-feedback]");
    if (feedback) {
      feedback.textContent = "";
      feedback.classList.remove("feedback-error");
    }
    return;
  }
  if (event.target.id !== "roadmap-duration") return;
  const customField = document.querySelector("#custom-duration-field");
  const customDays = document.querySelector("#roadmap-custom-days");
  const isCustom = event.target.value === "custom";
  customField.hidden = !isCustom;
  customDays.required = isCustom;
  state.roadmapDuration = event.target.value;
});

document.addEventListener("input", (event) => {
  if (event.target.id === "roadmap-catalog-search") {
    const pos = event.target.selectionStart;
    state.roadmapCatalogFilters.q = event.target.value;
    render();
    const nextInput = document.querySelector("#roadmap-catalog-search");
    if (nextInput) {
      nextInput.focus();
      if (typeof pos === "number") nextInput.setSelectionRange(pos, pos);
    }
    return;
  }
  if (event.target.id === "courses-search-input") {
    const pos = event.target.selectionStart;
    state.coursesFilters.q = event.target.value;
    render();
    const nextInput = document.querySelector("#courses-search-input");
    if (nextInput) {
      nextInput.focus();
      if (typeof pos === "number") nextInput.setSelectionRange(pos, pos);
    }
    return;
  }
  if (event.target.id === "skill-gap-current") {
    state.currentSkillsText = event.target.value;
    state.skillGapResult = null;
    state.skillGapError = null;
    document.querySelector(".skill-gap-results")?.remove();
    const feedback = document.querySelector("[data-skill-gap-feedback]");
    if (feedback) {
      feedback.textContent = "";
      feedback.classList.remove("feedback-error");
    }
    return;
  }
  if (event.target.id === "roadmap-current-skills") {
    state.currentSkillsText = event.target.value;
  } else if (event.target.id === "roadmap-education") {
    state.roadmapEducation = event.target.value;
  } else if (event.target.id === "roadmap-experience") {
    state.roadmapExperience = event.target.value;
  } else if (event.target.id === "roadmap-interests") {
    state.roadmapInterests = event.target.value;
  } else if (event.target.id === "roadmap-focus") {
    state.roadmapFocusNotes = event.target.value;
  } else if (event.target.id === "roadmap-study-hours") {
    state.weeklyStudyHours = Number(event.target.value);
  } else if (event.target.id === "roadmap-custom-days") {
    state.customDurationDays = Number(event.target.value);
  } else if (event.target.id === "roadmap-focus-notes") {
    state.roadmapFocusNotes = event.target.value;
  } else if (event.target.id === "interview-answer") {
    state.interviewAnswerText = event.target.value;
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.matches("[data-career-recommendation-form]")) {
    event.preventDefault();
    await handleCareerRecommendationSubmit(form);
    return;
  }
  if (form.matches("[data-placement-form]")) {
    event.preventDefault();
    await handlePlacementForm(form);
    return;
  }
  if (form.id === "auth-form") {
    event.preventDefault();
    await handleAuthSubmit(form);
    return;
  }
  if (form.id === "password-recovery-form") {
    event.preventDefault();
    await handlePasswordRecoverySubmit(form);
    return;
  }
  if (form.matches("[data-profile-form]")) {
    event.preventDefault();
    await handleProfileSave(form);
    return;
  }
  if (form.matches("[data-resume-form]")) {
    event.preventDefault();
    await handleResumeUpload(form);
    return;
  }
  if (form.matches("[data-private-file-form]")) {
    event.preventDefault();
    await handlePrivateFileUpload(form);
    return;
  }
  if (form.matches("[data-job-description-form]")) {
    event.preventDefault();
    await handleJobDescriptionSubmit(form);
    return;
  }
  if (form.matches("[data-interview-start-form]")) {
    event.preventDefault();
    await handleInterviewStart(form);
    return;
  }
  if (form.matches("[data-interview-answer-form]")) {
    event.preventDefault();
    await handleInterviewAnswer(form);
    return;
  }
  if (form.matches("[data-skill-gap-form]")) {
    event.preventDefault();
    await handleSkillGapSubmit(form);
    return;
  }
  if (form.matches("[data-roadmap-form]")) {
    event.preventDefault();
    await handleRoadmapSubmit(form);
    return;
  }
  if (form.matches("[data-roadmap-regenerate-form]")) {
    event.preventDefault();
    await handleRoadmapRegenerate(form);
    return;
  }
  if (form.matches("[data-offline-form]")) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const feedback = form.querySelector("[data-feedback]");
    feedback.textContent = "This service is not connected. Your information was not submitted.";
    feedback.classList.remove("feedback-error");
  }
});

document.querySelector("#menu-toggle").addEventListener("click", () => {
  state.menuOpen = !state.menuOpen;
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", String(state.menuOpen));
  document.querySelector("#menu-toggle").setAttribute("aria-label", state.menuOpen ? "Close navigation" : "Open navigation");
  document.querySelector("#sidebar").classList.toggle("sidebar-open", state.menuOpen);
  document.querySelector("#sidebar-scrim").hidden = !state.menuOpen;
  document.body.classList.toggle("menu-open", state.menuOpen);
});

function closeMobileNavigation() {
  state.menuOpen = false;
  document.querySelector("#sidebar").classList.remove("sidebar-open");
  document.querySelector("#sidebar-scrim").hidden = true;
  document.body.classList.remove("menu-open");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  document.querySelector("#menu-toggle").setAttribute("aria-label", "Open navigation");
}

document.querySelector("#sidebar-scrim").addEventListener("click", () => {
  closeMobileNavigation();
});

dialog.addEventListener("click", async (event) => {
  if (event.target === dialog) dialog.close();
  const action = event.target.closest("[data-dialog-action]")?.dataset.dialogAction;
  if (action === "close") dialog.close();
  if (action === "sign-out") {
    try {
      await signOut();
      dialog.close();
      toast("You have signed out.", "success");
      navigate("login");
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
  }
  if (action === "delete-resume" && state.pendingResumeDelete) {
    try {
      const resumeId = state.pendingResumeDelete;
      const user = state.user;
      const authEpoch = state.authEpoch;
      if (!user || state.role !== "student") throw new Error("Sign in as a student before deleting a resume.");
      await deleteResumeFromApi(state.user, resumeId);
      if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
      state.resumes = state.resumes.filter((resume) => resume.id !== resumeId);
      state.privateFiles = state.privateFiles.filter((file) => (file.file_id || file.id) !== resumeId);
      if (state.resumeAnalysis?.resume_id === resumeId) state.resumeAnalysis = null;
      state.resumeAnalysisError = null;
      state.pendingResumeDelete = null;
      dialog.close();
      render();
      toast("The private resume was deleted.", "success");
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
  }
  if (action === "delete-private-file" && state.pendingPrivateFileDelete) {
    try {
      const fileId = state.pendingPrivateFileDelete;
      const user = state.user;
      const authEpoch = state.authEpoch;
      if (!user) throw new Error("Sign in before deleting a file.");
      await deletePrivateFile(user, fileId);
      if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
      state.privateFiles = state.privateFiles.filter((item) => (item.file_id || item.id) !== fileId);
      state.resumes = state.resumes.filter((resume) => resume.id !== fileId);
      if (state.resumeAnalysis?.resume_id === fileId) state.resumeAnalysis = null;
      state.pendingPrivateFileDelete = null;
      dialog.close();
      render();
      toast("The private file was deleted.", "success");
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
  }
  if (action === "delete-job-description" && state.pendingJobDescriptionDelete) {
    try {
      const analysisId = state.pendingJobDescriptionDelete;
      const user = state.user;
      const authEpoch = state.authEpoch;
      if (!user || state.role !== "student") throw new Error("Sign in as a student before deleting a saved analysis.");
      await deleteJobDescription(user, analysisId);
      if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
      state.jobDescriptions = state.jobDescriptions.filter((item) => item.analysis_id !== analysisId);
      if (state.selectedJobDescriptionId === analysisId) {
        state.jobAnalysis = state.jobDescriptions[0] || null;
        state.selectedJobDescriptionId = state.jobAnalysis?.analysis_id || null;
      }
      state.pendingJobDescriptionDelete = null;
      state.jobAnalysisError = null;
      dialog.close();
      render();
      toast("The saved job-description analysis was deleted.", "success");
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
  }
  if (action === "delete-interview" && state.pendingInterviewDelete) {
    try {
      const interviewId = state.pendingInterviewDelete;
      const user = state.user;
      const authEpoch = state.authEpoch;
      if (!user || state.role !== "student") {
        throw new Error("Sign in as a student before deleting an interview.");
      }
      await deleteInterview(user, interviewId);
      if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
      state.interviews = state.interviews.filter(
        (item) => item.interview_id !== interviewId
      );
      state.interviewHistoryEpoch += 1;
      state.interviewsLoading = false;
      state.interviewsLoadedFor = user.uid;
      if (state.interviewSession?.interview_id === interviewId) {
        state.interviewViewEpoch += 1;
        interviewRecognition?.abort();
        interviewRecognition = null;
        state.interviewSpeechListening = false;
        state.interviewSession = null;
        state.interviewShowFeedback = false;
        state.interviewAnswerText = "";
        state.interviewSessionLoading = false;
        state.interviewAnswerSubmitting = false;
        state.interviewReportLoading = false;
      }
      state.pendingInterviewDelete = null;
      dialog.close();
      render();
      toast("The private interview session was deleted.", "success");
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
  }
  if (action === "delete-roadmap" && state.pendingRoadmapDelete) {
    try {
      const roadmapId = state.pendingRoadmapDelete;
      const user = state.user;
      const authEpoch = state.authEpoch;
      if (!user || state.role !== "student") {
        throw new Error("Sign in as a student before deleting a roadmap.");
      }
      await deleteRoadmap(user, roadmapId);
      if (state.user?.uid !== user.uid || state.authEpoch !== authEpoch) return;
      state.roadmaps = state.roadmaps.filter((item) => item.roadmap_id !== roadmapId);
      if (state.selectedRoadmapId === roadmapId) {
        state.selectedRoadmapId = state.roadmaps[0]?.roadmap_id || null;
      }
      state.pendingRoadmapDelete = null;
      state.myLearningLoadedFor = null;
      dialog.close();
      render();
      toast("Roadmap deleted.", "success");
    } catch (error) {
      toast(authErrorMessage(error), "error");
    }
  }
});

document.addEventListener("change", (event) => {
  if (event.target.id === "interview-category") {
    state.interviewCategory = event.target.value;
  } else if (event.target.id === "interview-difficulty") {
    state.interviewDifficulty = event.target.value;
  } else if (event.target.id === "interview-question-count") {
    state.interviewQuestionCount = Number(event.target.value);
  }
});

window.addEventListener("popstate", () => {
  const route = location.hash.slice(1);
  state.route = pages[route] ? route : "dashboard";
  render();
});

async function registerAndroidIntegrations() {
  if (!IS_ANDROID_APP) return;
  try {
    const { App } = await import("@capacitor/app");
    await App.addListener("backButton", ({ canGoBack }) => {
      if (dialog.open) {
        dialog.close();
        return;
      }
      if (state.menuOpen) {
        closeMobileNavigation();
        return;
      }
      if (canGoBack) {
        history.back();
        return;
      }
      void App.exitApp().catch((error) => {
        console.error("Could not exit the Android app:", error);
      });
    });

    await App.addListener("appUrlOpen", async ({ url }) => {
      const configuredRedirect = getPublicAuthSettings()?.androidRedirectUrl || "";
      const isAuthCallback = Boolean(
        url && (
          url.startsWith("com.careeros.aicareerroadmap://auth") ||
          url.startsWith("com.careeros.aicareerroadmap://login-callback") ||
          (configuredRedirect && url.startsWith(configuredRedirect.split("?")[0]))
        )
      );
      if (!isAuthCallback) return;
      try {
        const { Browser } = await import("@capacitor/browser");
        await Browser.close().catch(() => {});
        const user = await handleSupabaseAuthCallbackUrl(url);
        if (user) {
          await initializeAuthenticatedSession(user);
          if (state.role) navigate(homeRouteForRole(state.role));
        }
      } catch (error) {
        toast(authErrorMessage(error), "error");
      }
    });
  } catch (error) {
    console.error("Could not register Android Capacitor handlers:", error);
  }
}

let authListenerAttached = false;

async function bootstrapSupabaseAuth(isRetry = false) {
  state.authReady = false;
  state.authError = null;
  render();
  const client = isRetry ? await retrySupabaseInit() : await initSupabase();
  if (!client) {
    const initErr = getSupabaseInitializationError();
    state.authReady = true;
    state.authError = initErr
      ? `Supabase could not initialize (${initErr.message || "check server settings and network"}).`
      : null;
    render();
    return;
  }
  if (!authListenerAttached) {
    authListenerAttached = true;
    listenToAuth(handleAuthStateChange, () => {
      state.passwordRecoveryMode = true;
      state.route = "login";
      render();
    });
  } else {
    state.authReady = true;
    render();
  }
}

document.documentElement.dataset.theme = "light";
localStorage.removeItem("careeros-theme");
const initialRoute = location.hash.slice(1);
state.route = pages[initialRoute] ? initialRoute : "dashboard";
render();
void bootstrapSupabaseAuth(false);
void registerAndroidIntegrations();
checkApiHealth().then(updateConnectionStatus);
