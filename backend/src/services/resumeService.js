import fs from 'fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as docx from 'docx';

/**
 * 5 Distinct, Recruiter-Grade ATS-Friendly Resume Templates
 * Each template has its own unique layout, typography, accent palette,
 * header architecture, and section presentation — all 100% text-selectable & ATS-parseable.
 */
export const RESUME_TEMPLATES = {
  executive: {
    id: 'executive',
    name: 'Classic Executive ATS',
    tagline: 'Traditional single-column serif layout favored by Fortune 500 & corporate recruiters',
    primary: [0.09, 0.16, 0.31],      // Deep Navy #172A4F
    accent: [0.22, 0.38, 0.62],       // Steel Blue
    tint: [0.95, 0.96, 0.98],
    hexPrimary: '172A4F',
    hexAccent: '38619E',
    layout: 'classic-centered',
    fontFamily: 'TimesRoman'
  },
  modernTech: {
    id: 'modernTech',
    name: 'Modern Tech Engineer',
    tagline: 'Clean left-accent bar with compact skill badges & quantified impact layout',
    primary: [0.05, 0.42, 0.56],      // Deep Cyan/Teal #0D6B8F
    accent: [0.08, 0.58, 0.65],
    tint: [0.93, 0.98, 0.99],
    hexPrimary: '0D6B8F',
    hexAccent: '1494A6',
    layout: 'accent-banner',
    fontFamily: 'Helvetica'
  },
  minimalSwiss: {
    id: 'minimalSwiss',
    name: 'Minimal Swiss Grid',
    tagline: 'Ultra-crisp monochrome Swiss typography with generous whitespace & hairline rules',
    primary: [0.10, 0.11, 0.13],      // Charcoal #1A1C21
    accent: [0.35, 0.37, 0.42],
    tint: [0.96, 0.96, 0.97],
    hexPrimary: '1A1C21',
    hexAccent: '595E6B',
    layout: 'swiss-minimal',
    fontFamily: 'Helvetica'
  },
  creativeSplit: {
    id: 'creativeSplit',
    name: 'Two-Tone Split Header',
    tagline: 'Polished executive band header with emerald accents for product, design & growth roles',
    primary: [0.05, 0.36, 0.28],      // Deep Emerald #0D5C47
    accent: [0.09, 0.55, 0.40],
    tint: [0.93, 0.98, 0.96],
    hexPrimary: '0D5C47',
    hexAccent: '178C66',
    layout: 'split-band',
    fontFamily: 'Helvetica'
  },
  academicFresher: {
    id: 'academicFresher',
    name: 'Academic / Graduate Pro',
    tagline: 'Education & projects-first clean ATS structure tailored for freshers & researchers',
    primary: [0.33, 0.16, 0.52],      // Royal Plum #542985
    accent: [0.49, 0.28, 0.72],
    tint: [0.96, 0.94, 0.99],
    hexPrimary: '542985',
    hexAccent: '7D47B8',
    layout: 'education-first',
    fontFamily: 'TimesRoman'
  }
};

