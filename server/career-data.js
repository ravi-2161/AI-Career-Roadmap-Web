const CAREER_CATALOG = [
  {
    career_id: "software_development",
    domain: "Software Development",
    title: "Software Developer",
    core_skills: ["Programming fundamentals", "Data structures", "Problem solving", "Git", "Testing"],
    technologies: ["Python", "Java", "C++", "Git", "SQL"],
    interest_terms: ["building software", "algorithms", "application development", "problem solving", "coding"],
    education_terms: ["computer science", "software engineering", "computer engineering", "information technology"],
    transferable_education_terms: ["engineering", "mathematics", "information systems"],
    goal_terms: ["software developer", "software engineer", "application developer"],
    job_roles: ["Software Developer", "Software Engineer", "Application Developer"],
    resources: [
      {
        resource_id: "res-sd-1",
        title: "CS50's Introduction to Computer Science",
        resource_type: "course",
        provider: "Harvard / edX",
        url: "https://cs50.harvard.edu/x/",
        description: "Foundational computer science concepts, algorithms, data structures, and software engineering."
      },
      {
        resource_id: "res-sd-2",
        title: "Pro Git Book",
        resource_type: "documentation",
        provider: "Git SCM",
        url: "https://git-scm.com/book/en/v2",
        description: "Official guide to Git version control workflows and branching."
      }
    ],
    certifications: [
      {
        resource_id: "cert-sd-1",
        title: "GitHub Foundations Certification",
        resource_type: "certification",
        provider: "GitHub",
        url: "https://learn.microsoft.com/en-us/credentials/certifications/github-foundations/",
        description: "Validates core Git, GitHub collaboration, and repository management skills."
      }
    ]
  },
  {
    career_id: "full_stack_development",
    domain: "Full Stack Development",
    title: "Full Stack Developer",
    core_skills: ["HTML", "CSS", "JavaScript", "API integration", "Database design", "Git"],
    technologies: ["HTML", "CSS", "JavaScript", "TypeScript", "SQL", "Git"],
    interest_terms: ["web development", "frontend and backend", "building web applications", "user-facing software"],
    education_terms: ["computer science", "software engineering", "computer engineering", "information technology"],
    transferable_education_terms: ["engineering", "information systems", "design"],
    goal_terms: ["full stack developer", "web developer", "frontend developer", "backend developer"],
    job_roles: ["Full Stack Developer", "Frontend Developer", "Backend Developer"],
    resources: [
      {
        resource_id: "res-fs-1",
        title: "MDN Web Docs — Learn Web Development",
        resource_type: "documentation",
        provider: "Mozilla",
        url: "https://developer.mozilla.org/en-US/docs/Learn",
        description: "Structured tutorials covering HTML, CSS, JavaScript, and web APIs."
      },
      {
        resource_id: "res-fs-2",
        title: "Full Stack Open",
        resource_type: "course",
        provider: "University of Helsinki",
        url: "https://fullstackopen.com/en/",
        description: "Deep dive into modern JavaScript web applications, REST APIs, and databases."
      }
    ],
    certifications: [
      {
        resource_id: "cert-fs-1",
        title: "Meta Front-End Developer Certificate",
        resource_type: "certification",
        provider: "Coursera / Meta",
        url: "https://www.coursera.org/professional-certificates/meta-front-end-developer",
        description: "Covers responsive web UI, JavaScript, React, and version control."
      }
    ]
  },
  {
    career_id: "python_development",
    domain: "Python Development",
    title: "Python Developer",
    core_skills: ["Python", "Programming fundamentals", "API development", "Testing", "Git"],
    technologies: ["Python", "FastAPI", "Django", "SQL", "Git"],
    interest_terms: ["python programming", "automation", "backend services", "scripting"],
    education_terms: ["computer science", "software engineering", "computer engineering", "information technology"],
    transferable_education_terms: ["engineering", "mathematics", "information systems"],
    goal_terms: ["python developer", "backend developer", "automation engineer"],
    job_roles: ["Python Developer", "Backend Developer", "Automation Engineer"],
    resources: [
      {
        resource_id: "res-py-1",
        title: "Official Python Tutorial",
        resource_type: "documentation",
        provider: "Python.org",
        url: "https://docs.python.org/3/tutorial/",
        description: "Core Python syntax, data structures, modules, and standard library."
      },
      {
        resource_id: "res-py-2",
        title: "FastAPI User Guide",
        resource_type: "documentation",
        provider: "FastAPI",
        url: "https://fastapi.tiangolo.com/tutorial/",
        description: "Building typed REST APIs with validation and automated testing."
      }
    ],
    certifications: [
      {
        resource_id: "cert-py-1",
        title: "PCAP — Certified Associate in Python Programming",
        resource_type: "certification",
        provider: "Python Institute",
        url: "https://pythoninstitute.org/pcap",
        description: "Validates intermediate Python language proficiency and OOP."
      }
    ]
  },
  {
    career_id: "java_development",
    domain: "Java Development",
    title: "Java Developer",
    core_skills: ["Java", "Object-oriented programming", "Data structures", "SQL", "Testing"],
    technologies: ["Java", "Spring Boot", "Maven", "SQL", "Git"],
    interest_terms: ["java programming", "enterprise software", "backend systems", "object-oriented design"],
    education_terms: ["computer science", "software engineering", "computer engineering", "information technology"],
    transferable_education_terms: ["engineering", "information systems", "mathematics"],
    goal_terms: ["java developer", "spring developer", "enterprise application developer"],
    job_roles: ["Java Developer", "Backend Developer", "Application Developer"],
    resources: [
      {
        resource_id: "res-java-1",
        title: "Dev.java — Learn Java",
        resource_type: "documentation",
        provider: "Oracle",
        url: "https://dev.java/learn/",
        description: "Official tutorials for modern Java fundamentals, collections, and streams."
      },
      {
        resource_id: "res-java-2",
        title: "Spring Boot Guides",
        resource_type: "documentation",
        provider: "Spring",
        url: "https://spring.io/guides",
        description: "Practical guides for building REST services and data-backed Java apps."
      }
    ],
    certifications: [
      {
        resource_id: "cert-java-1",
        title: "Oracle Certified Professional: Java SE Developer",
        resource_type: "certification",
        provider: "Oracle",
        url: "https://education.oracle.com/java",
        description: "Industry-recognized credential for core Java engineering."
      }
    ]
  },
  {
    career_id: "data_analytics",
    domain: "Data Analytics",
    title: "Data Analyst",
    core_skills: ["SQL", "Data cleaning", "Statistics", "Data visualization", "Spreadsheet analysis"],
    technologies: ["SQL", "Python", "Pandas", "Excel", "Power BI", "Tableau"],
    interest_terms: ["analyzing data", "business insights", "reporting", "data visualization"],
    education_terms: ["data analytics", "statistics", "mathematics", "economics", "computer science"],
    transferable_education_terms: ["business", "finance", "engineering"],
    goal_terms: ["data analyst", "business intelligence", "analytics", "reporting"],
    job_roles: ["Data Analyst", "Business Intelligence Analyst", "Reporting Analyst"],
    resources: [
      {
        resource_id: "res-da-1",
        title: "SQLBolt Interactive Lessons",
        resource_type: "course",
        provider: "SQLBolt",
        url: "https://sqlbolt.com/",
        description: "Hands-on SQL querying, joins, aggregations, and filtering exercises."
      },
      {
        resource_id: "res-da-2",
        title: "Kaggle Pandas & Data Visualization",
        resource_type: "course",
        provider: "Kaggle",
        url: "https://www.kaggle.com/learn",
        description: "Practical Python notebooks for cleaning and charting real datasets."
      }
    ],
    certifications: [
      {
        resource_id: "cert-da-1",
        title: "Google Data Analytics Professional Certificate",
        resource_type: "certification",
        provider: "Google / Coursera",
        url: "https://www.coursera.org/professional-certificates/google-data-analytics",
        description: "Covers spreadsheets, SQL, data cleaning, and visualization."
      }
    ]
  },
  {
    career_id: "data_science",
    domain: "Data Science",
    title: "Data Scientist",
    core_skills: ["Python", "Statistics", "Data cleaning", "Machine learning", "Data visualization"],
    technologies: ["Python", "Pandas", "NumPy", "scikit-learn", "SQL", "Jupyter"],
    interest_terms: ["statistical analysis", "predictive modeling", "research with data", "experimentation"],
    education_terms: ["data science", "statistics", "mathematics", "computer science", "economics"],
    transferable_education_terms: ["engineering", "physics", "business"],
    goal_terms: ["data scientist", "quantitative analyst", "predictive analytics"],
    job_roles: ["Data Scientist", "Quantitative Analyst", "Decision Scientist"],
    resources: [
      {
        resource_id: "res-ds-1",
        title: "scikit-learn User Guide",
        resource_type: "documentation",
        provider: "scikit-learn",
        url: "https://scikit-learn.org/stable/user_guide.html",
        description: "Practical guide to supervised learning, model selection, and evaluation."
      }
    ],
    certifications: [
      {
        resource_id: "cert-ds-1",
        title: "IBM Data Science Professional Certificate",
        resource_type: "certification",
        provider: "IBM / Coursera",
        url: "https://www.coursera.org/professional-certificates/ibm-data-science",
        description: "Covers Python, SQL, exploratory analysis, and applied machine learning."
      }
    ]
  },
  {
    career_id: "artificial_intelligence",
    domain: "Artificial Intelligence",
    title: "AI Engineer",
    core_skills: ["Python", "Programming fundamentals", "Machine learning", "Data handling", "Model evaluation"],
    technologies: ["Python", "PyTorch", "TensorFlow", "APIs", "SQL"],
    interest_terms: ["artificial intelligence", "intelligent applications", "language models", "automation"],
    education_terms: ["computer science", "artificial intelligence", "mathematics", "data science", "engineering"],
    transferable_education_terms: ["statistics", "physics", "information technology"],
    goal_terms: ["ai engineer", "artificial intelligence", "intelligent systems"],
    job_roles: ["AI Engineer", "Applied AI Developer", "AI Application Developer"],
    resources: [
      {
        resource_id: "res-ai-1",
        title: "Google Machine Learning Crash Course",
        resource_type: "course",
        provider: "Google",
        url: "https://developers.google.com/machine-learning/crash-course",
        description: "Interactive introduction to ML fundamentals, neural networks, and model evaluation."
      }
    ],
    certifications: [
      {
        resource_id: "cert-ai-1",
        title: "Google Cloud Generative AI Leader",
        resource_type: "certification",
        provider: "Google Cloud",
        url: "https://cloud.google.com/learn/certification",
        description: "Validates applied AI architecture, evaluation, and responsible deployment."
      }
    ]
  },
  {
    career_id: "machine_learning",
    domain: "Machine Learning",
    title: "Machine Learning Engineer",
    core_skills: ["Python", "Statistics", "Machine learning", "Data preparation", "Model evaluation"],
    technologies: ["Python", "scikit-learn", "PyTorch", "TensorFlow", "SQL"],
    interest_terms: ["machine learning", "predictive models", "model experimentation", "applied statistics"],
    education_terms: ["computer science", "machine learning", "statistics", "mathematics", "data science"],
    transferable_education_terms: ["engineering", "physics", "information technology"],
    goal_terms: ["machine learning engineer", "ml engineer", "model development"],
    job_roles: ["Machine Learning Engineer", "ML Research Engineer", "Applied Scientist"],
    resources: [
      {
        resource_id: "res-ml-1",
        title: "PyTorch Official Tutorials",
        resource_type: "documentation",
        provider: "PyTorch",
        url: "https://pytorch.org/tutorials/",
        description: "Hands-on tutorials for training, evaluating, and exporting deep learning models."
      }
    ],
    certifications: [
      {
        resource_id: "cert-ml-1",
        title: "Google Cloud Professional Machine Learning Engineer",
        resource_type: "certification",
        provider: "Google Cloud",
        url: "https://cloud.google.com/learn/certification/machine-learning-engineer",
        description: "Validates end-to-end ML pipeline design, training, and production monitoring."
      }
    ]
  },
  {
    career_id: "cloud_computing",
    domain: "Cloud Computing",
    title: "Cloud Engineer",
    core_skills: ["Linux", "Networking fundamentals", "Cloud concepts", "Scripting", "Security fundamentals"],
    technologies: ["AWS", "Azure", "Google Cloud", "Linux", "Terraform"],
    interest_terms: ["cloud infrastructure", "scalable systems", "platform engineering", "distributed systems"],
    education_terms: ["computer science", "information technology", "cloud computing", "computer engineering"],
    transferable_education_terms: ["engineering", "networking", "information systems"],
    goal_terms: ["cloud engineer", "cloud administrator", "cloud infrastructure"],
    job_roles: ["Cloud Engineer", "Cloud Administrator", "Platform Engineer"],
    resources: [
      {
        resource_id: "res-cloud-1",
        title: "Google Cloud Skills Boost",
        resource_type: "course",
        provider: "Google Cloud",
        url: "https://www.cloudskillsboost.google/",
        description: "Hands-on cloud architecture, IAM, networking, and deployment labs."
      }
    ],
    certifications: [
      {
        resource_id: "cert-cloud-1",
        title: "Associate Cloud Engineer",
        resource_type: "certification",
        provider: "Google Cloud",
        url: "https://cloud.google.com/learn/certification/cloud-engineer",
        description: "Validates deploying, monitoring, and managing cloud environments."
      }
    ]
  },
  {
    career_id: "devops",
    domain: "DevOps",
    title: "DevOps Engineer",
    core_skills: ["Linux", "Scripting", "CI/CD", "Cloud concepts", "Monitoring"],
    technologies: ["Linux", "Docker", "Kubernetes", "Terraform", "GitHub Actions"],
    interest_terms: ["automation", "deployment pipelines", "reliable systems", "infrastructure as code"],
    education_terms: ["computer science", "information technology", "computer engineering", "software engineering"],
    transferable_education_terms: ["engineering", "networking", "information systems"],
    goal_terms: ["devops engineer", "site reliability", "release automation"],
    job_roles: ["DevOps Engineer", "Site Reliability Engineer", "Release Engineer"],
    resources: [
      {
        resource_id: "res-devops-1",
        title: "Docker Getting Started Guide",
        resource_type: "documentation",
        provider: "Docker",
        url: "https://docs.docker.com/get-started/",
        description: "Container fundamentals, Dockerfiles, and multi-container compose workflows."
      }
    ],
    certifications: [
      {
        resource_id: "cert-devops-1",
        title: "Certified Kubernetes Administrator (CKA)",
        resource_type: "certification",
        provider: "CNCF",
        url: "https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/",
        description: "Performance-based credential for container orchestration and cluster operations."
      }
    ]
  },
  {
    career_id: "cybersecurity",
    domain: "Cybersecurity",
    title: "Cybersecurity Analyst",
    core_skills: ["Networking fundamentals", "Linux", "Security fundamentals", "Risk analysis", "Incident response"],
    technologies: ["Linux", "Wireshark", "SIEM", "Python", "Network tools"],
    interest_terms: ["defending systems", "security analysis", "incident investigation", "digital safety"],
    education_terms: ["cybersecurity", "computer science", "information technology", "information security"],
    transferable_education_terms: ["networking", "engineering", "information systems"],
    goal_terms: ["cybersecurity analyst", "security operations", "incident response"],
    job_roles: ["Cybersecurity Analyst", "SOC Analyst", "Security Operations Analyst"],
    resources: [
      {
        resource_id: "res-sec-1",
        title: "OWASP Top 10 & Application Security Guide",
        resource_type: "documentation",
        provider: "OWASP",
        url: "https://owasp.org/www-project-top-ten/",
        description: "Core web security vulnerability classes and secure engineering defenses."
      }
    ],
    certifications: [
      {
        resource_id: "cert-sec-1",
        title: "CompTIA Security+",
        resource_type: "certification",
        provider: "CompTIA",
        url: "https://www.comptia.org/certifications/security",
        description: "Baseline cybersecurity certification covering threats, architecture, and operations."
      }
    ]
  },
  {
    career_id: "networking",
    domain: "Networking",
    title: "Network Engineer",
    core_skills: ["Networking fundamentals", "Troubleshooting", "Network security", "Linux", "Documentation"],
    technologies: ["TCP/IP", "Cisco", "Wireshark", "Linux", "Network monitoring"],
    interest_terms: ["computer networks", "connectivity", "network troubleshooting", "network security"],
    education_terms: ["networking", "computer engineering", "information technology", "telecommunications"],
    transferable_education_terms: ["engineering", "computer science", "information systems"],
    goal_terms: ["network engineer", "network administrator", "network operations"],
    job_roles: ["Network Engineer", "Network Administrator", "Network Operations Engineer"],
    resources: [
      {
        resource_id: "res-net-1",
        title: "Cisco Networking Academy — Networking Basics",
        resource_type: "course",
        provider: "Cisco",
        url: "https://www.netacad.com/",
        description: "Routing, switching, IP addressing, and diagnostic fundamentals."
      }
    ],
    certifications: [
      {
        resource_id: "cert-net-1",
        title: "Cisco Certified Network Associate (CCNA)",
        resource_type: "certification",
        provider: "Cisco",
        url: "https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccna/index.html",
        description: "Foundational credential for enterprise networking and IP services."
      }
    ]
  },
  {
    career_id: "database_administration",
    domain: "Database Administration",
    title: "Database Administrator",
    core_skills: ["SQL", "Database design", "Backup and recovery", "Performance tuning", "Data security"],
    technologies: ["PostgreSQL", "MySQL", "SQL Server", "Linux", "Monitoring"],
    interest_terms: ["data systems", "database reliability", "data integrity", "query performance"],
    education_terms: ["computer science", "database administration", "information technology", "information systems"],
    transferable_education_terms: ["engineering", "data analytics", "mathematics"],
    goal_terms: ["database administrator", "database engineer", "database reliability"],
    job_roles: ["Database Administrator", "Database Engineer", "Database Reliability Engineer"],
    resources: [
      {
        resource_id: "res-dba-1",
        title: "PostgreSQL Official Documentation",
        resource_type: "documentation",
        provider: "PostgreSQL",
        url: "https://www.postgresql.org/docs/",
        description: "Schema design, indexing, query plans, replication, and backup procedures."
      }
    ],
    certifications: [
      {
        resource_id: "cert-dba-1",
        title: "Google Cloud Professional Cloud Database Engineer",
        resource_type: "certification",
        provider: "Google Cloud",
        url: "https://cloud.google.com/learn/certification/cloud-database-engineer",
        description: "Validates designing, migrating, and operating managed relational and NoSQL databases."
      }
    ]
  },
  {
    career_id: "ui_ux_design",
    domain: "UI/UX Design",
    title: "UI/UX Designer",
    core_skills: ["User research", "Wireframing", "Prototyping", "Visual design", "Accessibility"],
    technologies: ["Figma", "HTML", "CSS", "Design systems", "Prototyping tools"],
    interest_terms: ["user experience", "visual design", "human-centered design", "interface design"],
    education_terms: ["design", "human-computer interaction", "visual communication", "interaction design"],
    transferable_education_terms: ["psychology", "computer science", "business"],
    goal_terms: ["ui designer", "ux designer", "product designer", "interaction designer"],
    job_roles: ["UI/UX Designer", "Product Designer", "Interaction Designer"],
    resources: [
      {
        resource_id: "res-ux-1",
        title: "Figma Learn — Design Systems & Prototyping",
        resource_type: "documentation",
        provider: "Figma",
        url: "https://help.figma.com/hc/en-us/categories/360002051613",
        description: "Interactive lessons on wireframing, auto-layout, and component libraries."
      }
    ],
    certifications: [
      {
        resource_id: "cert-ux-1",
        title: "Google UX Design Professional Certificate",
        resource_type: "certification",
        provider: "Google / Coursera",
        url: "https://www.coursera.org/professional-certificates/google-ux-design",
        description: "Covers user research, wireframes, usability testing, and portfolio case studies."
      }
    ]
  },
  {
    career_id: "mobile_app_development",
    domain: "Mobile App Development",
    title: "Mobile App Developer",
    core_skills: ["Mobile UI design", "API integration", "State management", "Testing", "Git"],
    technologies: ["Kotlin", "Swift", "Flutter", "React Native", "Firebase"],
    interest_terms: ["mobile apps", "android", "ios", "cross-platform mobile"],
    education_terms: ["computer science", "software engineering", "mobile development", "information technology"],
    transferable_education_terms: ["engineering", "design", "information systems"],
    goal_terms: ["mobile developer", "android developer", "ios developer", "app developer"],
    job_roles: ["Mobile App Developer", "Android Developer", "Cross-Platform Mobile Developer"],
    resources: [
      {
        resource_id: "res-mob-1",
        title: "Android Developers — Kotlin & Compose Basics",
        resource_type: "course",
        provider: "Google",
        url: "https://developer.android.com/courses/android-basics-compose/course",
        description: "Official path for building Android apps with Kotlin and Jetpack Compose."
      }
    ],
    certifications: [
      {
        resource_id: "cert-mob-1",
        title: "Associate Android Developer Study Path",
        resource_type: "certification",
        provider: "Google Developers",
        url: "https://developer.android.com/courses",
        description: "Structured validation of mobile architecture, UI state, and testing."
      }
    ]
  },
  {
    career_id: "testing_and_qa",
    domain: "Testing and QA",
    title: "QA Automation Engineer",
    core_skills: ["Test case design", "Automated testing", "Bug reporting", "API testing", "Git"],
    technologies: ["Playwright", "Selenium", "Postman", "Python", "JavaScript"],
    interest_terms: ["quality assurance", "software testing", "reliability", "test automation"],
    education_terms: ["computer science", "software engineering", "information technology", "quality engineering"],
    transferable_education_terms: ["engineering", "mathematics", "information systems"],
    goal_terms: ["qa engineer", "test engineer", "sdet", "quality assurance"],
    job_roles: ["QA Engineer", "QA Automation Engineer", "Software Development Engineer in Test"],
    resources: [
      {
        resource_id: "res-qa-1",
        title: "Playwright Documentation",
        resource_type: "documentation",
        provider: "Microsoft",
        url: "https://playwright.dev/docs/intro",
        description: "Modern end-to-end browser test automation and CI integration."
      }
    ],
    certifications: [
      {
        resource_id: "cert-qa-1",
        title: "ISTQB Certified Tester Foundation Level",
        resource_type: "certification",
        provider: "ISTQB",
        url: "https://www.istqb.org/certifications/certified-tester-foundation-level",
        description: "Globally recognized certification in software testing fundamentals."
      }
    ]
  }
];

