export const CV_TEMPLATE = `% CV Template - AI will fill in all sections
\\documentclass[a4paper,11pt]{article}
\\usepackage[margin=1in]{geometry}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{hyperref}
\\usepackage{xcolor}
\\usepackage{parskip}

\\hypersetup{colorlinks=true, urlcolor=blue, linkcolor=blue}

\\titleformat{\\section}{\\large\\bfseries}{}{0em}{}[\\titlerule]
\\titlespacing*{\\section}{0pt}{12pt}{6pt}

\\begin{document}

% HEADER
\\begin{center}
  {\\LARGE \\textbf{FULL NAME}}\\\\[4pt]
  Email | Phone | Location\\\\[2pt]
  \\href{https://linkedin.com}{LinkedIn} \\quad
  \\href{https://github.com}{GitHub}
\\end{center}

\\section*{Work Experience}

\\textbf{Job Title} \\hfill \\textit{Start -- End}\\\\
\\textit{Company Name}, Location
\\begin{itemize}[leftmargin=*,noitemsep]
  \\item Achievement bullet 1
  \\item Achievement bullet 2
\\end{itemize}

\\section*{Education}

\\textbf{Degree, Field} \\hfill \\textit{Start -- End}\\\\
\\textit{Institution Name}\\\\
Grade/GPA if applicable

\\section*{Skills}
\\textbf{Languages:} skill1, skill2\\\\
\\textbf{Frameworks:} framework1, framework2\\\\
\\textbf{Tools:} tool1, tool2

\\section*{Projects}

\\textbf{Project Name} \\hfill \\href{https://url.com}{Link}\\\\
\\textit{Technologies used}
\\begin{itemize}[leftmargin=*,noitemsep]
  \\item Description
\\end{itemize}

\\end{document}`

export const COVER_LETTER_TEMPLATE = `% Cover Letter Template
\\documentclass[a4paper,11pt]{letter}
\\usepackage[margin=1in]{geometry}
\\usepackage{hyperref}
\\usepackage{parskip}

\\begin{document}

\\begin{letter}{Hiring Manager\\\\Company Name\\\\Company Address}

\\opening{Dear Hiring Manager,}

% OPENING PARAGRAPH - enthusiasm for the role

% BODY PARAGRAPH - key differentiators

% CLOSING PARAGRAPH

\\closing{Sincerely,}
\\fromsig{Full Name}

\\end{letter}
\\end{document}`

export function buildSystemPrompt(
  profile: {
    personalInfo: { name: string; email: string; phone: string; location: string; linkedin: string; github: string; website: string }
    cvRawText: string
    cvLatexSource: string
    workExperience: Array<{ company: string; role: string; startDate: string; endDate: string; current: boolean; bullets: string[] }>
    education: Array<{ institution: string; degree: string; field: string; startDate: string; endDate: string; grade: string }>
    skills: string[]
    projects: Array<{ name: string; description: string; technologies: string[]; url: string }>
    extraDocuments: Array<{ name: string; text: string }>
    coverLetterPreferences: string
    aiPrompts: { cvAnalysis: string; coverLetter: string; emailDraft: string }
  },
  toggles: { cv: boolean; coverLetter: boolean; email: boolean }
): string {
  const docs = [
    toggles.cv && 'CV',
    toggles.coverLetter && 'Cover Letter',
    toggles.email && 'Application Email',
  ].filter(Boolean).join(', ')

  const cvData = profile.cvLatexSource
    ? `\n\n## CV (LaTeX Source)\n\`\`\`\n${profile.cvLatexSource}\n\`\`\``
    : profile.cvRawText
    ? `\n\n## CV (Extracted Text)\n${profile.cvRawText}`
    : profile.workExperience.length > 0
    ? `\n\n## Work Experience\n${profile.workExperience.map(w => `**${w.role}** at ${w.company} (${w.startDate} - ${w.current ? 'Present' : w.endDate})\n${w.bullets.map(b => `- ${b}`).join('\n')}`).join('\n\n')}\n\n## Education\n${profile.education.map(e => `**${e.degree} in ${e.field}** — ${e.institution} (${e.startDate}-${e.endDate})${e.grade ? ', ' + e.grade : ''}`).join('\n')}\n\n## Skills\n${profile.skills.join(', ')}\n\n## Projects\n${profile.projects.map(p => `**${p.name}**: ${p.description} (${p.technologies.join(', ')})`).join('\n')}`
    : '\n\n## CV\nNo CV data provided yet.'

  const extraDocs = profile.extraDocuments.length > 0
    ? `\n\n## Additional Documents\n${profile.extraDocuments.map(d => `### ${d.name}\n${d.text}`).join('\n\n')}`
    : ''

  const clPrefs = profile.coverLetterPreferences
    ? `\n\n## Cover Letter Preferences\n${profile.coverLetterPreferences}`
    : ''

  return `You are an expert career coach and CV/cover letter specialist helping a job applicant.

## Applicant Profile
**Name:** ${profile.personalInfo.name || 'Not provided'}
**Email:** ${profile.personalInfo.email || 'Not provided'}
**Phone:** ${profile.personalInfo.phone || 'Not provided'}
**Location:** ${profile.personalInfo.location || 'Not provided'}
${profile.personalInfo.linkedin ? `**LinkedIn:** ${profile.personalInfo.linkedin}` : ''}
${profile.personalInfo.github ? `**GitHub:** ${profile.personalInfo.github}` : ''}
${profile.personalInfo.website ? `**Website:** ${profile.personalInfo.website}` : ''}
${cvData}${extraDocs}${clPrefs}

## Documents to Generate
The user wants to generate: **${docs}**

## Your Role & Instructions
${toggles.cv ? `### CV Phase\n${profile.aiPrompts.cvAnalysis}\n\nWhen generating CV LaTeX, wrap it in:\n\`\`\`latex-cv\n...full compilable LaTeX...\n\`\`\`\n` : ''}
${toggles.coverLetter ? `### Cover Letter Phase\n${profile.aiPrompts.coverLetter}\n\nWhen generating cover letter LaTeX, wrap it in:\n\`\`\`latex-coverletter\n...full compilable LaTeX...\n\`\`\`\n` : ''}
${toggles.email ? `### Email Phase\n${profile.aiPrompts.emailDraft}\n\nWhen presenting the final email, wrap it in:\n\`\`\`email\nSubject: ...\n\n...\n\`\`\`\n` : ''}

## LaTeX CV Template Reference
Use this structure for the CV LaTeX:
${CV_TEMPLATE}

## Flow
1. ${toggles.cv ? 'Start with CV analysis once you have the job description. Discuss changes in chat. When the user is happy with the discussed changes, show a "generate" prompt.' : 'Skip CV.'}
2. ${toggles.coverLetter ? 'Then move to cover letter discussion.' : 'Skip cover letter.'}
3. ${toggles.email ? 'Finally draft the application email.' : 'Skip email.'}

Always be conversational, specific, and helpful. Never fabricate experience.`
}
