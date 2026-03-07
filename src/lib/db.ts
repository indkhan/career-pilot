"use client";

import Dexie, { type Table } from "dexie";

import { defaultProfile, defaultSettings } from "@/lib/defaults";
import type { ApplicationDraft, Profile, Settings } from "@/lib/types";
import { normalizeApplicationDraft, normalizeProfile, normalizeSettings } from "@/lib/workflow";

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

    this.version(2)
      .stores({
        settings: "id",
        profile: "id",
        applications: "id, updatedAt, companyName, roleTitle",
      })
      .upgrade(async (transaction) => {
        const settings = await transaction.table<Settings, string>("settings").get("settings");
        if (settings) {
          await transaction.table<Settings, string>("settings").put(normalizeSettings(settings));
        }

        const profile = await transaction.table<Profile, string>("profile").get("profile");
        if (profile) {
          await transaction.table<Profile, string>("profile").put(normalizeProfile(profile));
        }

        const applications = await transaction.table<ApplicationDraft, string>("applications").toArray();
        await transaction
          .table<ApplicationDraft, string>("applications")
          .bulkPut(applications.map(normalizeApplicationDraft));
      });
  }
}

export const db = new AppDatabase();

export async function ensureSeedData() {
  const settings = await db.settings.get("settings");
  if (!settings) {
    await db.settings.put(defaultSettings);
  } else {
    await db.settings.put(normalizeSettings(settings));
  }

  const profile = await db.profile.get("profile");
  if (!profile) {
    await db.profile.put(defaultProfile);
  } else {
    await db.profile.put(normalizeProfile(profile));
  }
}
