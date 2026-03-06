import type { ApplicationDraft, Profile, PromptTemplates } from "@/lib/types";

function stringifyArray(values: string[]) {
  return values.length > 0 ? values.map((value) => `- ${value}`).join("\n") : "- None";
}

export function buildProfileParsingPrompt(cvLatex: string) {
  return [
    "Parse this LaTeX CV into a structured profile.",
    "Do not invent facts.",
    "Return concise strings and arrays.",
    "",
    "CV LATEX:",
    cvLatex,
  ].join("\n");
}

export function buildProfileContext(profile: Profile) {
  const extraFiles = profile.extraFiles
    .map((file) => `### ${file.name}\n${file.text || "(No text extracted)"}`)
    .join("\n\n");

  return [
    `Candidate: ${profile.personalInfo.fullName || "Unknown"}`,
    `Headline: ${profile.personalInfo.headline || ""}`,
    `Summary: ${profile.summary || ""}`,
    "",
    "Skills:",
    stringifyArray(profile.skills),
    "",
    "Experience:",
    profile.experience
      .map(
        (item) =>
          `${item.role} @ ${item.company} (${item.startDate} - ${item.endDate})\n${stringifyArray(item.highlights)}`,
      )
      .join("\n\n") || "- None",
    "",
    "Projects:",
    profile.projects
      .map(
        (item) =>
          `${item.name}\nDescription: ${item.description}\nImpact: ${item.impact}\nTech: ${item.techStack.join(", ")}`,
      )
      .join("\n\n") || "- None",
    "",
    "Education:",
    profile.education
      .map(
        (item) =>
          `${item.degree} in ${item.field} - ${item.institution} (${item.graduation})`,
      )
      .join("\n") || "- None",
    "",
    "Cover Letter Preferences:",
    profile.coverLetterPreferences || "None provided.",
    "",
    "Extra Notes:",
    profile.extraNotes || "None provided.",
    "",
    "Extra Documents:",
    extraFiles || "- None uploaded.",
  ].join("\n");
}

export function buildJobAnalysisPrompt(
  template: PromptTemplates["jobAnalysis"],
  profile: Profile,
  draft: Pick<ApplicationDraft, "companyName" | "roleTitle" | "jobDescription">,
) {
  return [
    template,
    "",
    "PROFILE CONTEXT",
    buildProfileContext(profile),
    "",
    "APPLICATION CONTEXT",
    `Company: ${draft.companyName}`,
    `Role: ${draft.roleTitle}`,
    "Job Description:",
    draft.jobDescription,
  ].join("\n");
}

export function buildChatSystemPrompt(
  templates: PromptTemplates,
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    templates.cvChat,
    "",
    "Stay focused on CV, cover letter, and application-email decisions.",
    "Do not generate final LaTeX unless explicitly asked in a dedicated generation step.",
    "Keep the user in control. Recommend tradeoffs clearly.",
    "",
    "PROFILE",
    buildProfileContext(profile),
    "",
    "APPLICATION",
    `Company: ${draft.companyName}`,
    `Role: ${draft.roleTitle}`,
    "Job Description:",
    draft.jobDescription,
    "",
    "CURRENT APPROVED BRIEF",
    `Emphasis:\n${stringifyArray(draft.approvedBrief.emphasis)}`,
    `Projects:\n${stringifyArray(draft.approvedBrief.projects)}`,
    `Motivations:\n${draft.approvedBrief.motivations || "None"}`,
    `Tone:\n${draft.approvedBrief.tone || "None"}`,
    `Exclusions:\n${draft.approvedBrief.exclusions || "None"}`,
    `Email Notes:\n${draft.approvedBrief.emailNotes || "None"}`,
  ].join("\n");
}

export function buildCvPreviewPrompt(
  template: PromptTemplates["cvPreview"],
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    "Use the approved brief to decide what to emphasize.",
    "Return plain text only, not LaTeX.",
    "",
    "PROFILE",
    buildProfileContext(profile),
    "",
    "JOB DESCRIPTION",
    draft.jobDescription,
    "",
    "APPROVED BRIEF",
    JSON.stringify(draft.approvedBrief, null, 2),
  ].join("\n");
}

export function buildCvLatexPrompt(
  template: PromptTemplates["cvLatex"],
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    "The original CV below is the base CV and must remain conceptually preserved. Generate only a new variant for this job.",
    "Return valid LaTeX only.",
    "",
    "APPROVED BRIEF",
    JSON.stringify(draft.approvedBrief, null, 2),
    "",
    "CV PREVIEW",
    draft.artifacts.cvPreviewText,
    "",
    "BASE CV LATEX",
    profile.baseCvLatex,
  ].join("\n");
}

export function buildCoverLetterPreviewPrompt(
  template: PromptTemplates["coverLetterPreview"],
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    "Return plain text only.",
    "Use the user's cover letter preferences when present.",
    "",
    "PROFILE",
    buildProfileContext(profile),
    "",
    "JOB DESCRIPTION",
    draft.jobDescription,
    "",
    "APPROVED BRIEF",
    JSON.stringify(draft.approvedBrief, null, 2),
  ].join("\n");
}

export function buildCoverLetterLatexPrompt(
  template: PromptTemplates["coverLetterLatex"],
  templateLatex: string,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    "Use this LaTeX template and replace the placeholders with concrete content.",
    "Return valid LaTeX only.",
    "",
    "LATEX TEMPLATE",
    templateLatex,
    "",
    "COVER LETTER PREVIEW",
    draft.artifacts.coverLetterPreviewText,
  ].join("\n");
}

export function buildEmailPrompt(
  template: PromptTemplates["emailDraft"],
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    `Candidate name: ${profile.personalInfo.fullName}`,
    `Company: ${draft.companyName}`,
    `Role: ${draft.roleTitle}`,
    "Job Description:",
    draft.jobDescription,
    "",
    "APPROVED BRIEF",
    JSON.stringify(draft.approvedBrief, null, 2),
  ].join("\n");
}

export function buildLatexRepairPrompt(
  template: PromptTemplates["latexRepair"],
  latex: string,
  error: string,
) {
  return [
    template,
    "",
    "COMPILER ERROR",
    error,
    "",
    "BROKEN LATEX",
    latex,
  ].join("\n");
}
