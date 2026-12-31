export type ProjectItem = {
  title: string;
  summary: string;
  stack: string[];
  repoUrl?: string;
  aiPrompt: string;
};

export type ExperienceItem = {
  role: string;
  company: string;
  period: string;
  highlights: string[];
  aiPrompt: string;
};

export type CertificateItem = {
  title: string;
  issuer: string;
  date: string;
  credentialId: string;
  verifyUrl: string;
};

export const PROFILE = {
  name: "Mohamed AFKIR",
  role: "Data Science, Big Data & AI Engineering Student",
  school: "ENSA Agadir · Morocco",
  availability: "Seeking 4–6 Month PFE Internship in Data Science, Big Data & AI",
  bio: "Final-year engineering student (SDBDIA) building end-to-end streaming data pipelines, computer vision systems, and applied AI applications.",
  email: "er.afkirmohamed@gmail.com",
  github: "https://github.com/M-AFKIR",
  linkedin: "https://www.linkedin.com/in/mohamed-afkir-eng/",
  cvPath: "/Afkir_mohamed_CV_EN.pdf",
};

export const PROJECTS: ProjectItem[] = [
  {
    title: "Real-Time Fraud Detection Streaming Pipeline",
    summary:
      "End-to-end Confluent Kafka to Databricks Lakeflow (Bronze/Silver/Gold) pipeline with a Unity Catalog MLflow ensemble model and real-time Qt monitoring dashboard.",
    stack: ["Apache Kafka", "Databricks", "PySpark", "MLflow", "PostgreSQL", "Qt"],
    repoUrl: "https://github.com/M-AFKIR/fraud_detection",
    aiPrompt:
      "Explain the architecture and tech stack of Mohamed's Real-Time Fraud Detection Streaming Pipeline.",
  },
  {
    title: "SmartAgriVoltaics – Big Data & Solar Prediction",
    summary:
      "Containerized Big Data architecture orchestrating Kafka, PySpark, MongoDB, and FastAPI via Docker for continuous meteorological ingestion and solar energy prediction.",
    stack: ["Apache Kafka", "PySpark", "MongoDB", "FastAPI", "Docker"],
    aiPrompt:
      "How does Mohamed's SmartAgriVoltaics project handle meteorological data and solar prediction?",
  },
  {
    title: "TomatoGrade – Industrial Tomato Sorting System",
    summary:
      "Real-time industrial quality-control system combining a custom CNN, YOLOv8, and live OpenCV camera feed with a Next.js and FastAPI interface.",
    stack: ["Python", "YOLOv8", "CNN", "OpenCV", "FastAPI", "Next.js"],
    repoUrl:
      "https://github.com/prof-elhajji/projet-machine-learning-industriel-tomato-grading",
    aiPrompt:
      "Tell me about TomatoGrade and how Mohamed used computer vision for industrial sorting.",
  },
  {
    title: "Hotel Database Management System",
    summary:
      "Full-stack room booking and hotel operations platform powered by advanced Oracle PL/SQL triggers and procedures, Spring Boot, and React.",
    stack: ["Oracle DB", "PL/SQL", "Spring Boot", "Java", "React"],
    repoUrl: "https://github.com/M-AFKIR/hotel_DB",
    aiPrompt:
      "What database features and stack did Mohamed build in the Hotel Database Management System?",
  },
  {
    title: "AOSmovies Web Application",
    summary:
      "Full-stack movie discovery and streaming web app built with React and Firebase, submitted to the OpenDocs Hackathon.",
    stack: ["React", "Firebase", "JavaScript"],
    repoUrl: "https://github.com/M-AFKIR/AOSmovies",
    aiPrompt: "Tell me about the AOSmovies project and Mohamed's work with React and Firebase.",
  },
];

export const EXPERIENCES: ExperienceItem[] = [
  {
    role: "Software & Data Engineering Intern",
    company: "Solar Alliance Technologies",
    period: "Jul 2026 – Aug 2026",
    highlights: [
      "Built a real-time Big Data telemetry pipeline to monitor agrivoltaic solar farms.",
      "Designed and deployed a predictive ML model optimizing solar panel tracking and energy output.",
    ],
    aiPrompt:
      "What did Mohamed build during his internship at Solar Alliance Technologies?",
  },
  {
    role: "Software Development Intern",
    company: "VALA BLEU · Agadir",
    period: "Jul 2025 – Aug 2025",
    highlights: [
      "Designed and developed the AOSmovies streaming and movie discovery web application.",
      "Integrated external APIs and structured backend storage with React and Firebase.",
    ],
    aiPrompt: "Tell me about Mohamed's Software Development internship at VALA BLEU.",
  },
];

export const EDUCATION = [
  {
    degree: "Engineering Degree (Master's Level) — Data Science, Big Data & AI",
    school: "ENSA Agadir",
    period: "2024 – 2027 (Expected)",
  },
  {
    degree: "Integrated Preparatory Classes for Engineering Schools",
    school: "ENSA Agadir",
    period: "2022 – 2024",
  },
  {
    degree: "Baccalauréat in Physical Sciences",
    school: "Lycée Almajd, Azrou",
    period: "2022",
  },
];

export const CERTIFICATES: CertificateItem[] = [
  {
    title: "Claude 101 — Course Completion Badge",
    issuer: "Claude Academy (Anthropic)",
    date: "Dec 2026",
    credentialId: "9fd91acc1fa1",
    verifyUrl:
      "https://academy.claude.com/verify/9fd91acc1fa187fc383dc66ea04d795a",
  },
  {
    title: "Data Engineering Foundations with SQL and Python",
    issuer: "Edureka · Coursera",
    date: "Nov 2026",
    credentialId: "R2U99N8H34UQ",
    verifyUrl: "https://coursera.org/verify/R2U99N8H34UQ",
  },
  {
    title: "PySpark & Python: Hands-On Guide to Data Processing",
    issuer: "EDUCBA · Coursera",
    date: "Nov 2026",
    credentialId: "SVGYKORPCCXW",
    verifyUrl: "https://coursera.org/verify/SVGYKORPCCXW",
  },
  {
    title: "Data Analytics with Python",
    issuer: "Simplilearn · Coursera",
    date: "May 2026",
    credentialId: "DQLMBBQHZ68U",
    verifyUrl: "https://coursera.org/verify/DQLMBBQHZ68U",
  },
];

export const SKILL_GROUPS = [
  {
    category: "Big Data & Data Engineering",
    items: ["Apache Spark (PySpark)", "Apache Kafka", "Databricks Lakeflow", "Unity Catalog", "ETL"],
  },
  {
    category: "AI & Machine Learning",
    items: ["TensorFlow", "Keras", "Scikit-learn", "YOLOv8", "CNN", "OpenCV", "MLflow"],
  },
  {
    category: "Languages & Databases",
    items: ["Python", "SQL", "PL/SQL", "C", "Java", "JavaScript", "PostgreSQL", "MongoDB", "Oracle DB", "MySQL"],
  },
  {
    category: "Web & DevOps",
    items: ["FastAPI", "Next.js", "React", "Spring Boot", "Firebase", "Docker", "Git", "Linux"],
  },
  {
    category: "Spoken Languages",
    items: ["Arabic (Native)", "French (Fluent)", "English (Professional)"],
  },
];

export const STARTER_PROMPTS = [
  "Summarize Mohamed's Big Data & AI profile for a recruiter",
  "What streaming & Kafka projects has he built?",
  "List his certifications (Claude Academy & Coursera) with verification links",
  "Tell me about his internship at Solar Alliance Technologies",
];