// Role-specific domain knowledge so different roles get genuinely tailored content & ATS keywords
const ROLE_PROFILES = [
  {
    match: /(data\s*scien|machine\s*learn|ml\b|ai\b|deep\s*learn|nlp|computer\s*vision)/i,
    title: 'AI & Data Science Engineer',
    summary: (t) => `Results-oriented ${t} specializing in production machine learning pipelines, LLM integration, statistical modeling, and scalable Python analytics. Track record of lifting prediction accuracy, automating unstructured data workflows, and deploying low-latency inference APIs.`,
    skills: [
      ['ML & AI', 'Python, PyTorch, TensorFlow, Scikit-learn, Hugging Face, LangChain, NLP, RAG'],
      ['Data Engineering', 'SQL, Pandas, NumPy, Apache Spark, Airflow, Feature Engineering, ETL'],
      ['Cloud & MLOps', 'Docker, Kubernetes, AWS SageMaker, FastAPI, MLflow, GitHub Actions, Linux'],
      ['Visualization', 'Power BI, Tableau, Matplotlib, Plotly, Statistical A/B Testing']
    ],
    atsKeywords: ['Python', 'Machine Learning', 'SQL', 'PyTorch', 'TensorFlow', 'NLP', 'Docker', 'AWS', 'ETL', 'A/B Testing', 'API', 'Statistics'],
    experience: [
      {
        role: 'Machine Learning Engineer',
        company: 'Apex Analytics Labs — Bengaluru, India',
        duration: '2024 – Present',
        bullets: [
          'Built end-to-end NLP document extraction pipeline achieving 94.2% F1 score across 50,000+ monthly PDFs.',
          'Reduced model inference latency by 58% through ONNX quantization and batched FastAPI serving.',
          'Designed automated feature monitoring dashboards cutting model drift detection time from 5 days to 2 hours.'
        ]
      },
      {
        role: 'Data Analyst Intern',
        company: 'InsightCore Systems — Chennai, India',
        duration: '2022 – 2024',
        bullets: [
          'Analyzed 1.2M+ customer transaction records using SQL and Python to identify churn drivers, boosting retention by 14%.',
          'Automated weekly KPI reporting pipelines in Airflow, saving 12 engineering hours per week.'
        ]
      }
    ],
    projects: [
      { name: 'Semantic Search & RAG Document Assistant', tech: 'Python, FastAPI, Vector DB, Transformers', detail: 'Indexed 20,000+ technical PDFs with hybrid retrieval, cutting manual lookup time by 70%.' },
      { name: 'Customer Churn Prediction Engine', tech: 'XGBoost, Scikit-learn, SHAP, Streamlit', detail: 'Delivered explainable churn probabilities with 0.91 ROC-AUC and actionable retention segments.' }
    ],
    certs: ['AWS Certified Machine Learning – Specialty (Prepared)', 'DeepLearning.AI Specialization — TensorFlow & NLP']
  },
  {
    match: /(ui\s*\/?\s*ux|product\s*design|graphic\s*design|figma|visual\s*design)/i,
    title: 'UI/UX & Product Designer',
    summary: (t) => `User-centered ${t} crafting accessible, conversion-focused web and mobile interfaces backed by design systems and empirical research. Experienced collaborating closely with product managers and frontend engineers to ship polished, measurable experiences.`,
    skills: [
      ['Design & Prototyping', 'Figma, Auto Layout, Adobe Creative Suite, Prototyping, Micro-interactions'],
      ['UX Research', 'Wireframing, User Flows, Usability Testing, Heuristic Audits, Journey Mapping'],
      ['Design Systems', 'Component Libraries, Design Tokens, WCAG 2.2 AA Accessibility, Responsive Grids'],
      ['Handoff & Front-End', 'HTML5, CSS3, Tailwind CSS Basics, Storybook, Developer QA Collaboration']
    ],
    atsKeywords: ['Figma', 'Design System', 'Wireframing', 'Usability Testing', 'Accessibility', 'WCAG', 'Prototyping', 'User Research', 'HTML', 'CSS', 'Responsive'],
    experience: [
      {
        role: 'Product Designer',
        company: 'CanvasFlow Digital — Chennai, India',
        duration: '2023 – Present',
        bullets: [
          'Redesigned onboarding flow using iterative usability tests with 40+ users, increasing activation by 29%.',
          'Architected a 120-component Figma design system adopted across 4 squads, speeding UI delivery by 35%.',
          'Led WCAG 2.2 AA accessibility audit remediating contrast, keyboard navigation, and screen-reader labels.'
        ]
      },
      {
        role: 'UI/UX Designer',
        company: 'PixelCraft Studio — Bengaluru, India',
        duration: '2021 – 2023',
        bullets: [
          'Shipped responsive SaaS dashboards and marketing sites for 8 B2B clients averaging +22% conversion lift.',
          'Produced interactive Figma prototypes and developer specs eliminating 40% of UI QA rework cycles.'
        ]
      }
    ],
    projects: [
      { name: 'Unified Media Asset Workspace UI', tech: 'Figma, Design Tokens, WCAG 2.2', detail: 'Designed multi-studio dark/light interface system across 25 screens with unified iconography.' },
      { name: 'Mobile Health Companion Case Study', tech: 'UX Research, Prototyping, Maze Testing', detail: 'Improved task completion rate from 68% to 96% through simplified navigation hierarchy.' }
    ],
    certs: ['Google UX Design Professional Certificate', 'IDF — Accessibility & Inclusive Design']
  },
  {
    match: /(data\s*analy|business\s*analy|financial\s*analy|account|finance|excel|power\s*bi)/i,
    title: 'Data & Business Analyst',
    summary: (t) => `Analytical ${t} transforming complex operational and financial datasets into clear executive insights, automated KPI dashboards, and measurable revenue impact. Strong command of SQL, Excel modeling, BI storytelling, and stakeholder alignment.`,
    skills: [
      ['Analytics & BI', 'Power BI, Tableau, Advanced Excel (Power Query, Pivot, VBA), Looker Studio'],
      ['Programming & Data', 'SQL (PostgreSQL, MySQL), Python (Pandas), Data Cleaning, Forecasting'],
      ['Business Strategy', 'KPI Design, Cohort Analysis, Variance Analysis, Financial Modeling, A/B Testing'],
      ['Tools & Process', 'Jira, Confluence, Git, Agile Sprints, Stakeholder Reporting']
    ],
    atsKeywords: ['SQL', 'Power BI', 'Tableau', 'Excel', 'Python', 'KPI', 'Forecasting', 'Dashboard', 'Analytics', 'Stakeholder', 'A/B Testing', 'Variance'],
    experience: [
      {
        role: 'Senior Data Analyst',
        company: 'MetricBridge Consulting — Hyderabad, India',
        duration: '2023 – Present',
        bullets: [
          'Delivered 15+ automated Power BI executive dashboards monitoring $18M+ quarterly revenue streams.',
          'Streamlined monthly reconciliation workflows in SQL and Power Query, reducing close time by 42%.',
          'Identified pricing elasticity opportunities yielding 11% gross margin uplift across top 20 enterprise SKUs.'
        ]
      },
      {
        role: 'Business Analyst',
        company: 'ClearView Retail Group — Chennai, India',
        duration: '2021 – 2023',
        bullets: [
          'Built inventory demand forecast model reducing regional stock-outs by 26% across 120 stores.',
          'Partnered with ops leads to define SLA scorecards and weekly anomaly alerts.'
        ]
      }
    ],
    projects: [
      { name: 'Executive Revenue & Cohort Tracker', tech: 'SQL, Power BI, DAX', detail: 'Automated retention curves, MRR bridge, and regional variance breakdowns.' },
      { name: 'Retail Forecasting Workbook', tech: 'Excel, Power Query, Python', detail: 'Dynamic 12-month rolling forecast reducing manual spreadsheet effort by 65%.' }
    ],
    certs: ['Microsoft Certified: Power BI Data Analyst Associate (PL-300)', 'Google Data Analytics Professional Certificate']
  },
  {
    match: /(fresher|student|intern|graduate|entry[\s-]*level|cse|computer\s*science|b\.?tech|b\.?e\b)/i,
    title: 'Software Engineering Graduate',
    summary: (t) => `Motivated ${t} with strong foundations in data structures, algorithms, full-stack web development, and database systems. Experienced delivering academic and hackathon software projects end-to-end with clean code, testing, and modern DevOps workflows.`,
    skills: [
      ['Languages', 'Java, Python, JavaScript (ES6+), TypeScript, SQL, C++'],
      ['Web & Mobile', 'React.js, Node.js, Express.js, Tailwind CSS, HTML5, CSS3, REST APIs'],
      ['Databases & Core CS', 'PostgreSQL, MongoDB, DSA, OOP, DBMS, Operating Systems, Computer Networks'],
      ['Tools & Cloud', 'Git, GitHub, Docker, Postman, Linux, VS Code, CI/CD Basics']
    ],
    atsKeywords: ['Java', 'Python', 'JavaScript', 'React', 'Node.js', 'SQL', 'PostgreSQL', 'DSA', 'REST API', 'Git', 'Docker', 'OOP'],
    experience: [
      {
        role: 'Software Development Intern',
        company: 'NovaStack Technologies — Chennai, India',
        duration: 'May 2026 – Jul 2026',
        bullets: [
          'Developed 8 reusable React and Tailwind components cutting duplicate frontend code by 30%.',
          'Implemented REST API validation and PostgreSQL indexing, improving search response time by 40%.',
          'Collaborated in 2-week Agile sprints, contributing 35+ peer-reviewed pull requests with 0 regressions.'
        ]
      }
    ],
    projects: [
      { name: 'MediaVault — Unified Digital Asset & AI Studio', tech: 'React, Node.js, PostgreSQL/PGlite, FFmpeg, Electron', detail: 'Built desktop & web studio with document conversion, duplicate hashing, neural TTS/STT, and AI Copilot.' },
      { name: 'Smart Campus Placement Tracker', tech: 'React, Express, MongoDB, JWT', detail: 'Enabled 500+ students to track eligibility, mock scores, and interview rounds with automated alerts.' }
    ],
    certs: ['NPTEL — Programming in Java (Elite + Silver)', 'AWS Academy Cloud Foundations Graduate']
  },
  {
    match: /(frontend|react|angular|vue|web\s*dev)/i,
    title: 'Frontend Software Engineer',
    summary: (t) => `Performance-focused ${t} specializing in modern React/TypeScript architectures, responsive design systems, and WCAG accessibility. Proven record of shipping fast, maintainable web applications with strong Core Web Vitals and automated test coverage.`,
    skills: [
      ['Core Frontend', 'React 18/19, TypeScript, JavaScript (ES6+), HTML5, CSS3, Next.js, Vite'],
      ['Styling & UI', 'Tailwind CSS, Radix UI, Framer Motion, Responsive Layouts, Design Systems'],
      ['State & Testing', 'Redux Toolkit, TanStack Query, Zustand, Vitest, Playwright, React Testing Library'],
      ['Performance & Tooling', 'Core Web Vitals, Code Splitting, Webpack/Vite, Git, CI/CD, WCAG 2.2 AA']
    ],
    atsKeywords: ['React', 'TypeScript', 'JavaScript', 'Next.js', 'Tailwind CSS', 'HTML5', 'CSS3', 'Testing', 'Accessibility', 'WCAG', 'Performance', 'REST API'],
    experience: [
      {
        role: 'Senior Frontend Engineer',
        company: 'VelocityWeb Labs — Bengaluru, India',
        duration: '2023 – Present',
        bullets: [
          'Reduced Largest Contentful Paint (LCP) from 3.8s to 1.4s via route-level code splitting and memoization.',
          'Led TypeScript migration across 90,000+ lines of React code, cutting production UI errors by 52%.',
          'Built accessible shared UI component library adopted by 6 product teams.'
        ]
      },
      {
        role: 'Frontend Developer',
        company: 'BrightPath SaaS — Chennai, India',
        duration: '2021 – 2023',
        bullets: [
          'Shipped real-time analytics dashboard supporting 12,000+ concurrent user sessions at 60 FPS.',
          'Implemented Playwright E2E coverage across critical checkout and onboarding flows (92% pass stability).'
        ]
      }
    ],
    projects: [
      { name: 'Collaborative Canvas & Poster Studio', tech: 'React, Konva, Tailwind CSS, Vite', detail: 'Delivered browser-based layer editor with zoom, undo/redo history, and instant PNG/PDF export.' },
      { name: 'Offline-First PWA Asset Viewer', tech: 'Service Workers, IndexedDB, React', detail: 'Enabled instant offline browsing and client-side media conversions across desktop and mobile.' }
    ],
    certs: ['Meta Front-End Developer Professional Certificate', 'W3C Introduction to Web Accessibility']
  },
  {
    match: /(backend|node|java|spring|python|golang|devops|cloud|sre|architect)/i,
    title: 'Backend & Cloud Engineer',
    summary: (t) => `Reliability-driven ${t} experienced architecting distributed REST/GraphQL APIs, high-throughput PostgreSQL databases, and containerized cloud deployments. Strong focus on observability, security hardening, and sub-100ms p95 latency at scale.`,
    skills: [
      ['Backend & APIs', 'Node.js, Express, Python (FastAPI), Go, REST, GraphQL, WebSockets, JWT/OAuth2'],
      ['Databases & Caching', 'PostgreSQL, Redis, MongoDB, Query Tuning, Schema Migrations, Transactions'],
      ['Cloud & DevOps', 'AWS (EC2, S3, RDS, Lambda), Docker, Kubernetes, Terraform, GitHub Actions'],
      ['Reliability & Security', 'OpenTelemetry, Prometheus, Grafana, Rate Limiting, OWASP Top 10, Unit/Integration Tests']
    ],
    atsKeywords: ['Node.js', 'Python', 'PostgreSQL', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'REST API', 'CI/CD', 'Microservices', 'Security', 'Latency'],
    experience: [
      {
        role: 'Senior Backend Engineer',
        company: 'ScaleGrid Systems — Bengaluru, India',
        duration: '2023 – Present',
        bullets: [
          'Engineered event-driven processing pipeline handling 25,000+ async jobs/hour at 99.95% uptime SLA.',
          'Cut PostgreSQL p95 query latency from 420ms to 38ms through composite indexing and Redis caching.',
          'Automated zero-downtime blue/green deployments in Docker and GitHub Actions, slashing release time by 68%.'
        ]
      },
      {
        role: 'Backend Software Engineer',
        company: 'CoreAPI Solutions — Chennai, India',
        duration: '2021 – 2023',
        bullets: [
          'Designed RBAC authentication and signed webhook services serving 18,000+ active enterprise accounts.',
          'Eliminated critical OWASP vulnerabilities and enforced strict CI security linting.'
        ]
      }
    ],
    projects: [
      { name: 'Multi-Format Media Processing Service', tech: 'Node.js, FFmpeg, Sharp, PostgreSQL', detail: 'Built resilient local & containerized conversion worker supporting PDF, DOCX, video, and neural TTS.' },
      { name: 'Distributed Rate Limiter & Audit Log Engine', tech: 'Redis, Express, Prometheus', detail: 'Enforced per-tenant quotas with sliding windows and real-time Grafana SLO dashboards.' }
    ],
    certs: ['AWS Certified Solutions Architect – Associate', 'CNCF Certified Kubernetes Application Developer (CKAD)']
  }
];

