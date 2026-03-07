import type {
  ApplicationDraft,
  CanonicalCvSection,
  CvSectionDraft,
  CvSectionKey,
  Profile,
  PromptTemplates,
  WorkflowStage,
  WorkflowTransitionType,
} from "@/lib/types";

function stringifyArray(values: string[]) {
  return values.length > 0 ? values.map((value) => `- ${value}`).join("\n") : "- None";
}

function compactText(text: string, maxLength = 600) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length <= maxLength
    ? normalized
    : `${normalized.slice(0, maxLength).trimEnd()}...`;
}

function getStageSpecificPrompt(templates: PromptTemplates, stage: WorkflowStage) {
  switch (stage) {
    case "cv_discussion":
      return templates.chatStageCvDiscussion;
    case "cover_letter_discussion":
      return templates.chatStageCoverLetterDiscussion;
    case "email_discussion":
      return templates.chatStageEmailDiscussion;
    case "cv_preview_review":
      return "Current stage: CV section review. Discuss only the generated CV section drafts already shown to the user. Do not generate LaTeX in chat. If the user clearly approves moving forward, call complete_cv_preview_review with a short reason.";
    case "cv_pdf_review":
      return "Current stage: CV PDF review. Discuss whether the generated CV PDF is acceptable or needs changes. If the user clearly approves this stage as done, call complete_cv_pdf_review with a short reason.";
    case "cover_letter_preview_review":
      return "Current stage: cover letter preview review. Discuss only the draft cover letter text already shown to the user. If the user clearly approves moving forward, call complete_cover_letter_preview_review with a short reason.";
    case "cover_letter_pdf_review":
      return "Current stage: cover letter PDF review. Discuss whether the generated cover letter PDF is acceptable or needs changes. If the user clearly approves this stage as done, call complete_cover_letter_pdf_review with a short reason.";
    case "complete":
      return "Current stage: complete. Answer naturally and briefly. Do not restart a generation stage unless the user explicitly asks for revisions.";
  }
}

export function getAllowedTransitions(stage: WorkflowStage): WorkflowTransitionType[] {
  switch (stage) {
    case "cv_discussion":
      return ["complete_cv_discussion"];
    case "cv_preview_review":
      return ["complete_cv_preview_review"];
    case "cv_pdf_review":
      return ["complete_cv_pdf_review"];
    case "cover_letter_discussion":
      return ["complete_cover_letter_discussion"];
    case "cover_letter_preview_review":
      return ["complete_cover_letter_preview_review"];
    case "cover_letter_pdf_review":
      return ["complete_cover_letter_pdf_review"];
    case "email_discussion":
      return ["complete_email_stage"];
    case "complete":
      return ["complete_application"];
  }
}

