"use client";

import Dexie, { type Table } from "dexie";

import { defaultProfile, defaultSettings } from "@/lib/defaults";
import type { ApplicationDraft, Profile, Settings } from "@/lib/types";

class AppDatabase extends Dexie {
  settings!: Table<Settings, string>;
  profile!: Table<Profile, string>;
  applications!: Table<ApplicationDraft, string>;

  constructor() {
    super("ai-cv-cl-studio");

    this.version(1).stores({
      settings: "id",
      profile: "id",
      applications: "id, updatedAt, companyName, roleTitle",
    });
  }
}

export const db = new AppDatabase();

export async function ensureSeedData() {
  const settings = await db.settings.get("settings");
  if (!settings) {
    await db.settings.put(defaultSettings);
  }

  const profile = await db.profile.get("profile");
  if (!profile) {
    await db.profile.put(defaultProfile);
  }
}