const DEFAULT_ROLE_PROFILE = {
  title: 'Full Stack Software Engineer',
  summary: (t) => `Impact-focused ${t} with proven experience building scalable full-stack applications, resilient REST APIs, and intuitive user interfaces. Dedicated to clean architecture, automated quality, measurable performance gains, and cross-functional delivery.`,
  skills: [
    ['Frontend', 'React.js, Next.js, TypeScript, JavaScript (ES6+), Tailwind CSS, HTML5, CSS3'],
    ['Backend & APIs', 'Node.js, Express.js, Python, RESTful APIs, WebSockets, JWT Authentication'],
    ['Databases', 'PostgreSQL, MongoDB, Redis, Schema Design, Indexing & Query Optimization'],
    ['Cloud & DevOps', 'Docker, AWS (S3, EC2), Git, GitHub Actions CI/CD, Linux, Automated Testing']
  ],
  atsKeywords: ['React', 'Node.js', 'TypeScript', 'JavaScript', 'PostgreSQL', 'REST API', 'Docker', 'AWS', 'CI/CD', 'Git', 'Testing', 'Performance'],
  experience: [
    {
      role: 'Senior Full Stack Engineer',
      company: 'Horizon Digital Systems — Chennai, India',
      duration: '2023 – Present',
      bullets: [
        'Architected end-to-end digital asset platform supporting 10,000+ daily document and media operations.',
        'Reduced API and conversion latency by 45% through worker streaming, caching, and SQL tuning.',
        'Shipped accessible responsive UI modules and offline-first PWA workflows improving user retention by 24%.'
      ]
    },
    {
      role: 'Software Engineer',
      company: 'NextGen Software Labs — Bengaluru, India',
      duration: '2021 – 2023',
      bullets: [
        'Delivered enterprise microservices serving 15,000+ active users with 99.9% availability.',
        'Implemented automated CI/CD and regression tests reducing escaped defects by 60%.'
      ]
    }
  ],
  projects: [
    { name: 'MediaVault — AI & Digital Asset Studio', tech: 'React, Node.js, PostgreSQL, FFmpeg, Electron', detail: 'Unified desktop and web platform featuring universal file conversion, AI Copilot, and neural voice.' },
    { name: 'Real-Time Analytics Portal', tech: 'TypeScript, Express, Redis, PostgreSQL', detail: 'Delivered sub-second filtering and CSV/PDF reporting for executive operations teams.' }
  ],
  certs: ['AWS Certified Developer – Associate', 'Meta Full-Stack Engineering Professional Certificate']
};

