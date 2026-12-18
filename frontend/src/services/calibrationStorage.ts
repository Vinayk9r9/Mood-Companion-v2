import {
  CALIBRATION_DEFAULTS,
  calculateCalibrationMetrics,
  type CalibrationMetricsReport,
  type CalibrationProfile,
  type CalibrationSample,
  type CalibratableExpression,
} from "../types/calibration";

const DATABASE_NAME = "mood-companion-calibration";
const DATABASE_VERSION = 1;
const PROFILE_STORE = "profiles";
const PROFILE_ID_KEY = "mood_companion_calibration_profile_id";

function createId(): string {
  return globalThis.crypto?.randomUUID?.()
    ?? `calibration_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Local calibration storage is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PROFILE_STORE)) {
        database.createObjectStore(PROFILE_STORE, { keyPath: "profileId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open calibration storage."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Calibration storage request failed."));
  });
}

async function readProfile(database: IDBDatabase, profileId: string): Promise<CalibrationProfile | undefined> {
  const transaction = database.transaction(PROFILE_STORE, "readonly");
  return requestResult(transaction.objectStore(PROFILE_STORE).get(profileId) as IDBRequest<CalibrationProfile | undefined>);
}

async function writeProfile(database: IDBDatabase, profile: CalibrationProfile): Promise<void> {
  const transaction = database.transaction(PROFILE_STORE, "readwrite");
  transaction.objectStore(PROFILE_STORE).put(profile);
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not save calibration profile."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Calibration save was cancelled."));
  });
}

export async function getCalibrationProfile(): Promise<CalibrationProfile> {
  const database = await openDatabase();
  try {
    let profileId = localStorage.getItem(PROFILE_ID_KEY);
    if (!profileId) {
      profileId = createId();
      localStorage.setItem(PROFILE_ID_KEY, profileId);
    }
    const existing = await readProfile(database, profileId);
    if (existing) return existing;

    const now = Date.now();
    const profile: CalibrationProfile = {
      schemaVersion: 1,
      profileId,
      createdAt: now,
      updatedAt: now,
      preferences: { ...CALIBRATION_DEFAULTS },
      samples: [],
    };
    await writeProfile(database, profile);
    return profile;
  } finally {
    database.close();
  }
}

/**
 * Atomically claims a feedback prompt while enforcing the agreed session limits.
 * The prompt itself is optional; this function stores no camera or audio content.
 */
export async function claimFeedbackPrompt(
  sessionId: string,
  modelVersion: string,
  now = Date.now(),
): Promise<boolean> {
  const database = await openDatabase();
  try {
    const profile = await getProfileWithDatabase(database);
    const preferences = profile.preferences;
    if (!preferences.enabled || preferences.status === "paused" || preferences.status === "complete") return false;

    const sameSession = preferences.currentSessionId === sessionId;
    const requestCount = sameSession ? preferences.currentSessionRequestCount : 0;
    if (requestCount >= preferences.maxRequestsPerSession) return false;
    if (preferences.lastRequestAt !== null && now - preferences.lastRequestAt < preferences.minimumRequestIntervalMs) return false;

    profile.preferences = {
      ...preferences,
      currentSessionId: sessionId,
      currentSessionRequestCount: requestCount + 1,
      lastRequestAt: now,
      modelVersion,
      status: "collecting",
    };
    profile.updatedAt = now;
    await writeProfile(database, profile);
    return true;
  } finally {
    database.close();
  }
}

async function getProfileWithDatabase(database: IDBDatabase): Promise<CalibrationProfile> {
  let profileId = localStorage.getItem(PROFILE_ID_KEY);
  if (!profileId) {
    profileId = createId();
    localStorage.setItem(PROFILE_ID_KEY, profileId);
  }
  const existing = await readProfile(database, profileId);
  if (existing) return existing;
  const now = Date.now();
  const profile: CalibrationProfile = {
    schemaVersion: 1,
    profileId,
    createdAt: now,
    updatedAt: now,
    preferences: { ...CALIBRATION_DEFAULTS },
    samples: [],
  };
  await writeProfile(database, profile);
  return profile;
}

export async function saveCalibrationFeedback(input: {
  sessionId: string;
  predictedExpression: CalibratableExpression;
  confirmedExpression: CalibratableExpression;
  confidence: number;
  faceQuality: number;
  predictedAt: number;
  modelVersion: string;
  evaluationBatchId: string;
}): Promise<CalibrationSample> {
  const database = await openDatabase();
  try {
    const profile = await getProfileWithDatabase(database);
    const now = Date.now();
    const sample: CalibrationSample = {
      ...input,
      id: createId(),
      recordedAt: now,
    };
    profile.samples.push(sample);
    profile.preferences = {
      ...profile.preferences,
      modelVersion: input.modelVersion,
      status: "collecting",
    };
    profile.updatedAt = now;
    await writeProfile(database, profile);
    return sample;
  } finally {
    database.close();
  }
}

export async function getCalibrationReport(): Promise<{
  profile: CalibrationProfile;
  metrics: CalibrationMetricsReport;
}> {
  const profile = await getCalibrationProfile();
  return {
    profile,
    metrics: calculateCalibrationMetrics(profile.samples),
  };
}

export async function setCalibrationEnabled(enabled: boolean): Promise<void> {
  const database = await openDatabase();
  try {
    const profile = await getProfileWithDatabase(database);
    profile.preferences = {
      ...profile.preferences,
      enabled,
      status: enabled ? "collecting" : "paused",
    };
    profile.updatedAt = Date.now();
    await writeProfile(database, profile);
  } finally {
    database.close();
  }
}

export async function resetCalibrationData(): Promise<void> {
  const database = await openDatabase();
  try {
    const profile = await getProfileWithDatabase(database);
    profile.samples = [];
    profile.preferences = { ...CALIBRATION_DEFAULTS };
    profile.updatedAt = Date.now();
    await writeProfile(database, profile);
  } finally {
    database.close();
  }
}
