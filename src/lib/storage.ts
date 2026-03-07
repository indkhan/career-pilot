"use client";

import { liveQuery } from "dexie";
import { useCallback, useEffect, useState, startTransition } from "react";

import { db, ensureSeedData } from "@/lib/db";
import { defaultProfile, defaultSettings } from "@/lib/defaults";
import type { AppExport, ApplicationDraft, Profile, Settings } from "@/lib/types";
import { normalizeApplicationDraft, normalizeProfile, normalizeSettings } from "@/lib/workflow";

function useLiveValue<T>(loader: () => Promise<T>, initialValue: T) {
  const [value, setValue] = useState(initialValue);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let unsubscribed = false;
    const subscription = liveQuery(loader).subscribe({
      next(result) {
        if (unsubscribed) {
          return;
        }

        startTransition(() => {
          setValue(result);
          setIsReady(true);
        });
      },
      error(error) {
        console.error(error);
      },
    });

    return () => {
      unsubscribed = true;
      subscription.unsubscribe();
    };
  }, [loader]);

  return { value, isReady };
}

export function useSettingsStore() {
  const loader = useCallback(
    async () => normalizeSettings((await db.settings.get("settings")) ?? defaultSettings),
    [],
  );
  const state = useLiveValue(
    loader,
    defaultSettings,
  );

  const save = async (next: Settings) => {
    await db.settings.put(normalizeSettings(next));
  };

  return { settings: state.value, isReady: state.isReady, save };
}

export function useProfileStore() {
  const loader = useCallback(
    async () => normalizeProfile((await db.profile.get("profile")) ?? defaultProfile),
    [],
  );
  const state = useLiveValue(
    loader,
    defaultProfile,
  );

  const save = async (next: Profile) => {
    await db.profile.put({
      ...normalizeProfile(next),
      updatedAt: new Date().toISOString(),
    });
  };

  return { profile: state.value, isReady: state.isReady, save };
}

export function useApplicationsStore() {
  const loader = useCallback(
    async () =>
      ((await db.applications.orderBy("updatedAt").reverse().toArray()) ?? []).map(
        normalizeApplicationDraft,
      ),
    [],
  );
  const state = useLiveValue(
    loader,
    [] as ApplicationDraft[],
  );

  const save = async (draft: ApplicationDraft) => {
    await db.applications.put({
      ...normalizeApplicationDraft(draft),
      updatedAt: new Date().toISOString(),
    });
  };

  const remove = async (id: string) => {
    await db.applications.delete(id);
  };

  const getById = async (id: string) => {
    const draft = await db.applications.get(id);
    return draft ? normalizeApplicationDraft(draft) : undefined;
  };

  return {
    applications: state.value,
    isReady: state.isReady,
    save,
    remove,
    getById,
  };
}

export async function exportAppData(): Promise<AppExport> {
  await ensureSeedData();

  const settings = normalizeSettings((await db.settings.get("settings")) ?? defaultSettings);
  const profile = (await db.profile.get("profile")) ?? defaultProfile;
  const applications = (await db.applications.toArray()).map(normalizeApplicationDraft);

  return {
    settings,
    profile: normalizeProfile(profile),
    applications,
    exportedAt: new Date().toISOString(),
  };
}

export async function importAppData(data: AppExport) {
  await db.transaction("rw", db.settings, db.profile, db.applications, async () => {
    await db.settings.put(normalizeSettings(data.settings));
    await db.profile.put(normalizeProfile(data.profile));
    await db.applications.clear();
    await db.applications.bulkPut(data.applications.map(normalizeApplicationDraft));
  });
}