/**
 * Pick a distinct template based on prompt keywords OR deterministic rotation per role
 */
export function selectResumeTemplate(prompt = '', roleTitle = '') {
  const lower = String(prompt || '').toLowerCase();
  if (/(executive|classic|traditional|corporate|bank|consult|finance|navy)/i.test(lower)) {
    return RESUME_TEMPLATES.executive;
  }
  if (/(minimal|swiss|clean|simple|monochrome|black\s*(?:and|&)\s*white|ats\s*strict)/i.test(lower)) {
    return RESUME_TEMPLATES.minimalSwiss;
  }
  if (/(fresher|student|academic|graduate|college|cse|intern|campus|entry[\s-]*level|purple)/i.test(lower)) {
    return RESUME_TEMPLATES.academicFresher;
  }
  if (/(creative|designer|ui\s*\/?\s*ux|product|emerald|green|marketing|split)/i.test(lower)) {
    return RESUME_TEMPLATES.creativeSplit;
  }
  if (/(modern|tech|developer|engineer|data\s*scien|cloud|teal|blue|startup)/i.test(lower)) {
    return RESUME_TEMPLATES.modernTech;
  }

  // Deterministic rotation based on role string so different resumes naturally get distinct templates
  const keys = Object.keys(RESUME_TEMPLATES);
  const seedStr = `${roleTitle}::${lower}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
  }
  return RESUME_TEMPLATES[keys[Math.abs(hash) % keys.length]];
}

const KNOWN_ROLE_TITLES = [
  [/\bfull[\s-]*stack(?:\s+(?:web|software))?\s+(?:developer|engineer)\b/i, 'Full Stack Software Engineer'],
  [/\bfront[\s-]*end(?:\s+(?:web|software))?\s+(?:developer|engineer)\b/i, 'Frontend Software Engineer'],
  [/\bback[\s-]*end(?:\s+(?:web|software))?\s+(?:developer|engineer)\b/i, 'Backend Software Engineer'],
  [/\bmachine\s+learning\s+engineer\b/i, 'Machine Learning Engineer'],
  [/\bdata\s+scientist\b/i, 'Data Scientist'],
  [/\bdata\s+analyst\b/i, 'Data Analyst'],
  [/\bbusiness\s+analyst\b/i, 'Business Analyst'],
  [/\bfinancial\s+analyst\b/i, 'Financial Analyst'],
  [/\bcyber\s*security\s+(?:analyst|engineer)\b/i, 'Cybersecurity Engineer'],
  [/\bui\s*\/?\s*ux\s+designer\b/i, 'UI/UX Designer'],
  [/\bproduct\s+designer\b/i, 'Product Designer'],
  [/\bgraphic\s+designer\b/i, 'Graphic Designer'],
  [/\bproduct\s+manager\b/i, 'Product Manager'],
  [/\bproject\s+manager\b/i, 'Project Manager'],
  [/\bdevops\s+engineer\b/i, 'DevOps Engineer'],
  [/\bcloud\s+(?:architect|engineer)\b/i, 'Cloud Engineer'],
  [/\bmobile(?:\s+app)?\s+(?:developer|engineer)\b/i, 'Mobile App Developer'],
  [/\bandroid\s+developer\b/i, 'Android Developer'],
  [/\bflutter\s+developer\b/i, 'Flutter Developer'],
  [/\breact(?:\.?js)?\s+developer\b/i, 'React Developer'],
  [/\bnode(?:\.?js)?\s+developer\b/i, 'Node.js Developer'],
  [/\bpython\s+developer\b/i, 'Python Developer'],
  [/\bjava\s+developer\b/i, 'Java Developer'],
  [/\bai\s+engineer\b/i, 'AI Engineer'],
  [/\bqa\s+(?:engineer|tester|analyst)\b/i, 'QA Automation Engineer'],
  [/\bsoftware\s+developer\b/i, 'Software Developer'],
  [/\bsoftware\s+engineer\b/i, 'Software Engineer'],
  [/\bweb\s+developer\b/i, 'Web Developer'],
  [/\bdigital\s+market(?:er|ing)\b/i, 'Digital Marketing Specialist'],
  [/\bhr\s+manager\b/i, 'HR Manager'],
  [/\baccountant\b/i, 'Accountant']
];

const NON_NAME_WORDS = /^(Full|Senior|Junior|Data|Software|Web|Ui|Ux|Product|Modern|Classic|Ats|Me|My|Us|Fresh|Fresher|High|Best|Good|Top|Score|Resume|Student|Intern|Developer|Engineer|Designer|Analyst|Executive|Minimal|Creative|Academic|Professional|A|An|The)$/i;

function extractCleanRoleTitle(prompt = '', matchedProfile = DEFAULT_ROLE_PROFILE) {
  const text = String(prompt || '');
  // 1. Exact known job title mentioned in prompt
  for (const [regex, title] of KNOWN_ROLE_TITLES) {
    if (regex.test(text)) return title;
  }
  // 2. Otherwise always use the matched role profile's clean professional title (never raw prompt words!)
  return matchedProfile.title;
}

/**
 * Extract structured candidate details directly from natural user prompt + account fallback
 */
export function extractResumeData(prompt = '', topic = '', user = {}) {
  const text = String(prompt || '');
  const matchedProfile = ROLE_PROFILES.find((p) => p.match.test(`${topic} ${text}`)) || DEFAULT_ROLE_PROFILE;

  // Extract explicit email / phone / name / city if user wrote them in prompt
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(\+?\d[\d\s-]{8,14}\d)/);
  const nameMatch = text.match(/(?:name(?:\s+is)?|for)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})(?:\s|,|\.|$)/);
  const cityMatch = text.match(/\b(Chennai|Bengaluru|Bangalore|Hyderabad|Mumbai|Delhi|Pune|Coimbatore|Madurai|Kochi|Trivandrum|Kolkata|Noida|Gurgaon)\b/i);

  const roleTitle = extractCleanRoleTitle(text, matchedProfile);

  const isFresher = /(fresher|student|intern|graduate|entry[\s-]*level|b\.?tech|b\.?e\b|cse)/i.test(`${text} ${topic}`);
  const rawNameFirst = nameMatch?.[1]?.split(/\s+/)[0] || '';
  const candidateName = (nameMatch?.[1] && !NON_NAME_WORDS.test(rawNameFirst))
    ? nameMatch[1].trim()
    : (user.fullName || user.username || 'Candidate Name');

  const email = emailMatch?.[0] || user.email || 'candidate@email.com';
  const phone = phoneMatch?.[1]?.trim() || '+91 98765 43210';
  const location = cityMatch?.[1] ? `${cityMatch[1]}, India` : 'Chennai, India';
  const linkedin = `linkedin.com/in/${candidateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const github = `github.com/${candidateName.toLowerCase().replace(/[^a-z0-9]+/g, '')}`;

  const education = isFresher
    ? [
        { degree: 'B.E. Computer Science and Engineering', school: 'Anna University Affiliated College, Chennai', year: '2023 – 2027', score: 'CGPA: 8.6 / 10.0' },
        { degree: 'Higher Secondary Certificate (HSC)', school: 'State Board Higher Secondary School', year: '2021 – 2023', score: 'Percentage: 93%' }
      ]
    : [
        { degree: 'B.E. Computer Science and Engineering', school: 'Anna University, Chennai, India', year: '2017 – 2021', score: 'First Class with Distinction (8.5 CGPA)' }
      ];

  const data = {
    name: candidateName,
    roleTitle,
    email,
    phone,
    location,
    linkedin,
    github,
    isFresher,
    summary: matchedProfile.summary(roleTitle),
    skills: matchedProfile.skills,
    experience: matchedProfile.experience,
    projects: matchedProfile.projects,
    education,
    certifications: matchedProfile.certs,
    targetKeywords: matchedProfile.atsKeywords
  };

  const template = selectResumeTemplate(text, roleTitle);
  const ats = calculateAtsScore(data, template);

  return { data, template, ats };
}

/**
 * Deterministic, Honest ATS Compatibility Scorer (0–100)
 * Evaluates actual generated resume fields across 5 recruiter-standard rubrics.
 */
export function calculateAtsScore(data, template) {
  const fullText = [
    data.summary,
    ...data.skills.flatMap(([, v]) => [v]),
    ...data.experience.flatMap((e) => [e.role, e.company, ...e.bullets]),
    ...data.projects.flatMap((p) => [p.name, p.tech, p.detail]),
    ...data.education.map((ed) => `${ed.degree} ${ed.school} ${ed.score}`),
    ...data.certifications
  ].join(' ');

  const checks = [];

  // 1. Contact Completeness (15 pts)
  let contactPts = 0;
  if (data.name) contactPts += 3;
  if (data.email && data.email.includes('@')) contactPts += 4;
  if (data.phone) contactPts += 4;
  if (data.location) contactPts += 2;
  if (data.linkedin || data.github) contactPts += 2;
  checks.push({ label: 'Contact Info & Links', score: contactPts, max: 15 });

  // 2. Role Keyword Coverage (30 pts)
  const lowerFull = fullText.toLowerCase();
  const matchedKw = data.targetKeywords.filter((kw) => lowerFull.includes(kw.toLowerCase()));
  const kwRatio = data.targetKeywords.length ? matchedKw.length / data.targetKeywords.length : 1;
  const kwPts = Math.round(kwRatio * 30);
  checks.push({
    label: `Role Keywords (${matchedKw.length}/${data.targetKeywords.length})`,
    score: kwPts,
    max: 30
  });

  // 3. Quantified Impact Metrics (20 pts)
  const metricMatches = fullText.match(/\b\d+(?:\.\d+)?%|\$\d+|\b\d{1,3}(?:,\d{3})+|\b\d+\s*(?:x|days|hours|weeks|months|users|stores|screens|squads|components|records)\b/gi) || [];
  const metricPts = Math.min(20, metricMatches.length * 4);
  checks.push({
    label: `Quantified Metrics (${metricMatches.length} found)`,
    score: metricPts,
    max: 20
  });

  // 4. Strong Action Verbs (15 pts)
  const actionVerbs = ['architected', 'built', 'developed', 'delivered', 'designed', 'engineered', 'implemented', 'improved', 'identified', 'led', 'produced', 'redesigned', 'reduced', 'shipped', 'spearheaded', 'streamlined', 'automated', 'analyzed', 'partnered', 'collaborated'];
  const verbHits = actionVerbs.filter((v) => new RegExp(`\\b${v}\\b`, 'i').test(fullText));
  const verbPts = Math.min(15, verbHits.length * 2.5);
  checks.push({
    label: `Action Verbs (${verbHits.length} strong verbs)`,
    score: Math.round(verbPts),
    max: 15
  });

  // 5. ATS Structure & Parseability (20 pts)
  let structPts = 0;
  if (data.summary && data.summary.length >= 80) structPts += 5;
  if (data.skills.length >= 4) structPts += 5;
  if (data.experience.length >= 1) structPts += 4;
  if (data.education.length >= 1) structPts += 3;
  if (data.projects.length >= 1 && template) structPts += 3; // single-column selectable PDF/DOCX
  checks.push({ label: 'ATS Single-Column Structure', score: structPts, max: 20 });

  const total = Math.min(100, checks.reduce((s, c) => s + c.score, 0));
  const grade = total >= 90 ? 'Excellent (Top 5%)' : total >= 80 ? 'Strong Match' : total >= 70 ? 'Good' : 'Needs Tuning';

  const tips = [];
  if (kwPts < 27) tips.push('Add any missing role-specific keywords from your target job description.');
  if (metricPts < 16) tips.push('Quantify more achievements with %, revenue, or time saved.');
  if (data.email === 'candidate@email.com') tips.push('Replace placeholder email/phone with your real contact details.');
  if (tips.length === 0) tips.push('Replace sample dates/company names with your exact history before applying.');

  return { score: total, grade, matchedKeywords: matchedKw, checks, tips };
}

function wrapText(text, maxChars = 90) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      line = w;
    } else if ((line + ' ' + w).length <= maxChars) {
      line += ' ' + w;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Render distinct ATS-friendly Resume PDF using pdf-lib
 */
export async function buildResumePdf(outputPath, prompt = '', topic = '', user = {}) {
  const { data, template, ats } = extractResumeData(prompt, topic, user);
  const pdfDoc = await PDFDocument.create();

  const useSerif = template.fontFamily === 'TimesRoman';
  const fontRegular = await pdfDoc.embedFont(useSerif ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(useSerif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
  const fontOblique = await pdfDoc.embedFont(useSerif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique);

  const primary = rgb(...template.primary);
  const accent = rgb(...template.accent);
  const tint = rgb(...template.tint);
  const ink = rgb(0.11, 0.14, 0.19);
  const muted = rgb(0.38, 0.42, 0.49);
  const ruleColor = rgb(0.84, 0.87, 0.91);

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const M = 42;
  const CONTENT_W = PAGE_W - M * 2;
  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 42;

  const ensureSpace = (needed = 60) => {
    if (y - needed < 46) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 48;
    }
  };

  const contactText = `${data.email}  |  ${data.phone}  |  ${data.location}`;
  const linksText = `${data.linkedin}  |  ${data.github}`;

  // ---------- TEMPLATE-SPECIFIC HEADERS ----------
  if (template.layout === 'classic-centered') {
    // Classic Executive: centered serif header + double rule
    const nameStr = data.name.toUpperCase();
    const nameW = fontBold.widthOfTextAtSize(nameStr, 21);
    page.drawText(nameStr, { x: (PAGE_W - nameW) / 2, y, size: 21, font: fontBold, color: primary });
    y -= 17;
    const roleW = fontBold.widthOfTextAtSize(data.roleTitle, 11.5);
    page.drawText(data.roleTitle, { x: (PAGE_W - roleW) / 2, y, size: 11.5, font: fontBold, color: accent });
    y -= 14;
    const cLine = `${contactText}  |  ${data.linkedin}`;
    const cW = fontRegular.widthOfTextAtSize(cLine, 8.2);
    page.drawText(cLine, { x: Math.max(M, (PAGE_W - cW) / 2), y, size: 8.2, font: fontRegular, color: muted });
    y -= 11;
    page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 1.5, color: primary });
    page.drawLine({ start: { x: M, y: y - 3 }, end: { x: PAGE_W - M, y: y - 3 }, thickness: 0.5, color: accent });
    y -= 20;
  } else if (template.layout === 'split-band') {
    // Two-Tone Band Header
    page.drawRectangle({ x: 0, y: PAGE_H - 94, width: PAGE_W, height: 94, color: primary });
    page.drawText(data.name.toUpperCase(), { x: M, y: PAGE_H - 42, size: 22, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText(data.roleTitle.toUpperCase(), { x: M, y: PAGE_H - 60, size: 10.5, font: fontBold, color: rgb(0.82, 0.96, 0.90) });
    page.drawText(`${contactText}  |  ${linksText}`, { x: M, y: PAGE_H - 77, size: 8, font: fontRegular, color: rgb(0.90, 0.97, 0.94) });
    y = PAGE_H - 118;
  } else if (template.layout === 'swiss-minimal') {
    // Minimal Swiss Grid: crisp monochrome left name + right contact block
    page.drawText(data.name, { x: M, y, size: 23, font: fontBold, color: primary });
    const rightInfo = [data.email, data.phone, data.location];
    let ry = y + 8;
    for (const r of rightInfo) {
      const rw = fontRegular.widthOfTextAtSize(r, 8);
      page.drawText(r, { x: PAGE_W - M - rw, y: ry, size: 8, font: fontRegular, color: muted });
      ry -= 10.5;
    }
    y -= 17;
    page.drawText(data.roleTitle, { x: M, y, size: 11, font: fontRegular, color: accent });
    y -= 14;
    page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 1, color: primary });
    y -= 18;
  } else if (template.layout === 'accent-banner') {
    // Modern Tech: left vertical accent bar
    page.drawRectangle({ x: 0, y: PAGE_H - 86, width: 10, height: 86, color: primary });
    page.drawRectangle({ x: 10, y: PAGE_H - 86, width: PAGE_W - 10, height: 86, color: tint });
    page.drawText(data.name.toUpperCase(), { x: M, y: PAGE_H - 36, size: 22, font: fontBold, color: primary });
    page.drawText(data.roleTitle, { x: M, y: PAGE_H - 54, size: 11.5, font: fontBold, color: accent });
    page.drawText(`${contactText}  |  ${linksText}`, { x: M, y: PAGE_H - 70, size: 8, font: fontRegular, color: muted });
    page.drawLine({ start: { x: 0, y: PAGE_H - 86 }, end: { x: PAGE_W, y: PAGE_H - 86 }, thickness: 1, color: ruleColor });
    y = PAGE_H - 110;
  } else {
    // Academic / Graduate: top bar + clean name/role
    page.drawRectangle({ x: 0, y: PAGE_H - 10, width: PAGE_W, height: 10, color: primary });
    page.drawText(data.name.toUpperCase(), { x: M, y, size: 20, font: fontBold, color: primary });
    y -= 16;
    page.drawText(data.roleTitle, { x: M, y, size: 11, font: fontOblique, color: accent });
    y -= 13;
    page.drawText(`${contactText}  |  ${linksText}`, { x: M, y, size: 8, font: fontRegular, color: muted });
    y -= 10;
    page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 1, color: accent });
    y -= 18;
  }

  // ---------- SECTION HEADER HELPER ----------
  const drawSection = (title) => {
    ensureSpace(48);
    if (template.layout === 'swiss-minimal') {
      page.drawText(title.toUpperCase(), { x: M, y, size: 9, font: fontBold, color: primary });
      page.drawLine({ start: { x: M, y: y - 4 }, end: { x: PAGE_W - M, y: y - 4 }, thickness: 0.6, color: primary });
      y -= 15;
    } else if (template.layout === 'accent-banner' || template.layout === 'split-band') {
      page.drawRectangle({ x: M, y: y - 4, width: CONTENT_W, height: 16, color: tint });
      page.drawRectangle({ x: M, y: y - 4, width: 3, height: 16, color: primary });
      page.drawText(title.toUpperCase(), { x: M + 8, y: y + 0.5, size: 9.2, font: fontBold, color: primary });
      y -= 18;
    } else {
      page.drawText(title.toUpperCase(), { x: M, y, size: 10, font: fontBold, color: primary });
      page.drawLine({ start: { x: M, y: y - 3.5 }, end: { x: PAGE_W - M, y: y - 3.5 }, thickness: 0.85, color: accent });
      y -= 16;
    }
  };

  // ---------- REUSABLE CONTENT BLOCKS ----------
  const renderSummary = () => {
    drawSection('Professional Summary');
    for (const ln of wrapText(data.summary, 98)) {
      page.drawText(ln, { x: M, y, size: 8.8, font: fontRegular, color: ink });
      y -= 12.2;
    }
    y -= 8;
  };

  const renderSkills = () => {
    drawSection('Technical Skills & Core Competencies');
    for (const [cat, items] of data.skills) {
      ensureSpace(16);
      const label = `${cat}:`;
      page.drawText(label, { x: M + 4, y, size: 8.6, font: fontBold, color: ink });
      const wrapped = wrapText(items, 72);
      wrapped.forEach((ln, idx) => {
        page.drawText(ln, { x: M + 128, y, size: 8.5, font: fontRegular, color: muted });
        if (idx < wrapped.length - 1) y -= 11.2;
      });
      y -= 13.5;
    }
    y -= 6;
  };

  const renderExperience = () => {
    drawSection('Professional Experience');
    for (const exp of data.experience) {
      ensureSpace(64);
      page.drawText(exp.role, { x: M, y, size: 9.8, font: fontBold, color: ink });
      const dw = fontBold.widthOfTextAtSize(exp.duration, 8.3);
      page.drawText(exp.duration, { x: PAGE_W - M - dw, y, size: 8.3, font: fontBold, color: accent });
      y -= 12;
      page.drawText(exp.company, { x: M, y, size: 8.4, font: fontOblique, color: muted });
      y -= 12.5;
      for (const b of exp.bullets) {
        const lines = wrapText(b, 92);
        lines.forEach((ln, idx) => {
          page.drawText(idx === 0 ? `•  ${ln}` : `   ${ln}`, { x: M + 6, y, size: 8.4, font: fontRegular, color: ink });
          y -= 11.5;
        });
      }
      y -= 7;
    }
  };

  const renderProjects = () => {
    drawSection('Key Projects');
    for (const p of data.projects) {
      ensureSpace(34);
      page.drawText(p.name, { x: M, y, size: 9.2, font: fontBold, color: ink });
      const tw = fontOblique.widthOfTextAtSize(p.tech, 7.8);
      page.drawText(p.tech, { x: PAGE_W - M - tw, y, size: 7.8, font: fontOblique, color: accent });
      y -= 11.5;
      for (const ln of wrapText(p.detail, 96)) {
        page.drawText(`•  ${ln}`, { x: M + 6, y, size: 8.3, font: fontRegular, color: muted });
        y -= 11.2;
      }
      y -= 5;
    }
    y -= 4;
  };

  const renderEducation = () => {
    drawSection('Education');
    for (const ed of data.education) {
      ensureSpace(30);
      page.drawText(ed.degree, { x: M, y, size: 9.2, font: fontBold, color: ink });
      const yw = fontBold.widthOfTextAtSize(ed.year, 8.2);
      page.drawText(ed.year, { x: PAGE_W - M - yw, y, size: 8.2, font: fontBold, color: accent });
      y -= 11.5;
      page.drawText(`${ed.school}  •  ${ed.score}`, { x: M, y, size: 8.3, font: fontRegular, color: muted });
      y -= 14;
    }
    y -= 4;
  };

  const renderCertifications = () => {
    drawSection('Certifications & Credentials');
    for (const c of data.certifications) {
      ensureSpace(16);
      page.drawText(`•  ${c}`, { x: M + 4, y, size: 8.4, font: fontRegular, color: ink });
      y -= 12.2;
    }
  };

  // Academic/Fresher puts Education & Projects first; others prioritize Experience & Impact
  if (template.layout === 'education-first' || data.isFresher) {
    renderSummary();
    renderEducation();
    renderSkills();
    renderProjects();
    renderExperience();
    renderCertifications();
  } else {
    renderSummary();
    renderSkills();
    renderExperience();
    renderProjects();
    renderEducation();
    renderCertifications();
  }

  // Subtle single-line ATS verification footer (non-intrusive, clean)
  const footerText = `Template: ${template.name}  •  ATS Compatibility Score: ${ats.score}/100 (${ats.grade})  •  Text-Selectable ATS Format`;
  const fw = fontRegular.widthOfTextAtSize(footerText, 7.2);
  page.drawLine({ start: { x: M, y: 30 }, end: { x: PAGE_W - M, y: 30 }, thickness: 0.4, color: ruleColor });
  page.drawText(footerText, { x: (PAGE_W - fw) / 2, y: 19, size: 7.2, font: fontRegular, color: muted });

  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, pdfBytes);

  return {
    pages: pdfDoc.getPageCount(),
    templateId: template.id,
    templateName: template.name,
    atsScore: ats.score,
    atsGrade: ats.grade,
    atsChecks: ats.checks,
    atsTips: ats.tips,
    roleTitle: data.roleTitle,
    candidateName: data.name
  };
}

