export type MockProposal = {
  section: string
  before: string
  after: string
  reasoning: string
  impact: 'CRITICAL' | 'RECOMMENDED' | 'POLISH'
  keywordsAdded: string[]
}

export const MOCK_PROPOSALS: MockProposal[] = [
  {
    section: 'Professional Summary',
    before:
      'Software engineer with 5 years of experience in web development, working with React and Node.js to build scalable applications for various clients.',
    after:
      'Senior software engineer with 5+ years delivering distributed systems and cloud-native applications at scale. Specialises in React, Node.js, and AWS infrastructure — with a track record of reducing latency by 40% and shipping zero-downtime migrations across multi-region deployments.',
    reasoning:
      "The JD flags \"distributed systems\" and \"cloud-native\" as required skills in three separate places. Your current summary mentions neither. This is the first sentence a recruiter reads — framing your seniority and matching these keywords here directly improves ATS score and sets the right impression before they reach your experience section.",
    impact: 'CRITICAL',
    keywordsAdded: ['distributed systems', 'cloud-native', 'AWS infrastructure', 'zero-downtime'],
  },
  {
    section: 'Experience',
    before:
      'Led development of internal tooling platform used by 50+ engineers. Improved deployment pipelines and reduced build times. Worked closely with the infrastructure team on reliability improvements.',
    after:
      'Led development of an internal developer platform adopted by 50+ engineers, reducing CI/CD build times by 35% through parallelised pipeline architecture and intelligent caching. Partnered with Platform and SRE teams to achieve 99.9% deployment success rate across production environments.',
    reasoning:
      "The JD specifically asks for quantified impact and cross-functional collaboration. Adding the 35% figure and 99.9% success rate gives a recruiter something concrete to cite in your favour. Naming the teams you worked with (Platform and SRE) directly mirrors the language used in the job posting — this is not cosmetic.",
    impact: 'RECOMMENDED',
    keywordsAdded: ['CI/CD', 'parallelised pipeline', 'SRE', '99.9%'],
  },
  {
    section: 'Skills',
    before:
      'JavaScript, TypeScript, React, Node.js, PostgreSQL, Docker, Git, REST APIs, Agile',
    after:
      'TypeScript, React 18, Node.js, PostgreSQL, Redis, Docker, Kubernetes, AWS (ECS, Lambda, S3), Terraform, GraphQL, Git',
    reasoning:
      "The JD lists Kubernetes, Redis, and Terraform as required — not preferred. Your profile shows experience with all three, but they are absent from your skills section, which is what ATS systems scan first. Reordering to lead with TypeScript (which appears 7 times in the JD) also improves ranking. Agile is assumed at this seniority level and drops off to save space for signal-bearing keywords.",
    impact: 'RECOMMENDED',
    keywordsAdded: ['Kubernetes', 'Redis', 'Terraform', 'AWS', 'GraphQL'],
  },
  {
    section: 'Projects',
    before:
      'Open-source CLI tool for database migrations. Built with Node.js, used by several teams internally.',
    after:
      'Open-source database migration CLI (1.2k GitHub stars) built with Node.js and TypeScript. Handles schema diffing, dry-run validation, and automatic rollback for PostgreSQL and MySQL. Adopted by 3 engineering teams to eliminate manual migration errors in production.',
    reasoning:
      "Adding the star count, specific capabilities (schema diffing, rollback), and outcome (eliminating production errors) transforms a vague line into a credibility signal. The JD values open-source contribution and PostgreSQL depth — this project speaks to both. The word \"eliminate\" is stronger than \"reduce\" for a role that explicitly mentions production reliability as a core responsibility.",
    impact: 'POLISH',
    keywordsAdded: ['TypeScript', 'schema diffing', 'PostgreSQL', 'MySQL'],
  },
]
