// Real portfolio content, shared by every concept preview.
export const PERSON = {
  name: 'Ayush Kumar',
  role: 'AI + ERP + automation engineer at Keepsake Automation',
  headline: 'Building AI‑powered ERP & industrial software systems',
  bio: 'I help organizations build ERPNext solutions, AI assistants, cloud infrastructure, and industrial automation platforms that scale — from factory floor to cloud.',
  facts: [['5+', 'Projects delivered'], ['8+', 'ERP customisations'], ['2+', 'AI integrations'], ['2+', 'Years experience']],
  email: 'kunalayush30@gmail.com',
  linkedin: 'https://linkedin.com/in/ayush-kumar-07669930b',
  github: 'https://github.com/ayushkr300',
  calendly: 'https://calendly.com/ayushkumar',
  resume: '../Ayush_Kumar%202.pdf',
};

export const SKILLS = [
  { group: 'ERP / Frappe', items: [['ERPNext', 90], ['Frappe', 88], ['Custom Apps', 85], ['Workflows', 82]] },
  { group: 'AI / ML', items: [['OpenAI API', 85], ['MCP Protocol', 80], ['RAG Systems', 75], ['Prompt Eng.', 82]] },
  { group: 'Cloud / DevOps', items: [['AWS', 78], ['Docker', 75], ['Lambda', 80], ['CloudWatch', 72]] },
  { group: 'Backend', items: [['Python', 88], ['Node.js', 78], ['Laravel', 72], ['REST APIs', 85]] },
  { group: 'Frontend', items: [['React', 78], ['JavaScript', 82], ['HTML/CSS', 85], ['Jinja', 80]] },
  { group: 'Databases', items: [['MySQL', 85], ['MariaDB', 82], ['PostgreSQL', 70], ['Redis', 65]] },
];

export const PROJECTS = [
  { title: 'Welding Data Management Platform', metric: '↑ 40% faster quality review',
    problem: 'Manual logging of KUKA robot welding data caused delays and quality blind spots on the factory floor.',
    solution: 'Built a full-stack platform to collect, store, and visualise welding telemetry in real time with automated reporting.',
    route: ['KUKA welding robots', 'FTP export', 'Lambda', 'S3', 'MySQL', 'React dashboard'] },
  { title: 'AI Assistant for ERPNext', metric: '↓ 60% report generation time',
    problem: 'ERP users struggled to query business data without knowing Frappe’s document model or writing reports.',
    solution: 'Integrated an AI assistant with MCP tool-calling that lets users ask natural-language questions and get live ERP data back.',
    route: ['ERP users', 'LLM (OpenAI)', 'MCP server', 'ERPNext'] },
  { title: 'Real-Time Telemetry Dashboard', metric: 'Real-time monitoring across 3 shifts',
    problem: 'Production managers had no live visibility into machine uptime, cycle counts, or weld quality across shifts.',
    solution: 'Built an industrial dashboard with live data feeds, anomaly alerts, and shift-summary exports using AWS Lambda and S3.',
    route: ['KUKA welding robots', 'Lambda', 'SNS', 'S3', 'Node API (EC2)', 'React dashboard'] },
  { title: 'Employee Assessment Portal', metric: '100% paperless assessment flow',
    problem: 'HR assessments were paper-based, inconsistent, and impossible to track or aggregate for reviews.',
    solution: 'Developed a custom ERPNext portal with dynamic forms, scoring logic, and manager dashboards for performance tracking.',
    route: ['ERP users', 'Web portal', 'ERPNext'] },
  { title: 'Manufacturing Workflow Automation', metric: '↓ 3 hrs/day manual overhead',
    problem: 'Manual hand-offs between production, QA, and dispatch created bottlenecks and data entry errors.',
    solution: 'Built ERPNext workflow automations with custom scripts, email triggers, and role-based approval chains.',
    route: ['ERP users', 'ERPNext', 'Approval workflows', 'Email / SMS'] },
  { title: 'MCP Server & Agent Integrations', metric: 'Unified AI context layer',
    problem: 'AI models couldn’t access live business context without brittle custom APIs for every data source.',
    solution: 'Built MCP servers exposing ERPNext and IoT data to AI agents with typed tools, auth, and streaming responses.',
    route: ['LLM (OpenAI)', 'MCP server', 'ERPNext', 'MySQL (IoT data)'] },
];

export const avg = (g) => Math.round(g.items.reduce((s, [, v]) => s + v, 0) / g.items.length);

// Small shared helpers for the previews.
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
// Scroll progress through an element: 0 when its top meets the viewport bottom, 1 when its bottom meets the top.
export function progressOf(el) {
  const r = el.getBoundingClientRect();
  const total = r.height + innerHeight;
  return Math.min(1, Math.max(0, (innerHeight - r.top) / total));
}
