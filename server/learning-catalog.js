const COURSE_CATEGORIES = [
  "Programming",
  "Web Development",
  "AI and Machine Learning",
  "Data Science",
  "Databases",
  "Cloud Computing",
  "DevOps",
  "Cybersecurity",
  "Networking",
  "Software Testing",
  "UI/UX Design"
];

const VERIFIED_COURSES = [
  // --- Programming ---
  {
    course_id: "course-cs50x",
    title: "CS50's Introduction to Computer Science",
    provider: "Harvard / edX",
    description: "Foundational computer science course covering algorithms, data structures, C, Python, SQL, and web engineering.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Programming fundamentals", "Algorithms", "Data structures", "Python", "SQL", "Problem solving"],
    difficulty: "beginner",
    duration: "11 weeks (self-paced)",
    duration_hours: 100,
    pricing: "free",
    is_free: true,
    prerequisites: ["No prior programming experience required"],
    url: "https://cs50.harvard.edu/x/",
    related_roadmap_ids: ["python-developer", "java-developer", "backend-developer", "full-stack-developer"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-python-official",
    title: "Official Python 3 Tutorial",
    provider: "Python.org",
    description: "Authoritative guide to Python syntax, functions, control flow, data structures, modules, OOP, and standard library.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Python", "Python Functions", "Data structures", "Object-oriented programming", "Modules"],
    difficulty: "beginner",
    duration: "15 hours",
    duration_hours: 15,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic computer literacy"],
    url: "https://docs.python.org/3/tutorial/",
    related_roadmap_ids: ["python-developer", "backend-developer", "ai-and-machine-learning", "data-science", "data-analytics"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-cs50p",
    title: "CS50's Introduction to Programming with Python",
    provider: "Harvard",
    description: "Structured Python course covering functions, variables, conditionals, loops, exceptions, unit tests, file I/O, and OOP.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Python", "Python Functions", "Unit Testing", "Object-oriented programming", "File I/O"],
    difficulty: "beginner",
    duration: "9 weeks",
    duration_hours: 45,
    pricing: "free",
    is_free: true,
    prerequisites: ["No prior programming experience required"],
    url: "https://cs50.harvard.edu/python/",
    related_roadmap_ids: ["python-developer", "data-science", "ai-and-machine-learning"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-python-pcap",
    title: "PCAP — Certified Associate in Python Programming",
    provider: "Python Institute",
    description: "Structured certification pathway validating intermediate Python programming, modules, exceptions, and object-oriented design.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Python", "Object-oriented programming", "Modules", "Exception handling"],
    difficulty: "intermediate",
    duration: "6 weeks",
    duration_hours: 40,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Core Python syntax and functions"],
    url: "https://pythoninstitute.org/pcap",
    related_roadmap_ids: ["python-developer"],
    format: "certification",
    is_published: true
  },
  {
    course_id: "course-dev-java",
    title: "Dev.java — Learn Java",
    provider: "Oracle",
    description: "Official modern Java tutorials covering language basics, OOP, generics, collections, lambdas, streams, and concurrency.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Java", "Object-oriented programming", "Collections", "Streams", "Concurrency"],
    difficulty: "beginner",
    duration: "25 hours",
    duration_hours: 25,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic computer literacy"],
    url: "https://dev.java/learn/",
    related_roadmap_ids: ["java-developer", "backend-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-oracle-java-cert",
    title: "Oracle Certified Professional: Java SE Developer",
    provider: "Oracle",
    description: "Industry-recognized Java certification track covering core APIs, streams, concurrency, modules, and JDBC.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Java", "Streams", "Concurrency", "JDBC", "Object-oriented programming"],
    difficulty: "advanced",
    duration: "8 weeks",
    duration_hours: 60,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Intermediate Java programming experience"],
    url: "https://education.oracle.com/java",
    related_roadmap_ids: ["java-developer"],
    format: "certification",
    is_published: true
  },
  {
    course_id: "course-pro-git",
    title: "Pro Git Book",
    provider: "Git SCM",
    description: "Official comprehensive guide to Git version control, branching, rebasing, pull requests, and collaboration workflows.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Git", "Version control", "Branching", "Collaboration"],
    difficulty: "beginner",
    duration: "10 hours",
    duration_hours: 10,
    pricing: "free",
    is_free: true,
    prerequisites: ["Command line basics"],
    url: "https://git-scm.com/book/en/v2",
    related_roadmap_ids: ["python-developer", "java-developer", "frontend-developer", "backend-developer", "full-stack-developer", "devops-engineer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-github-foundations",
    title: "GitHub Foundations Certification Path",
    provider: "Microsoft Learn / GitHub",
    description: "Structured modules validating Git basics, GitHub collaboration, pull requests, Actions, and repository security.",
    thumbnail: null,
    category: "Programming",
    skills_covered: ["Git", "GitHub", "Collaboration", "Code review"],
    difficulty: "beginner",
    duration: "12 hours",
    duration_hours: 12,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Basic Git usage"],
    url: "https://learn.microsoft.com/en-us/credentials/certifications/github-foundations/",
    related_roadmap_ids: ["python-developer", "full-stack-developer", "devops-engineer"],
    format: "certification",
    is_published: true
  },

  // --- Web Development ---
  {
    course_id: "course-mdn-learn",
    title: "MDN Web Docs — Learn Web Development",
    provider: "Mozilla",
    description: "Structured tutorials covering semantic HTML, responsive CSS, modern JavaScript, accessibility, and Web APIs.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["HTML", "CSS", "JavaScript", "DOM", "Accessibility", "Web APIs"],
    difficulty: "beginner",
    duration: "40 hours",
    duration_hours: 40,
    pricing: "free",
    is_free: true,
    prerequisites: ["No prior web experience required"],
    url: "https://developer.mozilla.org/en-US/docs/Learn",
    related_roadmap_ids: ["frontend-developer", "full-stack-developer", "ui-ux-designer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-react-official",
    title: "React Official Learn Guide",
    provider: "React",
    description: "Interactive official documentation teaching React components, state, effects, custom hooks, and UI architecture.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["React", "JavaScript", "Component architecture", "State management"],
    difficulty: "intermediate",
    duration: "20 hours",
    duration_hours: 20,
    pricing: "free",
    is_free: true,
    prerequisites: ["HTML", "CSS", "Modern JavaScript"],
    url: "https://react.dev/learn",
    related_roadmap_ids: ["frontend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-typescript-handbook",
    title: "The TypeScript Handbook",
    provider: "TypeScript",
    description: "Official guide to static typing, interfaces, generics, narrowing, and scalable JavaScript engineering with TypeScript.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["TypeScript", "JavaScript", "Type systems"],
    difficulty: "intermediate",
    duration: "14 hours",
    duration_hours: 14,
    pricing: "free",
    is_free: true,
    prerequisites: ["JavaScript fundamentals"],
    url: "https://www.typescriptlang.org/docs/handbook/intro.html",
    related_roadmap_ids: ["frontend-developer", "backend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-fullstack-open",
    title: "Full Stack Open",
    provider: "University of Helsinki",
    description: "In-depth modern web development course covering React, Node.js, Express, REST APIs, GraphQL, TypeScript, testing, and CI/CD.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["React", "Node.js", "Express", "REST APIs", "Testing", "TypeScript", "Databases"],
    difficulty: "intermediate",
    duration: "12 weeks",
    duration_hours: 120,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic programming", "HTML/CSS/JS basics"],
    url: "https://fullstackopen.com/en/",
    related_roadmap_ids: ["full-stack-developer", "frontend-developer", "backend-developer"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-fastapi-guide",
    title: "FastAPI Official User Guide",
    provider: "FastAPI",
    description: "Hands-on tutorial for building typed Python REST APIs with Pydantic validation, dependency injection, auth, and testing.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["Python", "FastAPI", "REST APIs", "API Security", "Testing"],
    difficulty: "intermediate",
    duration: "16 hours",
    duration_hours: 16,
    pricing: "free",
    is_free: true,
    prerequisites: ["Python fundamentals", "HTTP basics"],
    url: "https://fastapi.tiangolo.com/tutorial/",
    related_roadmap_ids: ["python-developer", "backend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-spring-guides",
    title: "Spring Boot Official Guides",
    provider: "Spring",
    description: "Practical task-focused guides for building RESTful services, Spring Data JPA persistence, and Spring Security.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["Java", "Spring Boot", "REST APIs", "JPA", "Backend security"],
    difficulty: "intermediate",
    duration: "24 hours",
    duration_hours: 24,
    pricing: "free",
    is_free: true,
    prerequisites: ["Core Java", "SQL basics"],
    url: "https://spring.io/guides",
    related_roadmap_ids: ["java-developer", "backend-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-nodejs-learn",
    title: "Node.js Official Learn Guides",
    provider: "Node.js",
    description: "Official tutorials covering asynchronous JavaScript, event loop, HTTP servers, streams, security, and production diagnostics.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["Node.js", "JavaScript", "REST APIs", "Asynchronous programming"],
    difficulty: "intermediate",
    duration: "16 hours",
    duration_hours: 16,
    pricing: "free",
    is_free: true,
    prerequisites: ["JavaScript fundamentals"],
    url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs",
    related_roadmap_ids: ["backend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-meta-frontend",
    title: "Meta Front-End Developer Professional Certificate",
    provider: "Coursera / Meta",
    description: "Structured curriculum covering responsive UI, JavaScript, React, UX fundamentals, and a capstone portfolio web app.",
    thumbnail: null,
    category: "Web Development",
    skills_covered: ["HTML", "CSS", "JavaScript", "React", "UI/UX", "Version control"],
    difficulty: "beginner",
    duration: "7 months (6 hrs/week)",
    duration_hours: 160,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Basic computer literacy"],
    url: "https://www.coursera.org/professional-certificates/meta-front-end-developer",
    related_roadmap_ids: ["frontend-developer", "full-stack-developer"],
    format: "certification",
    is_published: true
  },

  // --- AI and Machine Learning ---
  {
    course_id: "course-google-mlcc",
    title: "Google Machine Learning Crash Course",
    provider: "Google",
    description: "Interactive introduction to supervised learning, loss functions, neural networks, embeddings, LLMs, and model evaluation.",
    thumbnail: null,
    category: "AI and Machine Learning",
    skills_covered: ["Machine learning", "Neural networks", "Model evaluation", "Feature engineering"],
    difficulty: "beginner",
    duration: "15 hours",
    duration_hours: 15,
    pricing: "free",
    is_free: true,
    prerequisites: ["Python basics", "High-school algebra"],
    url: "https://developers.google.com/machine-learning/crash-course",
    related_roadmap_ids: ["ai-and-machine-learning", "data-science"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-pytorch-tutorials",
    title: "PyTorch Official Tutorials",
    provider: "PyTorch",
    description: "Hands-on tutorials covering tensors, autograd, neural networks, computer vision, NLP, and model deployment.",
    thumbnail: null,
    category: "AI and Machine Learning",
    skills_covered: ["PyTorch", "Deep learning", "Neural networks", "Model training"],
    difficulty: "intermediate",
    duration: "30 hours",
    duration_hours: 30,
    pricing: "free",
    is_free: true,
    prerequisites: ["Python", "NumPy", "Basic ML concepts"],
    url: "https://pytorch.org/tutorials/",
    related_roadmap_ids: ["ai-and-machine-learning", "data-science"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-huggingface-nlp",
    title: "Hugging Face LLM & NLP Course",
    provider: "Hugging Face",
    description: "Practical course on Transformer architectures, tokenization, fine-tuning, datasets, and evaluating language models.",
    thumbnail: null,
    category: "AI and Machine Learning",
    skills_covered: ["Transformers", "NLP", "LLMs", "Fine-tuning", "Python"],
    difficulty: "intermediate",
    duration: "25 hours",
    duration_hours: 25,
    pricing: "free",
    is_free: true,
    prerequisites: ["Python", "Basic deep learning"],
    url: "https://huggingface.co/learn/llm-course/chapter1/1",
    related_roadmap_ids: ["ai-and-machine-learning"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-gcp-ml-cert",
    title: "Google Cloud Professional Machine Learning Engineer",
    provider: "Google Cloud",
    description: "Certification track validating end-to-end ML architecture, MLOps pipelines, training, and production model monitoring.",
    thumbnail: null,
    category: "AI and Machine Learning",
    skills_covered: ["MLOps", "Model deployment", "Machine learning", "Cloud ML"],
    difficulty: "advanced",
    duration: "8 weeks",
    duration_hours: 60,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Applied ML experience", "Cloud basics"],
    url: "https://cloud.google.com/learn/certification/machine-learning-engineer",
    related_roadmap_ids: ["ai-and-machine-learning", "cloud-computing"],
    format: "certification",
    is_published: true
  },

  // --- Data Science ---
  {
    course_id: "course-kaggle-learn",
    title: "Kaggle Learn — Pandas, Data Cleaning & Visualization",
    provider: "Kaggle",
    description: "Interactive notebook micro-courses covering Pandas, data cleaning, exploratory data analysis, and feature engineering.",
    thumbnail: null,
    category: "Data Science",
    skills_covered: ["Pandas", "Data cleaning", "Data visualization", "Feature engineering", "Python"],
    difficulty: "beginner",
    duration: "20 hours",
    duration_hours: 20,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic Python"],
    url: "https://www.kaggle.com/learn",
    related_roadmap_ids: ["data-science", "data-analytics", "ai-and-machine-learning"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-sklearn-guide",
    title: "scikit-learn Official User Guide",
    provider: "scikit-learn",
    description: "Detailed reference and examples for classification, regression, clustering, pipelines, cross-validation, and metrics.",
    thumbnail: null,
    category: "Data Science",
    skills_covered: ["scikit-learn", "Machine learning", "Model evaluation", "Statistics"],
    difficulty: "intermediate",
    duration: "24 hours",
    duration_hours: 24,
    pricing: "free",
    is_free: true,
    prerequisites: ["Python", "NumPy", "Pandas"],
    url: "https://scikit-learn.org/stable/user_guide.html",
    related_roadmap_ids: ["data-science", "ai-and-machine-learning"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-google-data-analytics",
    title: "Google Data Analytics Professional Certificate",
    provider: "Google / Coursera",
    description: "Job-ready analytics program covering spreadsheets, SQL, data cleaning, R/Python analysis, and dashboard storytelling.",
    thumbnail: null,
    category: "Data Science",
    skills_covered: ["Data cleaning", "SQL", "Spreadsheets", "Data visualization", "Business insights"],
    difficulty: "beginner",
    duration: "6 months (10 hrs/week)",
    duration_hours: 180,
    pricing: "paid",
    is_free: false,
    prerequisites: ["No prior analytics experience required"],
    url: "https://www.coursera.org/professional-certificates/google-data-analytics",
    related_roadmap_ids: ["data-analytics", "data-science"],
    format: "certification",
    is_published: true
  },
  {
    course_id: "course-ibm-data-science",
    title: "IBM Data Science Professional Certificate",
    provider: "IBM / Coursera",
    description: "Structured sequence covering Python, SQL, Jupyter notebooks, exploratory analysis, visualization, and applied machine learning.",
    thumbnail: null,
    category: "Data Science",
    skills_covered: ["Python", "SQL", "Statistics", "Machine learning", "Data visualization"],
    difficulty: "beginner",
    duration: "5 months (10 hrs/week)",
    duration_hours: 150,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Basic math literacy"],
    url: "https://www.coursera.org/professional-certificates/ibm-data-science",
    related_roadmap_ids: ["data-science", "data-analytics"],
    format: "certification",
    is_published: true
  },

  // --- Databases ---
  {
    course_id: "course-sqlbolt",
    title: "SQLBolt — Interactive SQL Lessons",
    provider: "SQLBolt",
    description: "Interactive browser-based exercises teaching SELECT queries, joins, aggregations, filtering, and schema modifications.",
    thumbnail: null,
    category: "Databases",
    skills_covered: ["SQL", "Joins", "Aggregations", "Database queries"],
    difficulty: "beginner",
    duration: "8 hours",
    duration_hours: 8,
    pricing: "free",
    is_free: true,
    prerequisites: ["No prior SQL required"],
    url: "https://sqlbolt.com/",
    related_roadmap_ids: ["database-administrator", "data-analytics", "data-science", "backend-developer", "full-stack-developer"],
    format: "tutorial",
    is_published: true
  },
  {
    course_id: "course-postgres-docs",
    title: "PostgreSQL Official Documentation & Tutorial",
    provider: "PostgreSQL",
    description: "Authoritative documentation covering relational modeling, ACID transactions, indexing, EXPLAIN plans, replication, and backups.",
    thumbnail: null,
    category: "Databases",
    skills_covered: ["PostgreSQL", "Indexing", "Performance tuning", "Backup and recovery", "Database design"],
    difficulty: "intermediate",
    duration: "30 hours",
    duration_hours: 30,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic SQL"],
    url: "https://www.postgresql.org/docs/",
    related_roadmap_ids: ["database-administrator", "backend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-gcp-database-cert",
    title: "Google Cloud Professional Cloud Database Engineer",
    provider: "Google Cloud",
    description: "Certification preparation covering high-availability managed databases, migrations, replication, security, and query tuning.",
    thumbnail: null,
    category: "Databases",
    skills_covered: ["Database reliability", "Migration", "Backup and recovery", "Performance tuning"],
    difficulty: "advanced",
    duration: "8 weeks",
    duration_hours: 50,
    pricing: "paid",
    is_free: false,
    prerequisites: ["SQL & database administration fundamentals"],
    url: "https://cloud.google.com/learn/certification/cloud-database-engineer",
    related_roadmap_ids: ["database-administrator", "cloud-computing"],
    format: "certification",
    is_published: true
  },

  // --- Cloud Computing ---
  {
    course_id: "course-gcp-skills-boost",
    title: "Google Cloud Skills Boost",
    provider: "Google Cloud",
    description: "Hands-on cloud labs and learning paths covering IAM, VPC networking, compute, serverless, and cloud architecture.",
    thumbnail: null,
    category: "Cloud Computing",
    skills_covered: ["Cloud architecture", "IAM", "Cloud networking", "Deployment"],
    difficulty: "beginner",
    duration: "35 hours",
    duration_hours: 35,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic Linux and networking"],
    url: "https://www.cloudskillsboost.google/",
    related_roadmap_ids: ["cloud-computing", "devops-engineer"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-aws-skill-builder",
    title: "AWS Skill Builder — Cloud Essentials & Solutions Architect Path",
    provider: "Amazon Web Services",
    description: "Official AWS learning portal covering EC2, S3, IAM, VPC, RDS, Lambda, CloudWatch, and Well-Architected best practices.",
    thumbnail: null,
    category: "Cloud Computing",
    skills_covered: ["AWS", "EC2", "S3", "IAM", "VPC", "Serverless"],
    difficulty: "beginner",
    duration: "40 hours",
    duration_hours: 40,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic IT and networking concepts"],
    url: "https://skillbuilder.aws/",
    related_roadmap_ids: ["aws-cloud-engineer", "cloud-computing", "devops-engineer"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-aws-saa-cert",
    title: "AWS Certified Solutions Architect — Associate",
    provider: "Amazon Web Services",
    description: "Official exam guide and training path validating resilient, secure, high-performing, and cost-optimized AWS architectures.",
    thumbnail: null,
    category: "Cloud Computing",
    skills_covered: ["AWS", "Cloud architecture", "Security", "High availability", "Networking"],
    difficulty: "intermediate",
    duration: "8 weeks",
    duration_hours: 65,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Hands-on AWS core services experience"],
    url: "https://aws.amazon.com/certification/certified-solutions-architect-associate/",
    related_roadmap_ids: ["aws-cloud-engineer", "cloud-computing"],
    format: "certification",
    is_published: true
  },
  {
    course_id: "course-ms-learn-azure",
    title: "Microsoft Learn — Azure Administrator (AZ-104) Learning Path",
    provider: "Microsoft Learn",
    description: "Official modular training covering Microsoft Entra ID, Azure virtual networking, storage, compute, ARM/Bicep, and monitoring.",
    thumbnail: null,
    category: "Cloud Computing",
    skills_covered: ["Azure", "Entra ID", "Azure Networking", "Virtual Machines", "Monitoring"],
    difficulty: "intermediate",
    duration: "38 hours",
    duration_hours: 38,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic cloud concepts and PowerShell/CLI"],
    url: "https://learn.microsoft.com/en-us/training/courses/az-104t00",
    related_roadmap_ids: ["azure-cloud-engineer", "cloud-computing"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-azure-az900",
    title: "Microsoft Certified: Azure Fundamentals (AZ-900)",
    provider: "Microsoft Learn",
    description: "Free self-paced modules and optional exam covering cloud models, core Azure services, governance, and cost management.",
    thumbnail: null,
    category: "Cloud Computing",
    skills_covered: ["Azure", "Cloud concepts", "Governance", "Security fundamentals"],
    difficulty: "beginner",
    duration: "14 hours",
    duration_hours: 14,
    pricing: "free",
    is_free: true,
    prerequisites: ["No prior cloud experience required"],
    url: "https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/",
    related_roadmap_ids: ["azure-cloud-engineer", "cloud-computing"],
    format: "course",
    is_published: true
  },

  // --- DevOps ---
  {
    course_id: "course-docker-started",
    title: "Docker Official Getting Started Guide",
    provider: "Docker",
    description: "Practical guide to containerization, multi-stage Dockerfiles, image security, volumes, networking, and Docker Compose.",
    thumbnail: null,
    category: "DevOps",
    skills_covered: ["Docker", "Containers", "Docker Compose", "Deployment"],
    difficulty: "beginner",
    duration: "12 hours",
    duration_hours: 12,
    pricing: "free",
    is_free: true,
    prerequisites: ["Command line basics"],
    url: "https://docs.docker.com/get-started/",
    related_roadmap_ids: ["devops-engineer", "backend-developer", "cloud-computing", "aws-cloud-engineer", "azure-cloud-engineer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-k8s-basics",
    title: "Kubernetes Official Tutorials & Basics",
    provider: "Kubernetes / CNCF",
    description: "Interactive tutorials covering pods, deployments, services, ConfigMaps, scaling, and rolling updates in Kubernetes.",
    thumbnail: null,
    category: "DevOps",
    skills_covered: ["Kubernetes", "Container orchestration", "Cluster operations"],
    difficulty: "intermediate",
    duration: "24 hours",
    duration_hours: 24,
    pricing: "free",
    is_free: true,
    prerequisites: ["Docker containers", "Linux basics"],
    url: "https://kubernetes.io/docs/tutorials/",
    related_roadmap_ids: ["devops-engineer", "cloud-computing", "aws-cloud-engineer", "azure-cloud-engineer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-terraform-learn",
    title: "HashiCorp Terraform Tutorials",
    provider: "HashiCorp",
    description: "Hands-on Infrastructure as Code tutorials covering providers, state management, modules, and multi-cloud provisioning.",
    thumbnail: null,
    category: "DevOps",
    skills_covered: ["Terraform", "Infrastructure as Code", "Cloud automation"],
    difficulty: "intermediate",
    duration: "18 hours",
    duration_hours: 18,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic cloud account familiarity"],
    url: "https://developer.hashicorp.com/terraform/tutorials",
    related_roadmap_ids: ["devops-engineer", "aws-cloud-engineer", "azure-cloud-engineer", "cloud-computing"],
    format: "tutorial",
    is_published: true
  },
  {
    course_id: "course-github-actions",
    title: "GitHub Actions CI/CD Documentation",
    provider: "GitHub",
    description: "Official guide to automated testing, build pipelines, secrets management, and deployment workflows.",
    thumbnail: null,
    category: "DevOps",
    skills_covered: ["CI/CD", "GitHub Actions", "Automation", "Release engineering"],
    difficulty: "beginner",
    duration: "10 hours",
    duration_hours: 10,
    pricing: "free",
    is_free: true,
    prerequisites: ["Git and GitHub basics"],
    url: "https://docs.github.com/en/actions",
    related_roadmap_ids: ["devops-engineer", "full-stack-developer", "software-testing"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-cncf-cka",
    title: "Certified Kubernetes Administrator (CKA)",
    provider: "CNCF / Linux Foundation",
    description: "Performance-based certification validating Kubernetes cluster installation, networking, troubleshooting, and security.",
    thumbnail: null,
    category: "DevOps",
    skills_covered: ["Kubernetes", "Linux", "Cluster troubleshooting", "Container security"],
    difficulty: "advanced",
    duration: "8 weeks",
    duration_hours: 60,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Docker", "Linux administration", "Kubernetes basics"],
    url: "https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/",
    related_roadmap_ids: ["devops-engineer"],
    format: "certification",
    is_published: true
  },

  // --- Cybersecurity ---
  {
    course_id: "course-owasp-top10",
    title: "OWASP Top 10 & Application Security Guide",
    provider: "OWASP",
    description: "Industry-standard reference on critical web security risks, broken access control, injection defenses, and secure coding.",
    thumbnail: null,
    category: "Cybersecurity",
    skills_covered: ["Application security", "OWASP Top 10", "Threat modeling", "Access control"],
    difficulty: "beginner",
    duration: "12 hours",
    duration_hours: 12,
    pricing: "free",
    is_free: true,
    prerequisites: ["HTTP and web basics"],
    url: "https://owasp.org/www-project-top-ten/",
    related_roadmap_ids: ["cybersecurity", "backend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-portswigger-academy",
    title: "Web Security Academy",
    provider: "PortSwigger",
    description: "Free hands-on security labs covering SQL injection, XSS, CSRF, authentication flaws, and API vulnerability testing.",
    thumbnail: null,
    category: "Cybersecurity",
    skills_covered: ["Web security", "Vulnerability assessment", "SQLi/XSS defense", "Security testing"],
    difficulty: "intermediate",
    duration: "40 hours",
    duration_hours: 40,
    pricing: "free",
    is_free: true,
    prerequisites: ["HTTP fundamentals", "Basic web concepts"],
    url: "https://portswigger.net/web-security",
    related_roadmap_ids: ["cybersecurity", "software-testing"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-comptia-secplus",
    title: "CompTIA Security+ Certification Path",
    provider: "CompTIA",
    description: "Baseline cybersecurity certification covering threats, cryptography, identity, security operations, and incident response.",
    thumbnail: null,
    category: "Cybersecurity",
    skills_covered: ["Security operations", "Incident response", "Risk management", "Network security"],
    difficulty: "intermediate",
    duration: "8 weeks",
    duration_hours: 60,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Networking basics", "Operating systems fundamentals"],
    url: "https://www.comptia.org/certifications/security",
    related_roadmap_ids: ["cybersecurity"],
    format: "certification",
    is_published: true
  },

  // --- Networking ---
  {
    course_id: "course-cisco-netacad",
    title: "Cisco Networking Academy — Networking Basics",
    provider: "Cisco",
    description: "Structured networking fundamentals covering OSI/TCP-IP layers, IPv4/IPv6 subnetting, routing, switching, and diagnostics.",
    thumbnail: null,
    category: "Networking",
    skills_covered: ["TCP/IP", "Subnetting", "Routing and switching", "Network troubleshooting"],
    difficulty: "beginner",
    duration: "22 hours",
    duration_hours: 22,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic computer literacy"],
    url: "https://www.netacad.com/",
    related_roadmap_ids: ["cybersecurity", "cloud-computing", "aws-cloud-engineer", "azure-cloud-engineer", "devops-engineer"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-cisco-ccna",
    title: "Cisco Certified Network Associate (CCNA)",
    provider: "Cisco",
    description: "Foundational credential validating enterprise networking, IP connectivity, security fundamentals, and network automation.",
    thumbnail: null,
    category: "Networking",
    skills_covered: ["Networking fundamentals", "IP services", "Network security", "Automation"],
    difficulty: "intermediate",
    duration: "10 weeks",
    duration_hours: 80,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Networking basics"],
    url: "https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccna/index.html",
    related_roadmap_ids: ["cybersecurity", "cloud-computing"],
    format: "certification",
    is_published: true
  },

  // --- Software Testing ---
  {
    course_id: "course-playwright-docs",
    title: "Playwright Official Testing Guide",
    provider: "Microsoft",
    description: "Modern end-to-end test automation guide covering locators, assertions, API testing, trace viewer, and CI integration.",
    thumbnail: null,
    category: "Software Testing",
    skills_covered: ["Playwright", "E2E automation", "API testing", "CI test pipelines"],
    difficulty: "intermediate",
    duration: "16 hours",
    duration_hours: 16,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic JavaScript or Python", "HTML/CSS selectors"],
    url: "https://playwright.dev/docs/intro",
    related_roadmap_ids: ["software-testing", "frontend-developer", "full-stack-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-pytest-docs",
    title: "pytest Official Documentation & Getting Started",
    provider: "pytest",
    description: "Authoritative guide to writing maintainable unit tests, fixtures, parametrization, mocking, and coverage checks in Python.",
    thumbnail: null,
    category: "Software Testing",
    skills_covered: ["pytest", "Unit Testing", "Fixtures", "Test automation"],
    difficulty: "beginner",
    duration: "10 hours",
    duration_hours: 10,
    pricing: "free",
    is_free: true,
    prerequisites: ["Python fundamentals"],
    url: "https://docs.pytest.org/en/stable/getting-started.html",
    related_roadmap_ids: ["software-testing", "python-developer", "backend-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-postman-academy",
    title: "Postman Academy — API Testing Fundamentals",
    provider: "Postman",
    description: "Hands-on API testing path covering collections, automated assertions, contract checks, environments, and Newman CI runs.",
    thumbnail: null,
    category: "Software Testing",
    skills_covered: ["API testing", "REST APIs", "Test automation", "Bug reporting"],
    difficulty: "beginner",
    duration: "12 hours",
    duration_hours: 12,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic HTTP request concepts"],
    url: "https://academy.postman.com/",
    related_roadmap_ids: ["software-testing", "backend-developer"],
    format: "course",
    is_published: true
  },
  {
    course_id: "course-istqb-ctfl",
    title: "ISTQB Certified Tester Foundation Level (CTFL) Syllabus",
    provider: "ISTQB",
    description: "Globally recognized syllabus covering test design techniques, test management, static testing, and defect lifecycle.",
    thumbnail: null,
    category: "Software Testing",
    skills_covered: ["Test case design", "Defect lifecycle", "QA fundamentals", "Static testing"],
    difficulty: "beginner",
    duration: "4 weeks",
    duration_hours: 30,
    pricing: "paid",
    is_free: false,
    prerequisites: ["Basic software development lifecycle understanding"],
    url: "https://www.istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/",
    related_roadmap_ids: ["software-testing"],
    format: "certification",
    is_published: true
  },

  // --- UI/UX Design ---
  {
    course_id: "course-figma-learn",
    title: "Figma Learn — Design Systems & Prototyping",
    provider: "Figma",
    description: "Official interactive lessons on wireframing, auto-layout, variants, interactive prototyping, and developer handoff.",
    thumbnail: null,
    category: "UI/UX Design",
    skills_covered: ["Figma", "Wireframing", "Prototyping", "Design systems"],
    difficulty: "beginner",
    duration: "14 hours",
    duration_hours: 14,
    pricing: "free",
    is_free: true,
    prerequisites: ["No prior design tools required"],
    url: "https://help.figma.com/hc/en-us/categories/360002051613",
    related_roadmap_ids: ["ui-ux-designer", "frontend-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-w3c-accessibility",
    title: "W3C WAI — Web Accessibility Fundamentals",
    provider: "W3C",
    description: "Official accessibility standards and practical guidelines covering WCAG contrast, keyboard navigation, and inclusive UI.",
    thumbnail: null,
    category: "UI/UX Design",
    skills_covered: ["Accessibility", "WCAG", "Inclusive design", "Usability"],
    difficulty: "beginner",
    duration: "10 hours",
    duration_hours: 10,
    pricing: "free",
    is_free: true,
    prerequisites: ["Basic web or UI familiarity"],
    url: "https://www.w3.org/WAI/fundamentals/",
    related_roadmap_ids: ["ui-ux-designer", "frontend-developer"],
    format: "documentation",
    is_published: true
  },
  {
    course_id: "course-google-ux",
    title: "Google UX Design Professional Certificate",
    provider: "Google / Coursera",
    description: "End-to-end UX curriculum covering user research, information architecture, wireframes, usability testing, and case studies.",
    thumbnail: null,
    category: "UI/UX Design",
    skills_covered: ["User research", "Wireframing", "Usability testing", "Prototyping", "Portfolio case studies"],
    difficulty: "beginner",
    duration: "6 months (10 hrs/week)",
    duration_hours: 180,
    pricing: "paid",
    is_free: false,
    prerequisites: ["No prior design experience required"],
    url: "https://www.coursera.org/professional-certificates/google-ux-design",
    related_roadmap_ids: ["ui-ux-designer"],
    format: "certification",
    is_published: true
  }
];

function makeTopic(topic_id, title, subtopics, exercises, assignment, recommended_course_ids) {
  return {
    topic_id,
    title,
    subtopics,
    exercises,
    assignment,
    recommended_course_ids
  };
}

const PREDEFINED_ROADMAPS = [
  {
    path_id: "python-developer",
    title: "Python Developer",
    domain: "Python Development",
    category: "Programming",
    overview: "Master Python from core syntax and functions through object-oriented design, automated testing, relational databases, and production REST APIs with FastAPI.",
    difficulty: "beginner",
    prerequisites: ["Basic computer literacy", "Willingness to practice daily coding exercises"],
    estimated_duration: "12 weeks (8–10 hrs/week)",
    estimated_weeks: 12,
    technologies: ["Python", "FastAPI", "PostgreSQL", "pytest", "Git", "Docker"],
    core_skills: ["Python Functions", "Data structures", "Object-oriented programming", "REST APIs", "SQL", "Unit Testing"],
    stages: [
      {
        stage_id: "py-stage-1",
        title: "Python Fundamentals",
        description: "Build fluency in core syntax, control flow, modular functions, and built-in data structures.",
        topics: [
          makeTopic(
            "py-t1",
            "Python Syntax, Variables & Control Flow",
            ["Data types & expressions", "Conditionals & loops", "Error handling with try/except", "Virtual environments & pip"],
            ["Build a CLI unit converter with input validation", "Write a log parser that counts error frequencies"],
            "Create a clean CLI expense tracker storing entries in JSON with input validation.",
            ["course-python-official", "course-cs50p"]
          ),
          makeTopic(
            "py-t2",
            "Python Functions & Modular Design",
            ["Parameters, *args/**kwargs & return values", "Scope, closures & decorators", "Type hints & docstrings", "Packages & reusable modules"],
            ["Refactor a procedural script into pure, typed functions", "Implement a reusable retry decorator with exponential backoff"],
            "Publish a small local Python utility package with modular functions and CLI entry points.",
            ["course-cs50p", "course-python-official", "course-cs50x"]
          ),
          makeTopic(
            "py-t3",
            "Data Structures & Object-Oriented Python",
            ["Lists, dicts, sets, tuples & comprehensions", "Classes, dataclasses & composition", "File I/O & JSON/CSV processing", "Iterators & generators"],
            ["Implement a student gradebook with dataclasses", "Stream-process a large CSV file using generators"],
            "Build an inventory management library modeled with dataclasses and custom exceptions.",
            ["course-python-official", "course-python-pcap"]
          )
        ]
      },
      {
        stage_id: "py-stage-2",
        title: "Backend APIs, Databases & Testing",
        description: "Develop reliable database-backed APIs with validation, authentication, and automated test coverage.",
        topics: [
          makeTopic(
            "py-t4",
            "SQL & Relational Persistence",
            ["Relational schema design", "JOINs, aggregations & indexes", "Parameterized queries & SQL injection defense", "Migrations & transactions"],
            ["Design a normalized schema for courses and enrollments", "Write analytical SQL queries with GROUP BY and indexes"],
            "Connect a Python data-access layer to PostgreSQL using parameterized queries.",
            ["course-sqlbolt", "course-postgres-docs"]
          ),
          makeTopic(
            "py-t5",
            "Building Typed REST APIs with FastAPI",
            ["Routing, path/query params & Pydantic models", "Authentication & dependency injection", "Async endpoints & background jobs", "OpenAPI documentation"],
            ["Build CRUD endpoints with strict Pydantic validation", "Add bearer-token auth middleware and rate limiting"],
            "Build a multi-endpoint Task & Learning Tracker REST API with FastAPI.",
            ["course-fastapi-guide", "course-postman-academy"]
          ),
          makeTopic(
            "py-t6",
            "Automated Testing & Packaging",
            ["Unit tests with pytest", "Fixtures, mocking & API test clients", "Code linting & formatting", "Containerizing Python apps with Docker"],
            ["Write parametrized unit tests reaching 85%+ coverage", "Create a multi-stage Dockerfile for your API"],
            "Add a full pytest suite and GitHub Actions workflow that runs tests on every commit.",
            ["course-pytest-docs", "course-pro-git", "course-docker-started"]
          )
        ]
      }
    ],
    projects: [
      { id: "py-proj-1", title: "CLI Personal Finance & Budget Analyzer", description: "Parse CSV transactions, categorize spending, validate schemas, and output monthly summaries with unit tests.", skills_practiced: ["Python Functions", "Data structures", "pytest"] },
      { id: "py-proj-2", title: "Production FastAPI Service with PostgreSQL", description: "Build a documented REST API with JWT authentication, database persistence, pytest suite, and Docker packaging.", skills_practiced: ["FastAPI", "PostgreSQL", "pytest", "Docker"] }
    ],
    milestones: [
      { id: "py-ms-1", title: "Write clean, typed Python modules with unit tests", evidence: "Completed CLI analyzer with passing pytest suite." },
      { id: "py-ms-2", title: "Ship a database-backed REST API", evidence: "Working FastAPI service with OpenAPI docs and verified CRUD tests." },
      { id: "py-ms-3", title: "Containerize and automate CI checks", evidence: "Dockerized repository with green CI pipeline." }
    ],
    recommended_course_ids: ["course-python-official", "course-cs50p", "course-fastapi-guide", "course-pytest-docs", "course-sqlbolt", "course-python-pcap"]
  },
  {
    path_id: "java-developer",
    title: "Java Developer",
    domain: "Java Development",
    category: "Programming",
    overview: "Develop strong Java engineering skills across object-oriented architecture, collections, streams, SQL persistence, and enterprise REST services with Spring Boot.",
    difficulty: "beginner",
    prerequisites: ["Basic problem-solving skills", "Familiarity with using a terminal or IDE"],
    estimated_duration: "14 weeks (8–10 hrs/week)",
    estimated_weeks: 14,
    technologies: ["Java", "Spring Boot", "Maven", "PostgreSQL", "JUnit", "Git"],
    core_skills: ["Java", "Object-oriented programming", "Collections & Streams", "Spring Boot", "SQL", "Unit Testing"],
    stages: [
      {
        stage_id: "java-stage-1",
        title: "Core Java & OOP Architecture",
        description: "Master modern Java syntax, strong typing, object-oriented principles, and standard collections.",
        topics: [
          makeTopic(
            "java-t1",
            "Java Syntax, Classes & OOP Principles",
            ["Types, control flow & records", "Encapsulation, inheritance & interfaces", "Exception hierarchy & defensive coding", "Maven/Gradle project structure"],
            ["Model a banking account hierarchy with interfaces", "Write custom checked/unchecked exceptions with clear messages"],
            "Create a console library management system using clean OOP abstractions.",
            ["course-dev-java", "course-cs50x"]
          ),
          makeTopic(
            "java-t2",
            "Generics, Collections, Streams & Concurrency",
            ["List, Set, Map internals & complexity", "Functional interfaces, lambdas & Stream pipelines", "Optional & null-safety patterns", "Threads, ExecutorService & CompletableFuture"],
            ["Transform and aggregate datasets using Java Streams", "Build a concurrent file-processing worker pool"],
            "Implement an in-memory analytics aggregator with Stream pipelines and JUnit tests.",
            ["course-dev-java", "course-oracle-java-cert"]
          )
        ]
      },
      {
        stage_id: "java-stage-2",
        title: "Spring Boot Services & Data Persistence",
        description: "Build layered backend applications with Spring Boot, relational databases, security, and testing.",
        topics: [
          makeTopic(
            "java-t3",
            "Relational Databases, SQL & Spring Data JPA",
            ["Normalization, keys & indexes", "Entity mapping & repositories", "Transactions & N+1 query avoidance", "Database migrations"],
            ["Model one-to-many and many-to-many schemas in SQL", "Optimize slow JPA queries with fetch joins"],
            "Build a persistence layer backed by PostgreSQL with automated repository tests.",
            ["course-sqlbolt", "course-postgres-docs", "course-spring-guides"]
          ),
          makeTopic(
            "java-t4",
            "Spring Boot REST APIs, Security & Testing",
            ["Controllers, DTOs & Bean Validation", "Spring Security & JWT authorization", "Global exception handling", "MockMvc & integration testing"],
            ["Implement validated REST endpoints with DTO mappers", "Add role-based route protection and integration tests"],
            "Deliver a Spring Boot Campus Course Portal API with authentication and Docker support.",
            ["course-spring-guides", "course-pro-git", "course-docker-started"]
          )
        ]
      }
    ],
    projects: [
      { id: "java-proj-1", title: "Inventory & Order Engine (Core Java)", description: "Build a Maven-managed Java application applying interfaces, Streams, file persistence, and JUnit 5 tests.", skills_practiced: ["Java", "OOP", "Streams"] },
      { id: "java-proj-2", title: "Spring Boot REST Service with PostgreSQL", description: "Create a layered REST backend with Spring Data JPA, validation, authentication, and integration tests.", skills_practiced: ["Spring Boot", "PostgreSQL", "REST APIs"] }
    ],
    milestones: [
      { id: "java-ms-1", title: "Build modular OOP Java applications", evidence: "Maven project with passing unit test suite." },
      { id: "java-ms-2", title: "Deliver a secured Spring Boot API", evidence: "Verified CRUD endpoints backed by PostgreSQL." },
      { id: "java-ms-3", title: "Demonstrate production readiness", evidence: "Documented API contract, error handling, and container image." }
    ],
    recommended_course_ids: ["course-dev-java", "course-spring-guides", "course-sqlbolt", "course-postgres-docs", "course-oracle-java-cert"]
  },
  {
    path_id: "frontend-developer",
    title: "Frontend Developer",
    domain: "Full Stack Development",
    category: "Web Development",
    overview: "Learn semantic HTML, modern CSS layout systems, JavaScript fundamentals, TypeScript, React architecture, accessibility, and automated UI testing.",
    difficulty: "beginner",
    prerequisites: ["Basic computer usage", "Modern web browser and code editor"],
    estimated_duration: "12 weeks (8–10 hrs/week)",
    estimated_weeks: 12,
    technologies: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Playwright", "Git"],
    core_skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript", "Accessibility", "State management"],
    stages: [
      {
        stage_id: "fe-stage-1",
        title: "Web Foundations & Responsive UI",
        description: "Craft accessible, responsive web layouts using semantic HTML and modern CSS.",
        topics: [
          makeTopic(
            "fe-t1",
            "Semantic HTML & Accessible Layout Systems",
            ["Semantic landmarks & form controls", "Flexbox & CSS Grid mastery", "Responsive breakpoints & fluid typography", "WCAG contrast & keyboard navigation"],
            ["Build a responsive multi-section landing page without frameworks", "Audit keyboard focus order and ARIA labels"],
            "Create a responsive, accessible personal portfolio layout tested on mobile and desktop viewports.",
            ["course-mdn-learn", "course-w3c-accessibility", "course-figma-learn"]
          ),
          makeTopic(
            "fe-t2",
            "Modern JavaScript & Browser APIs",
            ["ES modules, closures & array methods", "DOM manipulation & event delegation", "Promises, async/await & Fetch API", "Client-side state & error handling"],
            ["Build a debounced live search widget backed by a JSON API", "Implement client-side form validation with accessible feedback"],
            "Create an interactive dashboard widget with filtering, sorting, and resilient API error states.",
            ["course-mdn-learn", "course-pro-git"]
          )
        ]
      },
      {
        stage_id: "fe-stage-2",
        title: "React, TypeScript & Quality Engineering",
        description: "Build scalable component-based applications with type safety and automated browser testing.",
        topics: [
          makeTopic(
            "fe-t3",
            "Component Architecture with React & TypeScript",
            ["Props, state, hooks & lifting state", "TypeScript interfaces & typed API responses", "Routing, forms & optimistic updates", "Performance profiling & code splitting"],
            ["Build reusable filterable data cards with strict TypeScript types", "Extract custom hooks for paginated data fetching"],
            "Build a multi-view React + TypeScript application consuming a real REST API.",
            ["course-react-official", "course-typescript-handbook", "course-meta-frontend"]
          ),
          makeTopic(
            "fe-t4",
            "UI Testing, Performance & Deployment",
            ["End-to-end tests with Playwright", "Core Web Vitals & bundle optimization", "Cross-browser responsiveness", "Static hosting & CI checks"],
            ["Write Playwright tests covering critical user flows", "Audit and fix layout shifts and image loading"],
            "Add an automated Playwright regression suite and deploy your React portfolio app.",
            ["course-playwright-docs", "course-fullstack-open"]
          )
        ]
      }
    ],
    projects: [
      { id: "fe-proj-1", title: "Responsive Accessible Design System & Showcase", description: "Build a component gallery using semantic HTML, CSS Grid/Flexbox, and WCAG-verified keyboard navigation.", skills_practiced: ["HTML", "CSS", "Accessibility"] },
      { id: "fe-proj-2", title: "Interactive React + TypeScript Learning Portal", description: "Create a filterable multi-page web app with typed API clients, responsive layouts, and Playwright E2E tests.", skills_practiced: ["React", "TypeScript", "Playwright"] }
    ],
    milestones: [
      { id: "fe-ms-1", title: "Ship responsive, accessible layouts", evidence: "Zero horizontal overflow across mobile/tablet/desktop viewports." },
      { id: "fe-ms-2", title: "Master async JavaScript & typed components", evidence: "Working React + TypeScript app with clean state boundaries." },
      { id: "fe-ms-3", title: "Automate UI verification", evidence: "Passing Playwright test suite covering core workflows." }
    ],
    recommended_course_ids: ["course-mdn-learn", "course-react-official", "course-typescript-handbook", "course-playwright-docs", "course-w3c-accessibility", "course-meta-frontend"]
  },
  {
    path_id: "backend-developer",
    title: "Backend Developer",
    domain: "Software Development",
    category: "Web Development",
    overview: "Design and operate secure, scalable APIs, relational databases, authentication workflows, caching strategies, and containerized server deployments.",
    difficulty: "intermediate",
    prerequisites: ["Proficiency in one programming language (Python, JavaScript, or Java)", "Basic HTTP knowledge"],
    estimated_duration: "14 weeks (8–12 hrs/week)",
    estimated_weeks: 14,
    technologies: ["Node.js", "Python", "PostgreSQL", "REST APIs", "Docker", "Git"],
    core_skills: ["API design", "Database design", "Authentication & security", "Testing", "Caching & performance", "Deployment"],
    stages: [
      {
        stage_id: "be-stage-1",
        title: "HTTP, API Architecture & Persistence",
        description: "Design clean RESTful contracts, validation layers, and normalized relational schemas.",
        topics: [
          makeTopic(
            "be-t1",
            "REST API Design & Server Foundations",
            ["HTTP methods, status codes & idempotency", "Input validation & error schemas", "Middleware, logging & pagination", "Node.js / FastAPI server structure"],
            ["Design an OpenAPI spec for a booking service", "Implement structured error handling and request validation"],
            "Build a versioned REST API with pagination, filtering, and automated request validation.",
            ["course-nodejs-learn", "course-fastapi-guide", "course-postman-academy"]
          ),
          makeTopic(
            "be-t2",
            "Relational Modeling & Query Performance",
            ["Schema normalization & foreign keys", "Transactions, locks & isolation levels", "B-tree indexes & EXPLAIN ANALYZE", "Safe parameterized queries"],
            ["Benchmark an unindexed vs indexed query on 100k rows", "Write atomic transaction logic for balance transfers"],
            "Design and benchmark a PostgreSQL schema supporting multi-user learning analytics.",
            ["course-sqlbolt", "course-postgres-docs"]
          )
        ]
      },
      {
        stage_id: "be-stage-2",
        title: "Security, Observability & Containerized Delivery",
        description: "Harden APIs against common vulnerabilities and deploy resilient services.",
        topics: [
          makeTopic(
            "be-t3",
            "Authentication, Authorization & API Security",
            ["JWT verification & session security", "Role-based & owner-scoped access control", "OWASP Top 10 API defenses", "Rate limiting & secret management"],
            ["Write automated tests verifying cross-user data isolation (403/404)", "Audit API endpoints against OWASP Top 10 risks"],
            "Implement verified token authentication and strict per-user authorization tests.",
            ["course-owasp-top10", "course-fullstack-open"]
          ),
          makeTopic(
            "be-t4",
            "Containerization, Testing & CI/CD",
            ["Automated integration & contract tests", "Docker multi-stage builds", "Health checks & structured logging", "CI deployment pipelines"],
            ["Containerize an API + PostgreSQL stack with Docker Compose", "Configure GitHub Actions to run automated tests"],
            "Deploy a containerized backend service with health checks and automated CI verification.",
            ["course-docker-started", "course-github-actions", "course-pytest-docs"]
          )
        ]
      }
    ],
    projects: [
      { id: "be-proj-1", title: "Multi-Tenant REST API with PostgreSQL", description: "Build a secure REST service with token verification, strict row-level ownership checks, and indexed queries.", skills_practiced: ["REST APIs", "PostgreSQL", "API Security"] },
      { id: "be-proj-2", title: "Containerized Service with Automated CI", description: "Package a tested backend service with Docker Compose, health checks, and automated Postman/pytest suites.", skills_practiced: ["Docker", "CI/CD", "Testing"] }
    ],
    milestones: [
      { id: "be-ms-1", title: "Design clean API contracts & schemas", evidence: "Documented REST API backed by normalized SQL tables." },
      { id: "be-ms-2", title: "Verify security & isolation", evidence: "Passing tests proving unauthorized and cross-user requests are blocked." },
      { id: "be-ms-3", title: "Deliver containerized backend", evidence: "Reproducible Docker setup with automated test pipeline." }
    ],
    recommended_course_ids: ["course-nodejs-learn", "course-fastapi-guide", "course-postgres-docs", "course-owasp-top10", "course-docker-started", "course-postman-academy"]
  },
  {
    path_id: "full-stack-developer",
    title: "Full Stack Developer",
    domain: "Full Stack Development",
    category: "Web Development",
    overview: "Combine frontend UI craftsmanship with backend API engineering, database modeling, security, and cloud deployment to ship complete web applications.",
    difficulty: "beginner",
    prerequisites: ["Basic computer literacy", "Familiarity with browsing and editing files"],
    estimated_duration: "16 weeks (10 hrs/week)",
    estimated_weeks: 16,
    technologies: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Node.js", "PostgreSQL", "Git"],
    core_skills: ["HTML/CSS/JS", "React", "API integration", "Database design", "Authentication", "Testing & CI/CD"],
    stages: [
      {
        stage_id: "fs-stage-1",
        title: "Frontend Core & Interactive Applications",
        description: "Master HTML, CSS, JavaScript, and modern component-driven UI development.",
        topics: [
          makeTopic(
            "fs-t1",
            "HTML, CSS & Modern JavaScript",
            ["Semantic markup & responsive Grid/Flexbox", "Async JS, Fetch & ES modules", "Git branching & pull requests", "Accessibility basics"],
            ["Build a responsive task manager with local state", "Use Git branches and PR reviews for every feature"],
            "Ship a responsive multi-section web application with clean JS modules.",
            ["course-mdn-learn", "course-pro-git"]
          ),
          makeTopic(
            "fs-t2",
            "React & TypeScript Frontend Engineering",
            ["Component state & data flow", "TypeScript interfaces for API contracts", "Client routing & optimistic UI", "Form validation & error boundaries"],
            ["Convert a JavaScript UI component library to TypeScript", "Connect a React search interface to a live REST endpoint"],
            "Build a typed React frontend consuming paginated API responses.",
            ["course-react-official", "course-typescript-handbook", "course-fullstack-open"]
          )
        ]
      },
      {
        stage_id: "fs-stage-2",
        title: "Backend APIs, Databases & Deployment",
        description: "Build persistent APIs, secure user data, and automate end-to-end quality checks.",
        topics: [
          makeTopic(
            "fs-t3",
            "Node.js APIs, SQL & Authentication",
            ["Express/FastAPI REST routing", "Relational database modeling & SQL", "Token auth & owner-scoped access", "OWASP security checklist"],
            ["Implement authenticated CRUD APIs backed by PostgreSQL", "Add server-side input validation and security headers"],
            "Connect your React frontend to a real authenticated Node.js + PostgreSQL backend.",
            ["course-nodejs-learn", "course-sqlbolt", "course-owasp-top10"]
          ),
          makeTopic(
            "fs-t4",
            "Full-Stack Testing, Docker & CI/CD",
            ["End-to-end testing with Playwright", "Dockerizing frontend & backend", "Environment secrets & config hygiene", "CI pipelines with GitHub Actions"],
            ["Write E2E tests covering sign-in and core CRUD flows", "Set up automated lint, build, and test workflows"],
            "Deploy a complete full-stack capstone with automated E2E tests and documentation.",
            ["course-playwright-docs", "course-docker-started", "course-github-actions"]
          )
        ]
      }
    ],
    projects: [
      { id: "fs-proj-1", title: "Full-Stack Student Resource Hub", description: "Build a React + Node.js + PostgreSQL web app with authentication, search, bookmarks, and responsive UI.", skills_practiced: ["React", "Node.js", "PostgreSQL"] },
      { id: "fs-proj-2", title: "End-to-End Tested Capstone Application", description: "Ship a full-stack application with TypeScript, OWASP protections, Docker packaging, and Playwright E2E coverage.", skills_practiced: ["TypeScript", "Docker", "Playwright", "CI/CD"] }
    ],
    milestones: [
      { id: "fs-ms-1", title: "Build responsive frontend interfaces", evidence: "Accessible multi-view UI working cleanly on mobile and desktop." },
      { id: "fs-ms-2", title: "Integrate persistent authenticated APIs", evidence: "End-to-end CRUD flows surviving server restarts." },
      { id: "fs-ms-3", title: "Automate testing and delivery", evidence: "Passing Playwright tests and CI pipeline." }
    ],
    recommended_course_ids: ["course-fullstack-open", "course-mdn-learn", "course-react-official", "course-nodejs-learn", "course-sqlbolt", "course-playwright-docs"]
  },
  {
    path_id: "ai-and-machine-learning",
    title: "AI and Machine Learning",
    domain: "Artificial Intelligence",
    category: "AI and Machine Learning",
    overview: "Build rigorous foundations in Python, linear algebra, classical machine learning, deep learning with PyTorch, modern LLM/NLP workflows, and model evaluation.",
    difficulty: "intermediate",
    prerequisites: ["Python programming fundamentals", "High-school algebra and basic probability"],
    estimated_duration: "16 weeks (10 hrs/week)",
    estimated_weeks: 16,
    technologies: ["Python", "NumPy", "Pandas", "scikit-learn", "PyTorch", "Hugging Face"],
    core_skills: ["Python", "Statistics & Math", "Supervised Learning", "Deep Learning", "LLMs & NLP", "Model Evaluation"],
    stages: [
      {
        stage_id: "aiml-stage-1",
        title: "ML Foundations & Classical Algorithms",
        description: "Master data preprocessing, feature engineering, supervised models, and rigorous validation.",
        topics: [
          makeTopic(
            "aiml-t1",
            "Data Preparation & Statistical Foundations",
            ["NumPy vectorization & Pandas pipelines", "Train/validation/test splits & data leakage", "Probability, distributions & loss functions", "Feature scaling & encoding"],
            ["Build a reproducible preprocessing pipeline on a noisy tabular dataset", "Diagnose and eliminate target leakage in cross-validation"],
            "Create a clean exploratory notebook and reproducible feature pipeline.",
            ["course-kaggle-learn", "course-google-mlcc"]
          ),
          makeTopic(
            "aiml-t2",
            "Supervised & Unsupervised Machine Learning",
            ["Linear/logistic regression & regularization", "Decision trees, random forests & gradient boosting", "Clustering & dimensionality reduction", "Precision/recall, ROC-AUC & error analysis"],
            ["Compare baseline linear models against tree ensembles using k-fold CV", "Write an error-analysis report on worst model predictions"],
            "Deliver a scikit-learn classification project with baseline comparisons and calibration plots.",
            ["course-sklearn-guide", "course-google-mlcc"]
          )
        ]
      },
      {
        stage_id: "aiml-stage-2",
        title: "Deep Learning, Transformers & Applied AI Systems",
        description: "Train neural networks in PyTorch and build evaluated, reliable AI applications.",
        topics: [
          makeTopic(
            "aiml-t3",
            "Neural Networks & Deep Learning with PyTorch",
            ["Tensors, autograd & custom Datasets", "Training loops, optimizers & regularization", "CNNs & transfer learning", "Experiment tracking & checkpointing"],
            ["Implement a PyTorch image or text classifier from scratch", "Compare learning-rate schedules and dropout regularization"],
            "Train, evaluate, and export a PyTorch model with reproducible evaluation metrics.",
            ["course-pytorch-tutorials", "course-google-mlcc"]
          ),
          makeTopic(
            "aiml-t4",
            "Transformers, LLMs & Production Evaluation",
            ["Attention & Transformer architecture", "Prompting, structured JSON outputs & grounding", "Fine-tuning & embeddings/retrieval", "Safety, latency & evaluation harnesses"],
            ["Build a structured-output LLM workflow with schema validation", "Evaluate retrieval precision on a curated Q&A benchmark"],
            "Ship an end-to-end evaluated AI application with automated regression checks.",
            ["course-huggingface-nlp", "course-gcp-ml-cert"]
          )
        ]
      }
    ],
    projects: [
      { id: "aiml-proj-1", title: "Tabular Prediction Pipeline with Error Analysis", description: "Build a leak-free scikit-learn pipeline comparing 3 model families with cross-validation and feature importance.", skills_practiced: ["scikit-learn", "Feature engineering", "Model evaluation"] },
      { id: "aiml-proj-2", title: "PyTorch / Transformer Applied AI System", description: "Train or adapt a neural/LLM workflow with a documented evaluation benchmark and API wrapper.", skills_practiced: ["PyTorch", "Transformers", "Model evaluation"] }
    ],
    milestones: [
      { id: "aiml-ms-1", title: "Build leak-free ML benchmarks", evidence: "Reproducible scikit-learn pipeline with cross-validated metrics." },
      { id: "aiml-ms-2", title: "Train and evaluate deep learning models", evidence: "Working PyTorch training script with tracked validation curves." },
      { id: "aiml-ms-3", title: "Deploy an evaluated AI system", evidence: "API-backed model or LLM pipeline with quantitative evaluation suite." }
    ],
    recommended_course_ids: ["course-google-mlcc", "course-sklearn-guide", "course-pytorch-tutorials", "course-huggingface-nlp", "course-kaggle-learn", "course-gcp-ml-cert"]
  },
  {
    path_id: "data-science",
    title: "Data Science",
    domain: "Data Science",
    category: "Data Science",
    overview: "Combine Python, SQL, probability, statistical inference, exploratory analysis, and predictive modeling to turn raw datasets into defensible decisions.",
    difficulty: "beginner",
    prerequisites: ["Basic math (algebra and introductory statistics)", "Willingness to learn Python and SQL"],
    estimated_duration: "14 weeks (8–10 hrs/week)",
    estimated_weeks: 14,
    technologies: ["Python", "SQL", "Pandas", "NumPy", "scikit-learn", "Jupyter"],
    core_skills: ["Python", "SQL", "Statistics", "Data cleaning", "Exploratory data analysis", "Predictive modeling"],
    stages: [
      {
        stage_id: "ds-stage-1",
        title: "Data Wrangling, SQL & Exploratory Analysis",
        description: "Acquire, clean, join, and visualize messy real-world datasets.",
        topics: [
          makeTopic(
            "ds-t1",
            "Python & Pandas Data Manipulation",
            ["DataFrames, indexing & groupby aggregations", "Handling missing values, outliers & duplicates", "Merging multi-table datasets", "Reproducible Jupyter notebooks"],
            ["Clean a real public dataset with missing and inconsistent records", "Summarize cohort trends using Pandas groupby and pivot tables"],
            "Publish a clean EDA notebook with documented data-quality checks.",
            ["course-kaggle-learn", "course-python-official"]
          ),
          makeTopic(
            "ds-t2",
            "Analytical SQL & Statistical Reasoning",
            ["Joins, CTEs & window functions", "Descriptive statistics & distributions", "Hypothesis testing & confidence intervals", "A/B testing pitfalls & sample size"],
            ["Solve 15 analytical SQL problems using aggregations and joins", "Design and evaluate a simulated A/B test in Python"],
            "Write a statistical memo backed by SQL queries and hypothesis tests.",
            ["course-sqlbolt", "course-ibm-data-science"]
          )
        ]
      },
      {
        stage_id: "ds-stage-2",
        title: "Predictive Modeling & Decision Communication",
        description: "Build validated predictive models and communicate trade-offs clearly to stakeholders.",
        topics: [
          makeTopic(
            "ds-t3",
            "Applied Machine Learning with scikit-learn",
            ["Regression & classification pipelines", "Cross-validation & hyperparameter tuning", "Class imbalance & business-aligned metrics", "Interpretability & feature attribution"],
            ["Train and tune 3 supervised models on a churn or pricing dataset", "Plot precision-recall curves and choose an operating threshold"],
            "Deliver a complete predictive modeling study with reproducible code and executive summary.",
            ["course-sklearn-guide", "course-google-mlcc"]
          ),
          makeTopic(
            "ds-t4",
            "Data Storytelling & Portfolio Case Studies",
            ["Clear visual hierarchy & avoiding chart junk", "Framing limitations & uncertainty", "Executive readouts & reproducible repos", "Packaging notebooks into scripts"],
            ["Redesign 3 cluttered charts into decision-ready visuals", "Convert an exploratory notebook into a clean CLI script"],
            "Publish 2 polished end-to-end data science case studies with clear business impact.",
            ["course-kaggle-learn", "course-ibm-data-science"]
          )
        ]
      }
    ],
    projects: [
      { id: "ds-proj-1", title: "End-to-End Exploratory & Statistical Case Study", description: "Combine SQL extraction, Pandas cleaning, hypothesis testing, and clear visualizations on a real public dataset.", skills_practiced: ["SQL", "Pandas", "Statistics"] },
      { id: "ds-proj-2", title: "Predictive Modeling & Decision Report", description: "Build a validated scikit-learn pipeline with error analysis and a stakeholder-ready recommendation memo.", skills_practiced: ["scikit-learn", "Model evaluation", "Data visualization"] }
    ],
    milestones: [
      { id: "ds-ms-1", title: "Query and clean real datasets", evidence: "Reproducible SQL + Pandas cleaning scripts." },
      { id: "ds-ms-2", title: "Apply statistical inference correctly", evidence: "Documented hypothesis/A-B test analysis." },
      { id: "ds-ms-3", title: "Ship validated predictive models", evidence: "Cross-validated scikit-learn capstone with clear write-up." }
    ],
    recommended_course_ids: ["course-kaggle-learn", "course-sqlbolt", "course-sklearn-guide", "course-google-mlcc", "course-ibm-data-science"]
  },
  {
    path_id: "data-analytics",
    title: "Data Analytics",
    domain: "Data Analytics",
    category: "Data Science",
    overview: "Develop practical mastery of spreadsheets, SQL analytics, data cleaning, KPI design, Python/Pandas automation, and executive dashboard storytelling.",
    difficulty: "beginner",
    prerequisites: ["Basic spreadsheet familiarity", "Curiosity for interpreting metrics and trends"],
    estimated_duration: "10 weeks (6–8 hrs/week)",
    estimated_weeks: 10,
    technologies: ["SQL", "Excel", "Python", "Pandas", "Power BI", "Tableau"],
    core_skills: ["SQL", "Spreadsheet analysis", "Data cleaning", "KPI design", "Data visualization", "Business insights"],
    stages: [
      {
        stage_id: "da-stage-1",
        title: "Analytical Foundations, Spreadsheets & SQL",
        description: "Turn messy operational data into reliable metrics using spreadsheets and SQL.",
        topics: [
          makeTopic(
            "da-t1",
            "Spreadsheet Modeling & Data Cleaning",
            ["Pivot tables, XLOOKUP & conditional formulas", "Data validation & deduplication", "Cohort and funnel calculations", "Metric definitions & reconciliation"],
            ["Clean a messy sales ledger and reconcile totals", "Build a dynamic monthly KPI summary workbook"],
            "Deliver a clean, formula-driven business KPI tracker workbook.",
            ["course-google-data-analytics"]
          ),
          makeTopic(
            "da-t2",
            "SQL for Business Analytics",
            ["Filtering, sorting & multi-table JOINs", "GROUP BY, HAVING & CASE statements", "Subqueries, CTEs & date functions", "Retention & revenue queries"],
            ["Complete all interactive SQLBolt exercises", "Write 10 business queries answering retention and revenue questions"],
            "Create a documented SQL analytics repository answering key stakeholder questions.",
            ["course-sqlbolt", "course-postgres-docs"]
          )
        ]
      },
      {
        stage_id: "da-stage-2",
        title: "Python Automation & Dashboard Storytelling",
        description: "Automate recurring analysis with Pandas and present actionable visual dashboards.",
        topics: [
          makeTopic(
            "da-t3",
            "Python & Pandas for Analysts",
            ["Loading CSV/SQL exports in Pandas", "Cleaning & reshaping tables", "Automated summary reports", "Charting trends with clear labels"],
            ["Automate a weekly CSV-to-report script in Python", "Detect anomalies across time-series metrics"],
            "Build a reusable Python analytics script that cleans data and outputs summary charts.",
            ["course-kaggle-learn", "course-python-official"]
          ),
          makeTopic(
            "da-t4",
            "BI Dashboards & Stakeholder Communication",
            ["Choosing the right chart for the question", "Interactive filters & drill-downs", "Executive summary framing", "Documenting metric caveats"],
            ["Design an interactive 3-page sales & retention dashboard", "Write a 1-page executive insight brief from dashboard findings"],
            "Publish an end-to-end analytics portfolio project combining SQL, cleaning, and dashboard insights.",
            ["course-google-data-analytics", "course-kaggle-learn"]
          )
        ]
      }
    ],
    projects: [
      { id: "da-proj-1", title: "SQL E-Commerce Funnel & Retention Analysis", description: "Write SQL queries analyzing conversion, repeat purchases, and cohort retention with clear written recommendations.", skills_practiced: ["SQL", "Business insights", "KPI design"] },
      { id: "da-proj-2", title: "Automated KPI Pipeline & Interactive Dashboard", description: "Clean raw exports with Pandas and build an executive-ready KPI dashboard with clear annotations.", skills_practiced: ["Pandas", "Data cleaning", "Data visualization"] }
    ],
    milestones: [
      { id: "da-ms-1", title: "Write accurate analytical SQL queries", evidence: "Verified query pack covering joins, CTEs, and cohorts." },
      { id: "da-ms-2", title: "Automate recurring data cleaning", evidence: "Reusable Pandas cleaning and summary script." },
      { id: "da-ms-3", title: "Present decision-ready dashboards", evidence: "Portfolio dashboard accompanied by a concise stakeholder brief." }
    ],
    recommended_course_ids: ["course-sqlbolt", "course-kaggle-learn", "course-google-data-analytics", "course-python-official"]
  },
  {
    path_id: "cloud-computing",
    title: "Cloud Computing",
    domain: "Cloud Computing",
    category: "Cloud Computing",
    overview: "Build cloud-agnostic infrastructure foundations spanning Linux, networking, IAM security, compute, managed storage, Infrastructure as Code, and observability.",
    difficulty: "beginner",
    prerequisites: ["Basic operating system familiarity", "Curiosity about servers, internet protocols, and deployment"],
    estimated_duration: "12 weeks (8–10 hrs/week)",
    estimated_weeks: 12,
    technologies: ["Linux", "AWS", "Azure", "Google Cloud", "Terraform", "Docker"],
    core_skills: ["Linux", "Networking fundamentals", "Cloud architecture", "IAM & Security", "Infrastructure as Code", "Monitoring"],
    stages: [
      {
        stage_id: "cloud-stage-1",
        title: "Linux, Networking & Cloud Core Concepts",
        description: "Understand the operating system and network building blocks behind every cloud platform.",
        topics: [
          makeTopic(
            "cloud-t1",
            "Linux Administration & Shell Scripting",
            ["File permissions, processes & systemd", "SSH key hygiene & package management", "Bash automation scripts", "Log inspection & troubleshooting"],
            ["Write a bash health-check script monitoring disk and memory", "Configure least-privilege user accounts and SSH hardening"],
            "Automate server bootstrap and log rotation in a clean Linux shell script.",
            ["course-gcp-skills-boost", "course-cisco-netacad"]
          ),
          makeTopic(
            "cloud-t2",
            "Cloud Networking, DNS & IAM Security",
            ["VPCs, subnets, route tables & NAT", "DNS, TLS/HTTPS & load balancing", "Least-privilege IAM roles & policies", "Shared responsibility model"],
            ["Diagram a public/private subnet architecture for a 3-tier app", "Audit overly permissive IAM policies and tighten them"],
            "Design a secure multi-tier cloud network blueprint with least-privilege IAM roles.",
            ["course-cisco-netacad", "course-aws-skill-builder", "course-azure-az900"]
          )
        ]
      },
      {
        stage_id: "cloud-stage-2",
        title: "Compute, Containers, IaC & Reliability",
        description: "Provision reproducible cloud infrastructure and monitor workloads in production.",
        topics: [
          makeTopic(
            "cloud-t3",
            "Compute, Storage & Container Workloads",
            ["VMs vs managed containers vs serverless", "Object storage, lifecycle policies & encryption", "Managed relational databases & backups", "Cost estimation & budgets"],
            ["Containerize a sample web service with Docker", "Configure encrypted object storage with lifecycle rules"],
            "Deploy a containerized app with managed database and automated backups.",
            ["course-docker-started", "course-gcp-skills-boost"]
          ),
          makeTopic(
            "cloud-t4",
            "Infrastructure as Code & Observability",
            ["Terraform providers, state & modules", "Metrics, logs, alerts & SLOs", "High availability & disaster recovery", "Cloud security posture basics"],
            ["Provision a VPC and compute instance declaratively with Terraform", "Define latency and error-rate alerts for a web service"],
            "Deliver a Terraform-managed cloud environment with documented architecture and runbook.",
            ["course-terraform-learn", "course-k8s-basics"]
          )
        ]
      }
    ],
    projects: [
      { id: "cloud-proj-1", title: "Secure 3-Tier Cloud Architecture Blueprint", description: "Implement public/private networking, least-privilege IAM, managed DB, and HTTPS ingress using IaC.", skills_practiced: ["Cloud networking", "IAM", "Terraform"] },
      { id: "cloud-proj-2", title: "Containerized Web App with Monitoring & Runbook", description: "Deploy a Dockerized service with automated health checks, dashboards, and cost-control alerts.", skills_practiced: ["Docker", "Monitoring", "Cloud architecture"] }
    ],
    milestones: [
      { id: "cloud-ms-1", title: "Master Linux & cloud networking fundamentals", evidence: "Verified subnetting & least-privilege IAM blueprint." },
      { id: "cloud-ms-2", title: "Provision repeatable infrastructure with IaC", evidence: "Clean Terraform configuration with plan/apply verification." },
      { id: "cloud-ms-3", title: "Operate observable cloud workloads", evidence: "Deployed containerized app with alerting and recovery runbook." }
    ],
    recommended_course_ids: ["course-gcp-skills-boost", "course-aws-skill-builder", "course-azure-az900", "course-cisco-netacad", "course-terraform-learn", "course-docker-started"]
  },
  {
    path_id: "aws-cloud-engineer",
    title: "AWS Cloud Engineer",
    domain: "Cloud Computing",
    category: "Cloud Computing",
    overview: "Specialize in Amazon Web Services across IAM, VPC networking, EC2, S3, RDS, Lambda, CloudWatch, Terraform, and Well-Architected production design.",
    difficulty: "intermediate",
    prerequisites: ["Linux command line basics", "Fundamental TCP/IP networking concepts"],
    estimated_duration: "14 weeks (8–10 hrs/week)",
    estimated_weeks: 14,
    technologies: ["AWS", "IAM", "VPC", "EC2", "S3", "Lambda", "RDS", "Terraform"],
    core_skills: ["AWS Core Services", "VPC Networking", "IAM Security", "Serverless & Containers", "Terraform on AWS", "Cost & Reliability"],
    stages: [
      {
        stage_id: "aws-stage-1",
        title: "AWS Core Identity, Networking & Compute",
        description: "Master AWS account security, VPC architecture, EC2 compute, and S3 storage.",
        topics: [
          makeTopic(
            "aws-t1",
            "IAM, Account Security & S3 Storage",
            ["IAM users, roles, policies & STS", "S3 bucket policies, encryption & versioning", "AWS CLI & SDK credential hygiene", "Billing alarms & AWS Organizations"],
            ["Author a least-privilege IAM role for an S3-backed application", "Configure S3 lifecycle transitions and block public access"],
            "Set up a hardened AWS sandbox account with budget alerts and least-privilege IAM roles.",
            ["course-aws-skill-builder", "course-aws-saa-cert"]
          ),
          makeTopic(
            "aws-t2",
            "VPC Networking, EC2 & Load Balancing",
            ["Public/private subnets, IGW & NAT gateways", "Security Groups vs NACLs", "Auto Scaling Groups & Application Load Balancer", "Route 53 & ACM TLS certificates"],
            ["Build a multi-AZ VPC with public ALB and private compute instances", "Verify security-group isolation between web and database tiers"],
            "Deploy a high-availability multi-AZ web tier behind an HTTPS Application Load Balancer.",
            ["course-aws-skill-builder", "course-cisco-netacad"]
          )
        ]
      },
      {
        stage_id: "aws-stage-2",
        title: "Managed Data, Serverless & IaC on AWS",
        description: "Automate resilient, event-driven and containerized AWS workloads.",
        topics: [
          makeTopic(
            "aws-t3",
            "RDS, DynamoDB, Lambda & API Gateway",
            ["Multi-AZ RDS & automated snapshots", "Event-driven Lambda functions & SQS", "API Gateway & IAM/Cognito auth", "ECS/EKS container workloads"],
            ["Build a serverless image or webhook processor with Lambda + SQS", "Benchmark RDS parameter tuning and automated failover"],
            "Ship an event-driven serverless workflow with dead-letter queues and CloudWatch alarms.",
            ["course-aws-skill-builder", "course-docker-started"]
          ),
          makeTopic(
            "aws-t4",
            "Terraform Automation, CloudWatch & Well-Architected Review",
            ["Remote Terraform state with S3 + locking", "Reusable AWS Terraform modules", "CloudWatch logs, metrics & CloudTrail auditing", "Well-Architected 6 pillars review"],
            ["Codify your multi-AZ VPC + ECS/EC2 stack in Terraform", "Run a cost and security audit against the AWS Well-Architected Framework"],
            "Deliver a complete Terraform-provisioned AWS reference architecture with monitoring.",
            ["course-terraform-learn", "course-aws-saa-cert"]
          )
        ]
      }
    ],
    projects: [
      { id: "aws-proj-1", title: "Multi-AZ Web Stack with Terraform on AWS", description: "Provision VPC, ALB, private compute, RDS, and least-privilege IAM roles entirely via Terraform.", skills_practiced: ["AWS", "VPC", "Terraform", "IAM"] },
      { id: "aws-proj-2", title: "Serverless Event Pipeline with Observability", description: "Build an API Gateway + Lambda + SQS + CloudWatch alerting pipeline with automated IaC deployment.", skills_practiced: ["Lambda", "S3", "CloudWatch"] }
    ],
    milestones: [
      { id: "aws-ms-1", title: "Secure AWS accounts and VPCs", evidence: "Multi-AZ network with verified Security Groups and IAM roles." },
      { id: "aws-ms-2", title: "Automate AWS with Terraform", evidence: "Repeatable Terraform modules creating and tearing down environments cleanly." },
      { id: "aws-ms-3", title: "Ready for Solutions Architect validation", evidence: "Completed Well-Architected review across reliability, security, and cost." }
    ],
    recommended_course_ids: ["course-aws-skill-builder", "course-aws-saa-cert", "course-terraform-learn", "course-docker-started", "course-cisco-netacad"]
  },
  {
    path_id: "azure-cloud-engineer",
    title: "Azure Cloud Engineer",
    domain: "Cloud Computing",
    category: "Cloud Computing",
    overview: "Build production Microsoft Azure engineering skills covering Entra ID governance, virtual networking, App Service, AKS, Storage, Bicep/Terraform, and Azure Monitor.",
    difficulty: "intermediate",
    prerequisites: ["Basic cloud or Linux/Windows administration familiarity", "Introductory networking knowledge"],
    estimated_duration: "14 weeks (8–10 hrs/week)",
    estimated_weeks: 14,
    technologies: ["Azure", "Entra ID", "Azure CLI", "Terraform", "Docker", "Kubernetes"],
    core_skills: ["Azure Governance & Entra ID", "Azure Networking", "Compute & Containers", "Azure Storage & SQL", "IaC (Bicep/Terraform)", "Azure Monitor"],
    stages: [
      {
        stage_id: "az-stage-1",
        title: "Azure Governance, Identity & Networking",
        description: "Establish clean subscription governance, RBAC security, and resilient Azure virtual networks.",
        topics: [
          makeTopic(
            "az-t1",
            "Subscriptions, Resource Groups & Microsoft Entra ID",
            ["Management groups, Azure Policy & tags", "RBAC roles & Managed Identities", "Key Vault for secrets management", "Cost Management budgets"],
            ["Assign least-privilege RBAC roles and a Managed Identity to a web app", "Store application secrets in Key Vault instead of app settings"],
            "Create a governed Azure resource hierarchy with budget alerts and Key Vault integration.",
            ["course-azure-az900", "course-ms-learn-azure"]
          ),
          makeTopic(
            "az-t2",
            "Azure Virtual Networks, NSGs & Routing",
            ["VNets, subnets & peering", "Network Security Groups & Private Endpoints", "Azure Load Balancer & Application Gateway", "Azure DNS & Front Door"],
            ["Configure private endpoints between an App Service and Azure SQL", "Validate traffic rules with Network Watcher"],
            "Design and deploy a segmented hub-and-spoke Azure VNet topology.",
            ["course-ms-learn-azure", "course-cisco-netacad"]
          )
        ]
      },
      {
        stage_id: "az-stage-2",
        title: "Azure Compute, Containers, IaC & Monitoring",
        description: "Run scalable Azure workloads with Infrastructure as Code and full telemetry.",
        topics: [
          makeTopic(
            "az-t3",
            "App Service, Azure Container Apps, AKS & Storage",
            ["Azure Storage accounts, blobs & redundancy", "App Service deployment slots & scaling", "Azure Container Apps & AKS fundamentals", "Azure SQL & Cosmos DB basics"],
            ["Deploy a containerized web app with zero-downtime staging slots", "Configure zone-redundant storage and automated backups"],
            "Deploy a containerized service connected to managed Azure storage and database.",
            ["course-ms-learn-azure", "course-docker-started", "course-k8s-basics"]
          ),
          makeTopic(
            "az-t4",
            "Infrastructure as Code & Azure Monitor",
            ["Terraform/Bicep templates for Azure", "Log Analytics workspaces & KQL queries", "Alerts, action groups & autoscale rules", "Backup & disaster recovery drills"],
            ["Provision a complete VNet + App Service environment via Terraform", "Write KQL queries to surface latency spikes and 5xx errors"],
            "Deliver a Terraform-managed Azure workload with Log Analytics dashboards and alert rules.",
            ["course-terraform-learn", "course-ms-learn-azure"]
          )
        ]
      }
    ],
    projects: [
      { id: "az-proj-1", title: "Governed Azure Web Architecture (IaC)", description: "Provision VNet, Managed Identity, Key Vault, App Service, and Azure SQL using Terraform/Bicep.", skills_practiced: ["Azure", "Entra ID", "Terraform"] },
      { id: "az-proj-2", title: "Observable Containerized Workload on Azure", description: "Deploy a Dockerized service to Azure Container Apps/AKS with Log Analytics alerts and recovery docs.", skills_practiced: ["Docker", "Kubernetes", "Azure Monitor"] }
    ],
    milestones: [
      { id: "az-ms-1", title: "Enforce Azure RBAC & Key Vault hygiene", evidence: "Zero hardcoded secrets; Managed Identity verified." },
      { id: "az-ms-2", title: "Automate Azure infrastructure with IaC", evidence: "Repeatable Terraform/Bicep deployment templates." },
      { id: "az-ms-3", title: "Aligned with AZ-104 operations", evidence: "Completed monitoring, backup, and networking lab deliverables." }
    ],
    recommended_course_ids: ["course-azure-az900", "course-ms-learn-azure", "course-terraform-learn", "course-docker-started", "course-k8s-basics"]
  },
  {
    path_id: "devops-engineer",
    title: "DevOps Engineer",
    domain: "DevOps",
    category: "DevOps",
    overview: "Automate software delivery and infrastructure reliability with Linux, Git workflows, CI/CD pipelines, Docker, Kubernetes, Terraform, and production observability.",
    difficulty: "intermediate",
    prerequisites: ["Basic programming or scripting experience", "Familiarity with Git and command-line tools"],
    estimated_duration: "14 weeks (10 hrs/week)",
    estimated_weeks: 14,
    technologies: ["Linux", "Docker", "Kubernetes", "Terraform", "GitHub Actions", "Git"],
    core_skills: ["Linux & Scripting", "CI/CD Pipelines", "Docker Containers", "Kubernetes Orchestration", "Infrastructure as Code", "Monitoring & SRE"],
    stages: [
      {
        stage_id: "devops-stage-1",
        title: "Linux, Git Automation & Containers",
        description: "Standardize build environments and automate testing/release pipelines.",
        topics: [
          makeTopic(
            "devops-t1",
            "Linux Systems, Scripting & Git Workflows",
            ["Process, networking & disk diagnostics", "Bash & Python automation scripts", "Trunk-based Git workflows & release tagging", "Secrets hygiene & supply-chain checks"],
            ["Write a bash script that verifies service health and restarts on failure", "Configure branch protection and automated lint checks"],
            "Create a reproducible developer-environment setup script and CI starter repo.",
            ["course-pro-git", "course-github-foundations"]
          ),
          makeTopic(
            "devops-t2",
            "Docker & Automated CI/CD Pipelines",
            ["Multi-stage Dockerfiles & non-root images", "Docker Compose for multi-service stacks", "GitHub Actions build, test & security scans", "Artifact registries & rollback strategies"],
            ["Shrink a container image by 50%+ using multi-stage builds", "Create a CI/CD workflow running tests, image scans, and staging deploys"],
            "Build a complete CI/CD pipeline packaging and testing a containerized web application.",
            ["course-docker-started", "course-github-actions"]
          )
        ]
      },
      {
        stage_id: "devops-stage-2",
        title: "Kubernetes, Infrastructure as Code & Observability",
        description: "Orchestrate resilient services and codify cloud infrastructure end-to-end.",
        topics: [
          makeTopic(
            "devops-t3",
            "Kubernetes Cluster & Workload Operations",
            ["Pods, Deployments, Services & Ingress", "ConfigMaps, Secrets & resource limits", "Liveness/readiness probes & rolling updates", "Helm packaging & troubleshooting"],
            ["Deploy a 2-tier app to a local Kubernetes cluster with health probes", "Practice zero-downtime rolling updates and rollbacks"],
            "Deliver Kubernetes manifests with probes, autoscaling, and documented rollback steps.",
            ["course-k8s-basics", "course-cncf-cka"]
          ),
          makeTopic(
            "devops-t4",
            "Terraform IaC & Production Observability",
            ["Terraform modules, workspaces & remote state", "Golden signals: latency, traffic, errors, saturation", "Structured logging & alerting runbooks", "Incident postmortems & SLOs"],
            ["Provision a cloud network and container host with Terraform", "Write an incident runbook for high latency and pod crash loops"],
            "Ship an end-to-end IaC + CI/CD + Kubernetes observability reference repository.",
            ["course-terraform-learn", "course-gcp-skills-boost", "course-cncf-cka"]
          )
        ]
      }
    ],
    projects: [
      { id: "devops-proj-1", title: "Automated CI/CD Container Delivery Pipeline", description: "Build a GitHub Actions pipeline that lints, tests, builds hardened multi-stage Docker images, and deploys automatically.", skills_practiced: ["Docker", "GitHub Actions", "CI/CD"] },
      { id: "devops-proj-2", title: "Terraform + Kubernetes Observable Platform", description: "Provision infrastructure with Terraform and run a self-healing Kubernetes service with probes and runbooks.", skills_practiced: ["Terraform", "Kubernetes", "Monitoring"] }
    ],
    milestones: [
      { id: "devops-ms-1", title: "Containerize apps with security best practices", evidence: "Non-root multi-stage Dockerfile with automated CI checks." },
      { id: "devops-ms-2", title: "Orchestrate rolling deployments in Kubernetes", evidence: "Verified manifests with health probes and rollback drill." },
      { id: "devops-ms-3", title: "Manage infrastructure declaratively", evidence: "Modular Terraform codebase with clean plan/apply output." }
    ],
    recommended_course_ids: ["course-docker-started", "course-github-actions", "course-k8s-basics", "course-terraform-learn", "course-pro-git", "course-cncf-cka"]
  },
  {
    path_id: "cybersecurity",
    title: "Cybersecurity",
    domain: "Cybersecurity",
    category: "Cybersecurity",
    overview: "Build defensive and analytical security skills across networking, Linux hardening, OWASP application security, threat detection, SIEM investigation, and incident response.",
    difficulty: "beginner",
    prerequisites: ["Basic IT and operating systems familiarity", "Commitment to ethical and authorized security practices"],
    estimated_duration: "14 weeks (8–10 hrs/week)",
    estimated_weeks: 14,
    technologies: ["Linux", "Wireshark", "OWASP", "Python", "SIEM", "TCP/IP"],
    core_skills: ["Networking fundamentals", "Linux security", "Web application security", "Threat analysis", "Incident response", "Risk assessment"],
    stages: [
      {
        stage_id: "sec-stage-1",
        title: "Networking, Systems & Security Foundations",
        description: "Master how networks and operating systems operate so you can defend and investigate them.",
        topics: [
          makeTopic(
            "sec-t1",
            "TCP/IP Networking & Traffic Analysis",
            ["OSI/TCP-IP protocols, DNS, HTTP & TLS", "Firewalls, VPNs & network segmentation", "Packet capture & inspection with Wireshark", "Detecting anomalous network traffic"],
            ["Inspect HTTP vs HTTPS handshakes in Wireshark", "Identify suspicious DNS or port-scan patterns in a sample PCAP"],
            "Write a network traffic investigation report analyzing a curated packet capture.",
            ["course-cisco-netacad", "course-cisco-ccna"]
          ),
          makeTopic(
            "sec-t2",
            "Operating System Hardening & Core Security Concepts",
            ["CIA triad, threat modeling & risk management", "Authentication, MFA & cryptography basics", "Linux permissions, logs & auditing", "Vulnerability management lifecycle"],
            ["Perform a Linux baseline hardening checklist in a local VM", "Build a threat model for a student web portal"],
            "Deliver a documented Linux hardening script and threat-model diagram.",
            ["course-comptia-secplus", "course-cisco-netacad"]
          )
        ]
      },
      {
        stage_id: "sec-stage-2",
        title: "Application Security & Security Operations",
        description: "Identify and remediate web vulnerabilities and practice structured incident response.",
        topics: [
          makeTopic(
            "sec-t3",
            "Web Application Security & OWASP Top 10",
            ["Broken access control & IDOR prevention", "SQL injection, XSS & CSRF defenses", "Secure session/JWT handling", "Secure code review basics"],
            ["Complete 10 apprentice labs on PortSwigger Web Security Academy", "Patch vulnerable API code snippets with parameterized queries and auth checks"],
            "Produce a remediation guide covering 5 OWASP Top 10 vulnerability classes with secure code examples.",
            ["course-owasp-top10", "course-portswigger-academy"]
          ),
          makeTopic(
            "sec-t4",
            "SOC Operations, SIEM & Incident Response",
            ["Log aggregation & correlation rules", "Phishing & alert triage playbooks", "Containment, eradication & recovery steps", "Post-incident reporting"],
            ["Write a Python log-triage script flagging brute-force login spikes", "Draft a step-by-step incident response playbook for credential compromise"],
            "Complete a simulated SOC investigation brief from alert triage through remediation.",
            ["course-comptia-secplus", "course-python-official"]
          )
        ]
      }
    ],
    projects: [
      { id: "sec-proj-1", title: "Web Application Threat Model & OWASP Audit", description: "Conduct an authorized threat model and code review against OWASP Top 10 with concrete remediation patches.", skills_practiced: ["OWASP Top 10", "Threat modeling", "Access control"] },
      { id: "sec-proj-2", title: "SOC Log Analysis & Incident Playbook", description: "Build a Python log analyzer to flag authentication anomalies and pair it with an incident response runbook.", skills_practiced: ["Incident response", "Linux", "Python"] }
    ],
    milestones: [
      { id: "sec-ms-1", title: "Analyze network traffic and protocols", evidence: "Completed packet inspection walkthrough." },
      { id: "sec-ms-2", title: "Identify and remediate OWASP Top 10 risks", evidence: "Completed PortSwigger labs and secure patch examples." },
      { id: "sec-ms-3", title: "Execute structured incident triage", evidence: "Documented SOC playbook and log analysis tool." }
    ],
    recommended_course_ids: ["course-owasp-top10", "course-portswigger-academy", "course-cisco-netacad", "course-comptia-secplus"]
  },
  {
    path_id: "database-administrator",
    title: "Database Administrator",
    domain: "Database Administration",
    category: "Databases",
    overview: "Master relational database architecture, advanced SQL, indexing, query-plan tuning, backup/recovery strategies, replication, and database security.",
    difficulty: "intermediate",
    prerequisites: ["Basic SQL SELECT familiarity", "Introductory Linux or command-line comfort"],
    estimated_duration: "12 weeks (8 hrs/week)",
    estimated_weeks: 12,
    technologies: ["PostgreSQL", "SQL", "MySQL", "Linux", "Backup & Replication"],
    core_skills: ["SQL", "Database design", "Indexing & tuning", "Backup and recovery", "High availability", "Data security"],
    stages: [
      {
        stage_id: "dba-stage-1",
        title: "Relational Design & Advanced SQL",
        description: "Design clean, normalized schemas and write high-precision analytical and transactional SQL.",
        topics: [
          makeTopic(
            "dba-t1",
            "Data Modeling, Normalization & Constraints",
            ["1NF/2NF/3NF & practical denormalization", "Primary/foreign keys, CHECK & UNIQUE constraints", "Data types & storage trade-offs", "Zero-downtime schema migrations"],
            ["Design an ER diagram for a multi-campus learning platform", "Write idempotent forward and rollback migration scripts"],
            "Deliver a normalized PostgreSQL schema with constraints and seed datasets.",
            ["course-sqlbolt", "course-postgres-docs"]
          ),
          makeTopic(
            "dba-t2",
            "Transactions, Concurrency & Query Optimization",
            ["ACID guarantees & MVCC internals", "Isolation levels & deadlock analysis", "B-tree, composite & partial indexes", "Reading EXPLAIN ANALYZE query plans"],
            ["Optimize 5 slow queries using EXPLAIN ANALYZE and composite indexes", "Reproduce and resolve a transaction deadlock safely"],
            "Produce a before/after query-tuning benchmark report on a 500k-row test database.",
            ["course-postgres-docs", "course-sqlbolt"]
          )
        ]
      },
      {
        stage_id: "dba-stage-2",
        title: "Reliability, Backups, Security & Cloud Databases",
        description: "Protect data integrity through tested backups, replication, access control, and monitoring.",
        topics: [
          makeTopic(
            "dba-t3",
            "Backup, Point-in-Time Recovery & Replication",
            ["Logical vs physical backups (pg_dump / WAL)", "RPO/RTO targets & restore drills", "Streaming replication & read replicas", "Connection pooling & vacuum tuning"],
            ["Run an automated backup and restore verification drill", "Measure replication lag and connection-pool saturation"],
            "Write and test an automated backup-and-restore verification runbook.",
            ["course-postgres-docs", "course-gcp-database-cert"]
          ),
          makeTopic(
            "dba-t4",
            "Database Security, Auditing & Cloud Operations",
            ["Role-based privileges & least privilege", "Encryption in transit (TLS) & at rest", "Audit logging & PII protection", "Managed cloud DB sizing & monitoring"],
            ["Configure read-only, app-writer, and admin database roles", "Build a monitoring checklist for slow queries, bloat, and locks"],
            "Deliver a complete DBA Operations Handbook covering security, backups, and incident triage.",
            ["course-gcp-database-cert", "course-owasp-top10"]
          )
        ]
      }
    ],
    projects: [
      { id: "dba-proj-1", title: "Query Performance Tuning Benchmark", description: "Populate a large PostgreSQL dataset, profile slow queries with EXPLAIN ANALYZE, and document measurable latency reductions.", skills_practiced: ["PostgreSQL", "Indexing", "Performance tuning"] },
      { id: "dba-proj-2", title: "Automated Backup, Recovery & RBAC Kit", description: "Create least-privilege DB roles, automated backup scripts, and a tested point-in-time recovery drill.", skills_practiced: ["Backup and recovery", "Data security", "Database reliability"] }
    ],
    milestones: [
      { id: "dba-ms-1", title: "Model normalized schemas safely", evidence: "Relational DDL with full referential integrity." },
      { id: "dba-ms-2", title: "Diagnose and tune slow queries", evidence: "Documented EXPLAIN ANALYZE optimization benchmarks." },
      { id: "dba-ms-3", title: "Verify disaster recovery readiness", evidence: "Successful end-to-end restore drill from backup." }
    ],
    recommended_course_ids: ["course-sqlbolt", "course-postgres-docs", "course-gcp-database-cert"]
  },
  {
    path_id: "software-testing",
    title: "Software Testing",
    domain: "Testing and QA",
    category: "Software Testing",
    overview: "Master structured QA methodology, test-case design, bug reporting, automated API testing, end-to-end browser automation with Playwright, and CI quality gates.",
    difficulty: "beginner",
    prerequisites: ["Basic web/software usage", "Willingness to learn JavaScript or Python for test automation"],
    estimated_duration: "10 weeks (8 hrs/week)",
    estimated_weeks: 10,
    technologies: ["Playwright", "Postman", "pytest", "GitHub Actions", "JavaScript", "Python"],
    core_skills: ["Test case design", "Bug reporting", "API testing", "E2E automation", "Unit & integration testing", "CI quality gates"],
    stages: [
      {
        stage_id: "qa-stage-1",
        title: "QA Methodology & API Verification",
        description: "Design high-signal test plans, uncover edge cases, and automate API contract checks.",
        topics: [
          makeTopic(
            "qa-t1",
            "Test Strategy, Test Cases & Defect Reporting",
            ["Equivalence partitioning & boundary values", "Test pyramid & risk-based prioritization", "Reproducible bug reports with logs & steps", "Exploratory testing charters"],
            ["Write a comprehensive test plan for an authentication and checkout flow", "Document 5 reproducible bug reports with severity and root-cause clues"],
            "Deliver a structured QA test plan and traceability matrix for a web application.",
            ["course-istqb-ctfl", "course-pro-git"]
          ),
          makeTopic(
            "qa-t2",
            "Automated API Testing with Postman & pytest",
            ["HTTP status, schema & auth assertions", "Negative testing & authorization isolation", "Data-driven test collections", "Running API suites in CI"],
            ["Build a Postman collection testing CRUD + 401/404/422 edge cases", "Write Python pytest API tests verifying response contracts"],
            "Deliver an automated API regression suite covering positive, negative, and security cases.",
            ["course-postman-academy", "course-pytest-docs"]
          )
        ]
      },
      {
        stage_id: "qa-stage-2",
        title: "Browser Automation & Continuous Quality",
        description: "Build resilient end-to-end test suites that catch regressions automatically on every pull request.",
        topics: [
          makeTopic(
            "qa-t3",
            "End-to-End Automation with Playwright",
            ["Accessible locators & auto-waiting", "Page Object Model & test fixtures", "Network interception & mocking", "Trace Viewer debugging & visual checks"],
            ["Automate 5 core user journeys in Playwright without flaky sleeps", "Debug a failing test run using Playwright Trace Viewer"],
            "Create a maintainable Playwright E2E suite testing desktop and mobile viewports.",
            ["course-playwright-docs", "course-mdn-learn"]
          ),
          makeTopic(
            "qa-t4",
            "CI Quality Gates, Accessibility & Security Testing",
            ["Running Playwright & API tests in GitHub Actions", "HTML test reports & artifact uploads", "Basic accessibility & OWASP QA checks", "Flakiness reduction strategies"],
            ["Wire Playwright + API tests into a GitHub Actions workflow", "Add keyboard-navigation and broken-access checks to your QA checklist"],
            "Ship a complete QA automation repository with CI reports and zero flaky tests.",
            ["course-github-actions", "course-portswigger-academy"]
          )
        ]
      }
    ],
    projects: [
      { id: "qa-proj-1", title: "Automated API Test Suite & QA Test Plan", description: "Create a risk-based test plan paired with automated Postman/pytest contract and auth-isolation tests.", skills_practiced: ["Test case design", "API testing", "pytest"] },
      { id: "qa-proj-2", title: "Playwright E2E Automation Framework in CI", description: "Build a Page-Object Playwright suite covering responsive flows with GitHub Actions reporting.", skills_practiced: ["Playwright", "CI test pipelines", "E2E automation"] }
    ],
    milestones: [
      { id: "qa-ms-1", title: "Author high-signal test plans and bug reports", evidence: "Complete test matrix covering happy paths and boundary conditions." },
      { id: "qa-ms-2", title: "Automate API contract & auth verification", evidence: "Passing Postman/pytest API suite." },
      { id: "qa-ms-3", title: "Run reliable E2E suites in CI", evidence: "Green Playwright workflow with trace artifacts." }
    ],
    recommended_course_ids: ["course-playwright-docs", "course-postman-academy", "course-pytest-docs", "course-istqb-ctfl", "course-github-actions"]
  },
  {
    path_id: "ui-ux-designer",
    title: "UI/UX Designer",
    domain: "UI/UX Design",
    category: "UI/UX Design",
    overview: "Learn human-centered research, information architecture, wireframing, visual hierarchy, Figma design systems, accessibility standards, and usability testing.",
    difficulty: "beginner",
    prerequisites: ["No prior design background required", "Curiosity about user behavior and clean interfaces"],
    estimated_duration: "12 weeks (8 hrs/week)",
    estimated_weeks: 12,
    technologies: ["Figma", "Design Systems", "Prototyping", "HTML", "CSS", "WCAG"],
    core_skills: ["User research", "Information architecture", "Wireframing", "Visual design", "Prototyping", "Accessibility"],
    stages: [
      {
        stage_id: "ux-stage-1",
        title: "UX Research, Flows & Wireframing",
        description: "Understand user problems deeply before sketching solutions and information hierarchies.",
        topics: [
          makeTopic(
            "ux-t1",
            "User Research, Personas & Journey Mapping",
            ["Qualitative user interviews & problem framing", "Task flows & information architecture", "Competitive usability heuristics", "Synthesizing insights into design goals"],
            ["Conduct 3 structured usability interviews on an existing study app", "Map a complete user journey highlighting friction points"],
            "Produce a concise UX research brief with validated user pain points and task flows.",
            ["course-google-ux"]
          ),
          makeTopic(
            "ux-t2",
            "Wireframing & Interactive Prototyping in Figma",
            ["Low-fidelity sketches to mid-fidelity wireframes", "Figma frames, constraints & Auto Layout", "Clickable prototypes & micro-flows", "Responsive mobile + desktop layouts"],
            ["Create responsive mobile and desktop wireframes for a course explorer", "Build a clickable Figma prototype covering 3 user tasks"],
            "Deliver a tested interactive wireframe prototype in Figma.",
            ["course-figma-learn", "course-google-ux"]
          )
        ]
      },
      {
        stage_id: "ux-stage-2",
        title: "Visual Systems, Accessibility & Usability Testing",
        description: "Refine visual craft, build reusable component libraries, and validate designs with real users.",
        topics: [
          makeTopic(
            "ux-t3",
            "Visual Hierarchy, Design Systems & Accessibility",
            ["Typography scale, spacing & color contrast", "Component variants & design tokens in Figma", "WCAG AA accessibility & focus states", "Developer handoff & HTML/CSS awareness"],
            ["Build a mini design system (buttons, inputs, cards, typography) in Figma", "Audit contrast ratios and touch targets across all screens"],
            "Publish a documented Figma component library passing WCAG AA contrast checks.",
            ["course-figma-learn", "course-w3c-accessibility", "course-mdn-learn"]
          ),
          makeTopic(
            "ux-t4",
            "Usability Testing & Portfolio Case Studies",
            ["Moderated usability test scripts", "Synthesizing test findings into iterations", "Structuring problem → process → outcome case studies", "Presenting design rationale"],
            ["Run 3 usability test sessions on your high-fidelity prototype", "Document before-and-after iterations driven by user feedback"],
            "Publish 2 end-to-end UX case studies demonstrating research, iteration, and measurable clarity.",
            ["course-google-ux", "course-figma-learn"]
          )
        ]
      }
    ],
    projects: [
      { id: "ux-proj-1", title: "Mobile & Web Learning App UX Case Study", description: "Take a product from user research and journey maps through wireframes, usability testing, and refined Figma screens.", skills_practiced: ["User research", "Wireframing", "Usability testing"] },
      { id: "ux-proj-2", title: "Accessible Design System & Handoff Kit", description: "Create a WCAG-compliant Figma component system with tokens, responsive layouts, and developer specs.", skills_practiced: ["Figma", "Design systems", "Accessibility"] }
    ],
    milestones: [
      { id: "ux-ms-1", title: "Frame problems with real user research", evidence: "Completed interview synthesis and task flows." },
      { id: "ux-ms-2", title: "Build reusable accessible Figma systems", evidence: "Auto-layout component kit verified for WCAG contrast." },
      { id: "ux-ms-3", title: "Validate designs through usability testing", evidence: "Case study documenting feedback-driven iterations." }
    ],
    recommended_course_ids: ["course-figma-learn", "course-w3c-accessibility", "course-google-ux", "course-mdn-learn"]
  }
];

const COURSE_MAP = new Map(VERIFIED_COURSES.map((course) => [course.course_id, course]));
const PATH_MAP = new Map(PREDEFINED_ROADMAPS.map((roadmap) => [roadmap.path_id, roadmap]));

function getCourseById(courseId) {
  return COURSE_MAP.get(courseId) || null;
}

function getCoursesByIds(courseIds = []) {
  const seen = new Set();
  const list = [];
  for (const id of courseIds) {
    if (!id || seen.has(id)) continue;
    const found = COURSE_MAP.get(id);
    if (found && found.is_published !== false) {
      seen.add(id);
      list.push(found);
    }
  }
  return list;
}

function getPredefinedPathById(pathId) {
  return PATH_MAP.get(pathId) || null;
}

function findPredefinedPathByDomainOrTitle(query) {
  const normalized = String(query || "").trim().toLowerCase();
  if (!normalized) return null;
  if (PATH_MAP.has(normalized)) return PATH_MAP.get(normalized);
  return (
    PREDEFINED_ROADMAPS.find(
      (item) =>
        item.title.toLowerCase() === normalized ||
        item.domain.toLowerCase() === normalized ||
        item.path_id.toLowerCase() === normalized
    ) ||
    PREDEFINED_ROADMAPS.find(
      (item) =>
        item.title.toLowerCase().includes(normalized) ||
        normalized.includes(item.title.toLowerCase()) ||
        item.domain.toLowerCase().includes(normalized)
    ) ||
    null
  );
}

function matchCoursesForTopic(topicTitle, skills = [], roadmapId = null, maxResults = 3) {
  const terms = [topicTitle, ...skills]
    .map((value) => String(value || "").toLowerCase())
    .filter(Boolean);

  const scored = VERIFIED_COURSES.filter((course) => course.is_published !== false).map((course) => {
    let score = 0;
    if (roadmapId && course.related_roadmap_ids.includes(roadmapId)) score += 4;
    const haystack = [
      course.title,
      course.category,
      course.description,
      ...course.skills_covered
    ]
      .join(" ")
      .toLowerCase();

    for (const term of terms) {
      if (haystack.includes(term)) {
        score += 3;
      } else {
        const words = term.split(/[^a-z0-9+#.]+/).filter((w) => w.length >= 3);
        for (const w of words) {
          if (haystack.includes(w)) score += 1;
        }
      }
    }
    return { course, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((entry) => entry.score > 0).slice(0, maxResults).map((entry) => entry.course);
  if (top.length) return top;
  if (roadmapId && PATH_MAP.has(roadmapId)) {
    return getCoursesByIds(PATH_MAP.get(roadmapId).recommended_course_ids).slice(0, maxResults);
  }
  return VERIFIED_COURSES.slice(0, maxResults);
}

function hydratePredefinedPath(pathDef) {
  if (!pathDef) return null;
  const stages = (pathDef.stages || []).map((stage) => ({
    ...stage,
    topics: (stage.topics || []).map((topic) => ({
      ...topic,
      recommended_courses: getCoursesByIds(topic.recommended_course_ids)
    }))
  }));
  return {
    ...pathDef,
    stages,
    recommended_courses: getCoursesByIds(pathDef.recommended_course_ids)
  };
}

function listUniqueProviders() {
  return [...new Set(VERIFIED_COURSES.map((c) => c.provider))].sort((a, b) => a.localeCompare(b));
}

function listRoadmapCategories() {
  return [...new Set(PREDEFINED_ROADMAPS.map((p) => p.category))].sort((a, b) => a.localeCompare(b));
}

function listRoadmapTechnologies() {
  return [...new Set(PREDEFINED_ROADMAPS.flatMap((p) => p.technologies))].sort((a, b) => a.localeCompare(b));
}

module.exports = {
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
};