const INTERVIEW_QUESTIONS = {
  hr: [
    { topic: "Self-introduction & goals", prompt: "Walk me through your academic background, a project you are proud of, and why this career path fits your goals." },
    { topic: "Team collaboration", prompt: "Tell me about a time you disagreed with a teammate on how to solve a problem. How did you reach a decision?" },
    { topic: "Handling setbacks", prompt: "Describe a deadline or technical goal you missed or nearly missed. What changed in your workflow afterward?" },
    { topic: "Learning agility", prompt: "How do you approach learning an unfamiliar tool or framework when you have limited time?" },
    { topic: "Prioritization", prompt: "When juggling coursework, projects, and exam deadlines, how do you decide what to tackle first?" },
    { topic: "Feedback & growth", prompt: "Share an example of constructive feedback you received and how you applied it." },
    { topic: "Ownership", prompt: "Describe a situation where you noticed a gap no one owned and stepped in to fix it." },
    { topic: "Adaptability", prompt: "Tell me about a time project requirements changed midway. How did you adjust your plan?" },
    { topic: "Communication", prompt: "How do you explain a technical trade-off to someone without an engineering background?" },
    { topic: "Career motivation", prompt: "What kind of engineering team and work environment helps you do your best work?" }
  ],
  technical: [
    { topic: "Data structures", prompt: "When would you choose a hash map over a balanced binary search tree, and what are the time complexity trade-offs?" },
    { topic: "API design", prompt: "How would you design a paginated REST API endpoint so it stays fast and consistent as records grow?" },
    { topic: "Debugging methodology", prompt: "An endpoint works locally but fails intermittently in production. Walk through how you isolate the root cause." },
    { topic: "Testing strategy", prompt: "How do you decide what to cover with unit tests versus integration tests in a backend service?" },
    { topic: "Concurrency & state", prompt: "What race conditions can happen when two users update the same record at once, and how do you prevent them?" },
    { topic: "Caching", prompt: "Where would you introduce caching in a read-heavy web app, and how do you handle cache invalidation?" },
    { topic: "Security basics", prompt: "What steps do you take to prevent injection attacks and unauthorized data access in an API?" },
    { topic: "System scaling", prompt: "How would you scale a single-server web app that starts hitting CPU and database bottlenecks?" },
    { topic: "Code maintainability", prompt: "What signs tell you a function or module needs refactoring, and how do you refactor safely?" },
    { topic: "Error handling", prompt: "How should an API handle upstream timeouts or partial failures without leaving user data inconsistent?" }
  ],
  python: [
    { topic: "Data model & mutability", prompt: "Explain the difference between mutable and immutable types in Python and why mutable default arguments cause bugs." },
    { topic: "Generators & memory", prompt: "When should you use a generator expression or `yield` instead of building a list in memory?" },
    { topic: "Async & concurrency", prompt: "Compare `asyncio`, `threading`, and `multiprocessing` in Python. Which fits I/O-bound vs CPU-bound workloads?" },
    { topic: "Decorators & context managers", prompt: "How do context managers (`with` statements) prevent resource leaks, and how would you write a custom one?" },
    { topic: "Testing & typing", prompt: "How do type hints and `pytest` fixtures improve reliability in a Python backend?" },
    { topic: "Virtual environments & packaging", prompt: "How do you manage dependencies reproducibly across local development and deployment in Python?" },
    { topic: "Performance profiling", prompt: "A Python data-processing script is running slowly. How do you profile it and optimize the bottleneck?" }
  ],
  java: [
    { topic: "OOP & interfaces", prompt: "When should you prefer composition and interfaces over class inheritance in Java?" },
    { topic: "Collections & equals/hashCode", prompt: "Why must `equals()` and `hashCode()` stay consistent when using objects as keys in a `HashMap`?" },
    { topic: "JVM memory & GC", prompt: "Explain the difference between stack and heap memory in the JVM and common causes of memory leaks." },
    { topic: "Exceptions", prompt: "How do checked and unchecked exceptions differ in Java, and when should you use each?" },
    { topic: "Streams & lambdas", prompt: "What are the benefits and caveats of using Java Streams compared to explicit loops?" },
    { topic: "Spring Boot architecture", prompt: "How does dependency injection work in Spring Boot, and why does it make services easier to test?" }
  ],
  web_development: [
    { topic: "Browser rendering & DOM", prompt: "Explain what happens from the moment a user types a URL until the page renders interactively in the browser." },
    { topic: "Authentication & storage", prompt: "Compare storing auth tokens in memory vs `localStorage` vs `HttpOnly` cookies from a security perspective." },
    { topic: "Async JavaScript", prompt: "Explain how the JavaScript event loop schedules microtasks (Promises) versus macrotasks (`setTimeout`)." },
    { topic: "Accessibility & semantics", prompt: "What practical steps make a single-page web app accessible to keyboard and screen-reader users?" },
    { topic: "CORS & HTTP", prompt: "Why do browsers enforce CORS, and what triggers a preflight `OPTIONS` request?" },
    { topic: "Performance", prompt: "How would you diagnose and improve slow initial load time on a content-rich web application?" }
  ],
  database: [
    { topic: "Indexing", prompt: "How does a B-tree index speed up queries, and why can adding too many indexes hurt write performance?" },
    { topic: "Normalization vs denormalization", prompt: "When should you normalize tables to third normal form versus intentionally denormalizing?" },
    { topic: "Transactions & ACID", prompt: "Explain ACID properties and give a real example where a missing transaction causes corrupted state." },
    { topic: "SQL vs NoSQL", prompt: "How do you decide between a relational database like PostgreSQL and a document store like Firestore?" },
    { topic: "Query optimization", prompt: "A `SELECT` query with two `JOIN`s is timing out. How do you use `EXPLAIN` to diagnose and fix it?" }
  ],
  cloud_computing: [
    { topic: "IAM & least privilege", prompt: "How do you apply the principle of least privilege when configuring service accounts and IAM roles?" },
    { topic: "Compute models", prompt: "Compare VMs, containers (Cloud Run/ECS), and serverless functions. How do you choose between them?" },
    { topic: "High availability", prompt: "How do you architect a web service to survive a single zone failure without losing user data?" },
    { topic: "Observability", prompt: "What logs, metrics, and alerts do you set up before launching a service to production?" },
    { topic: "Cost management", prompt: "What common cloud misconfigurations cause unexpected bills, and how do you guard against them?" }
  ],
  devops: [
    { topic: "CI/CD pipelines", prompt: "Walk through the stages of a reliable CI/CD pipeline from pull request to production deployment." },
    { topic: "Containers & Docker", prompt: "How do multi-stage Docker builds improve image size and security?" },
    { topic: "Zero-downtime deploys", prompt: "Compare rolling updates, blue-green deployments, and canary releases." },
    { topic: "Infrastructure as Code", prompt: "Why is Infrastructure as Code preferred over manual console changes, and how do you manage state safely?" },
    { topic: "Incident response", prompt: "Production latency suddenly triples after a release. What are your first three actions?" }
  ],
  networking: [
    { topic: "TCP vs UDP", prompt: "Compare TCP and UDP and give concrete examples where each protocol is the right fit." },
    { topic: "DNS & TLS", prompt: "Walk through DNS resolution and the TLS handshake when establishing an HTTPS connection." },
    { topic: "Subnetting & NAT", prompt: "Explain how private subnets, NAT gateways, and public load balancers work together in a VPC." },
    { topic: "Troubleshooting", prompt: "A client cannot reach an API server. Which commands and OSI layers do you check in order?" },
    { topic: "HTTP/2 & load balancing", prompt: "How does a Layer 7 load balancer differ from a Layer 4 load balancer?" }
  ],
  cybersecurity: [
    { topic: "OWASP risks", prompt: "Explain how SQL injection and XSS work, and the primary engineering controls that prevent each." },
    { topic: "Auth & session hardening", prompt: "What defenses protect a login flow against credential stuffing and token theft?" },
    { topic: "Threat modeling", prompt: "How do you identify trust boundaries and prioritize security risks in a new web feature?" },
    { topic: "Incident triage", prompt: "You notice repeated unauthorized API requests from an internal service token. How do you contain and investigate it?" },
    { topic: "Secrets management", prompt: "Why should API keys never be committed to Git, and how should secrets be injected at runtime?" }
  ],
  project_based: [
    { topic: "Architecture decisions", prompt: "Describe the architecture of your most significant project and one major technical trade-off you made." },
    { topic: "Data modeling", prompt: "How did you structure your project's data model, and what would you redesign knowing what you know now?" },
    { topic: "Hardest bug", prompt: "Walk through the most difficult bug you encountered in a project and how you verified the fix." },
    { topic: "Testing & edge cases", prompt: "Which failure modes or edge cases did you test in your project, and what gaps still remain?" },
    { topic: "Impact & metrics", prompt: "How did you measure whether your project solved the intended user problem?" }
  ]
};

module.exports = {
  CAREER_CATALOG,
  INTERVIEW_QUESTIONS
};
