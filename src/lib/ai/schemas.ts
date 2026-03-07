import { z } from "zod";

export const personalInfoSchema = z.object({
  fullName: z.string(),
  headline: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
  address: z.string(),
  linkedin: z.string(),
  github: z.string(),
  website: z.string(),
});

export const experienceEntrySchema = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  highlights: z.array(z.string()),
});

export const educationEntrySchema = z.object({
  id: z.string(),
  institution: z.string(),
  degree: z.string(),
  field: z.string(),
  graduation: z.string(),
});

export const projectEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  techStack: z.array(z.string()),
  impact: z.string(),
  link: z.string(),
});

export const profileParseSchema = z.object({
  personalInfo: personalInfoSchema,
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(experienceEntrySchema),
  education: z.array(educationEntrySchema),
  projects: z.array(projectEntrySchema),
  cvPlainText: z.string(),
});

export const jobAnalysisSchema = z.object({
  companyName: z.string(),
  roleTitle: z.string(),
  coreRequirements: z.array(z.string()),
  keywordMatches: z.array(z.string()),
  likelyGaps: z.array(z.string()),
  suggestedEdits: z.array(z.string()),
});

export const cvSectionPlanSchema = z.object({
  sharedBrief: z.string(),
  keywordTargets: z.array(z.string()),
});

export const cvSectionWorkerSchema = z.object({
  proposedLatex: z.string(),
  rationale: z.string(),
});

export const cvSectionReviewerSchema = z.object({
  reviewerNotes: z.string(),
  reworkKeys: z.array(
    z.enum(["profile", "experience", "projects", "education", "skills_languages"]),
  ),
});
