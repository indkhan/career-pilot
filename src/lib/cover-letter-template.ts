import type { PersonalInfo } from "@/lib/types";

export function buildCoverLetterTemplate(personalInfo: PersonalInfo) {
  return String.raw`\documentclass[11pt]{letter}
\usepackage[margin=1in]{geometry}
\usepackage{hyperref}
\signature{${personalInfo.fullName}}
\address{${personalInfo.address || personalInfo.location}\\${personalInfo.email}${personalInfo.phone ? `\\${personalInfo.phone}` : ""}}
\begin{document}
\begin{letter}{{{company_address}}}
\opening{Dear {{recipient}},}

{{body}}

\closing{Sincerely,}
\end{letter}
\end{document}`;
}