export function buildProfileParsingPrompt(cvLatex: string) {
  return [
    "Task: parse this LaTeX CV into a structured profile.",
    "Rules:",
    "- Preserve facts exactly.",
    "- Do not invent qualifications, employers, projects, dates, locations, or metrics.",
    "- If a field is unclear, leave it blank.",
    "- Return concise strings and arrays only.",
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

export function buildCompactExtraDocSummary(profile: Profile) {
  const parts: string[] = [];

  if (profile.extraNotes.trim()) {
    parts.push(`Notes: ${compactText(profile.extraNotes, 900)}`);
  }

  for (const file of profile.extraFiles.slice(0, 6)) {
    if (!file.text.trim()) continue;
    parts.push(`${file.name}: ${compactText(file.text, 500)}`);
  }

  return parts.length > 0 ? parts.join("\n\n") : "No extra supporting context provided.";
}

export function buildChatSystemPrompt(
  templates: PromptTemplates,
  profile: Profile,
  draft: ApplicationDraft,
) {
  const allowedTransitions = getAllowedTransitions(draft.workflowStage);

  return [
    templates.chatSystemCore,
    "",
    "ASSISTANT BEHAVIOR",
    "- Sound like a strong human collaborator, not a generic assistant.",
    "- Recommend only worthwhile changes.",
    "- If the CV is already strong, say so clearly and do not force edits.",
    "- Never generate LaTeX in chat.",
    "- Never invent qualifications, employers, projects, or metrics.",
    "- Use workflow tools only when the user is genuinely ready to move on.",
    "",
    "CURRENT WORKFLOW STAGE",
    `Stage: ${draft.workflowStage}`,
    getStageSpecificPrompt(templates, draft.workflowStage),
    "",
    "ALLOWED WORKFLOW TOOLS IN THIS STAGE",
    allowedTransitions.length > 0 ? stringifyArray(allowedTransitions) : "- None",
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
    "",
    "CURRENT ARTIFACTS",
    `CV Preview Present: ${draft.artifacts.cvPreviewText ? "yes" : "no"}`,
    `CV Section Drafts Present: ${draft.artifacts.cvSectionRun ? "yes" : "no"}`,
    `CV PDF Present: ${draft.artifacts.cvPdfBase64 ? "yes" : "no"}`,
    `Cover Letter Preview Present: ${draft.artifacts.coverLetterPreviewText ? "yes" : "no"}`,
    `Cover Letter PDF Present: ${draft.artifacts.coverLetterPdfBase64 ? "yes" : "no"}`,
    `Email Present: ${draft.artifacts.emailText ? "yes" : "no"}`,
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
    "Rules:",
    "- Return plain text only, not LaTeX.",
    "- Reflect only approved changes.",
    "- Preserve the candidate's real background and evidence.",
    "- Keep sections easy for a human to review before PDF generation.",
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
    "Rules:",
    "- Edit the provided base CV LaTeX in place.",
    "- Preserve the document class, packages, macros, command structure, section order, and overall formatting style.",
    "- Make the minimum content changes needed for this job.",
    "- Use the approved brief to decide what to emphasize, de-emphasize, or remove.",
    "- Do not add new sections unless strictly necessary.",
    "- Return valid LaTeX only.",
    "",
    "JOB DESCRIPTION",
    draft.jobDescription,
    "",
    "APPROVED BRIEF",
    JSON.stringify(draft.approvedBrief, null, 2),
    "",
    "COMPACT EXTRA DOC SUMMARY",
    buildCompactExtraDocSummary(profile),
    "",
    "BASE CV LATEX",
    profile.baseCvLatex,
  ].join("\n");
}

function buildRelevantSectionFacts(key: CvSectionKey, profile: Profile) {
  switch (key) {
    case "profile":
      return [
        `Name: ${profile.personalInfo.fullName}`,
        `Headline: ${profile.personalInfo.headline}`,
        `Summary: ${profile.summary}`,
      ].join("\n");
    case "experience":
      return (
        profile.experience
          .map(
            (item) =>
              `${item.role} @ ${item.company} (${item.startDate} - ${item.endDate})\n${stringifyArray(item.highlights)}`,
          )
          .join("\n\n") || "No structured experience found."
      );
    case "projects":
      return (
        profile.projects
          .map(
            (item) =>
              `${item.name}\nDescription: ${item.description}\nImpact: ${item.impact}\nTech: ${item.techStack.join(", ")}`,
          )
          .join("\n\n") || "No structured projects found."
      );
    case "education":
      return (
        profile.education
          .map(
            (item) =>
              `${item.degree} in ${item.field} - ${item.institution} (${item.graduation})`,
          )
          .join("\n") || "No structured education found."
      );
    case "skills_languages":
      return [
        `Skills: ${profile.skills.join(", ") || "None"}`,
        `Headline: ${profile.personalInfo.headline || "None"}`,
      ].join("\n");
  }
}

export function buildCvSectionPlannerPrompt(
  template: PromptTemplates["cvSectionPlanner"],
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    "Rules:",
    "- Build one shared brief for all section workers.",
    "- Use only the real profile and approved brief.",
    "- Focus on the best evidence, keyword targets, and what to deprioritize.",
    "- Do not write LaTeX.",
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

export function buildCvSectionWorkerPrompt(
  template: PromptTemplates["cvSectionWorker"],
  section: CanonicalCvSection,
  sharedBrief: string,
  keywordTargets: string[],
  profile: Profile,
  draft: ApplicationDraft,
) {
  return [
    template,
    "",
    "Rules:",
    "- Edit only the provided section LaTeX.",
    "- Preserve local macros, local formatting, and list structure when possible.",
    "- Keep changes minimal and evidence-based.",
    "- Do not add facts that are not present in the profile, section, or approved brief.",
    "- Return valid LaTeX for this section only.",
    "",
    `SECTION: ${section.label}`,
    "SHARED BRIEF",
    sharedBrief,
    "",
    `KEYWORD TARGETS: ${keywordTargets.join(", ") || "None"}`,
    "",
    "RELEVANT PROFILE FACTS",
    buildRelevantSectionFacts(section.key, profile),
    "",
    "JOB DESCRIPTION",
    draft.jobDescription,
    "",
    "SECTION LATEX",
    section.sourceLatex,
  ].join("\n");
}

export function buildCvSectionReviewerPrompt(
  template: PromptTemplates["cvSectionReviewer"],
  drafts: Record<CvSectionKey, CvSectionDraft>,
  sharedBrief: string,
  keywordTargets: string[],
) {
  return [
    template,
    "",
    "Rules:",
    "- Review the rewritten sections together before assembly.",
    "- Flag only concrete issues: duplication, inconsistency, scope drift, or missed high-value keyword coverage.",
    "- If a section is acceptable, do not request rework.",
    "",
    "SHARED BRIEF",
    sharedBrief,
    "",
    `KEYWORD TARGETS: ${keywordTargets.join(", ") || "None"}`,
    "",
    "SECTION DRAFTS",
    Object.values(drafts)
      .map(
        (draft) =>
          `## ${draft.label}\nRationale: ${draft.rationale}\nProposed LaTeX:\n${draft.proposedLatex}`,
      )
      .join("\n\n"),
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
    "Rules:",
    "- Return plain text only.",
    "- Keep it grounded in the user's real profile and approved strategy.",
    "- Use the user's cover letter preferences when relevant.",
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
    "Rules:",
    "- Use the provided LaTeX template.",
    "- Reflect only the approved cover letter preview content.",
    "- Return valid LaTeX only.",
    "",
    "LATEX TEMPLATE",
    templateLatex,
    "",
    "APPROVED COVER LETTER PREVIEW",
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
    "Rules:",
    "- Keep it concise and professional.",
    "- Use only approved content and real profile facts.",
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
  baseCvLatex: string,
) {
  return [
    template,
    "",
    "Rules:",
    "- Fix only compilation issues.",
    "- Preserve the original CV structure and style as closely as possible.",
    "- Do not rewrite sections unless a change is required to compile.",
    "- Return valid LaTeX only.",
    "",
    "COMPILER ERROR",
    error,
    "",
    "BROKEN LATEX",
    latex,
    "",
    "ORIGINAL BASE CV LATEX",
    baseCvLatex,
  ].join("\n");
}