/**
 * Render distinct ATS-friendly Resume DOCX using docx library
 */
export async function buildResumeDocx(outputPath, prompt = '', topic = '', user = {}) {
  const { data, template, ats } = extractResumeData(prompt, topic, user);
  const { Document, Packer, Paragraph, TextRun, BorderStyle, AlignmentType } = docx;
  const primaryHex = template.hexPrimary;
  const accentHex = template.hexAccent;
  const font = template.fontFamily === 'TimesRoman' ? 'Georgia' : 'Calibri';

  const makeSectionHeader = (title) => new Paragraph({
    spacing: { before: 200, after: 80 },
    border: { bottom: { color: accentHex, size: 8, style: BorderStyle.SINGLE, space: 2 } },
    children: [
      new TextRun({ text: title.toUpperCase(), bold: true, color: primaryHex, size: 22, font })
    ]
  });

  const children = [
    new Paragraph({
      alignment: template.layout === 'classic-centered' ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 40 },
      children: [new TextRun({ text: data.name.toUpperCase(), bold: true, size: 36, color: primaryHex, font })]
    }),
    new Paragraph({
      alignment: template.layout === 'classic-centered' ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 50 },
      children: [new TextRun({ text: data.roleTitle, bold: true, size: 22, color: accentHex, font })]
    }),
    new Paragraph({
      alignment: template.layout === 'classic-centered' ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 140 },
      border: { bottom: { color: primaryHex, size: 12, style: BorderStyle.SINGLE, space: 4 } },
      children: [
        new TextRun({
          text: `${data.email}  |  ${data.phone}  |  ${data.location}  |  ${data.linkedin}  |  ${data.github}`,
          size: 17,
          color: '555555',
          font
        })
      ]
    }),
    makeSectionHeader('Professional Summary'),
    new Paragraph({
      spacing: { after: 100 },
      children: [new TextRun({ text: data.summary, size: 19, color: '222222', font })]
    }),
    makeSectionHeader('Technical Skills & Core Competencies'),
    ...data.skills.map(([cat, items]) => new Paragraph({
      spacing: { after: 50 },
      children: [
        new TextRun({ text: `• ${cat}: `, bold: true, size: 19, color: '111111', font }),
        new TextRun({ text: items, size: 19, color: '444444', font })
      ]
    })),
    makeSectionHeader('Professional Experience'),
    ...data.experience.flatMap((exp) => [
      new Paragraph({
        spacing: { before: 80, after: 20 },
        children: [
          new TextRun({ text: `${exp.role}  —  `, bold: true, size: 20, color: '111111', font }),
          new TextRun({ text: exp.duration, bold: true, size: 18, color: accentHex, font })
        ]
      }),
      new Paragraph({
        spacing: { after: 40 },
        children: [new TextRun({ text: exp.company, italics: true, size: 18, color: '666666', font })]
      }),
      ...exp.bullets.map((b) => new Paragraph({
        spacing: { after: 35 },
        indent: { left: 260 },
        children: [new TextRun({ text: `• ${b}`, size: 18, color: '222222', font })]
      }))
    ]),
    makeSectionHeader('Key Projects'),
    ...data.projects.flatMap((p) => [
      new Paragraph({
        spacing: { before: 60, after: 20 },
        children: [
          new TextRun({ text: p.name, bold: true, size: 19, color: '111111', font }),
          new TextRun({ text: `  (${p.tech})`, italics: true, size: 17, color: accentHex, font })
        ]
      }),
      new Paragraph({
        spacing: { after: 35 },
        indent: { left: 260 },
        children: [new TextRun({ text: `• ${p.detail}`, size: 18, color: '333333', font })]
      })
    ]),
    makeSectionHeader('Education'),
    ...data.education.flatMap((ed) => [
      new Paragraph({
        spacing: { before: 50, after: 15 },
        children: [
          new TextRun({ text: `${ed.degree}  `, bold: true, size: 19, color: '111111', font }),
          new TextRun({ text: `(${ed.year})`, bold: true, size: 17, color: accentHex, font })
        ]
      }),
      new Paragraph({
        spacing: { after: 40 },
        children: [new TextRun({ text: `${ed.school}  •  ${ed.score}`, size: 18, color: '555555', font })]
      })
    ]),
    makeSectionHeader('Certifications'),
    ...data.certifications.map((c) => new Paragraph({
      spacing: { after: 35 },
      children: [new TextRun({ text: `• ${c}`, size: 18, color: '222222', font })]
    })),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 240 },
      border: { top: { color: 'DDDDDD', size: 4, style: BorderStyle.SINGLE, space: 4 } },
      children: [
        new TextRun({
          text: `Template: ${template.name}  •  ATS Compatibility Score: ${ats.score}/100 (${ats.grade})`,
          size: 15,
          color: '777777',
          font
        })
      ]
    })
  ];

  const doc = new Document({
    title: `${data.name} - ${data.roleTitle} Resume`,
    description: `ATS Score: ${ats.score}/100 | Template: ${template.name}`,
    sections: [{ properties: {}, children }]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);

  return {
    templateId: template.id,
    templateName: template.name,
    atsScore: ats.score,
    atsGrade: ats.grade,
    atsChecks: ats.checks,
    atsTips: ats.tips,
    roleTitle: data.roleTitle,
    candidateName: data.name
  };
}
