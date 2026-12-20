(function () {
  const CARE_SCHEMA_VERSION = 2;
  const CARE_STORAGE_PREFIX = "welloraCareProfile::";
  const DRAFT_STORAGE_PREFIX = "welloraOnboardingDraft::";
  const CHECKIN_STORAGE_PREFIX = "welloraCheckIns::";
  const MEDS_STORAGE_PREFIX = "welloraMedications::";
  const ROUTINE_STORAGE_PREFIX = "welloraCognitiveRoutine::";
  const COGNITIVE_BEST_PREFIX = "welloraCognitiveStats::";
  const HYDRATION_SETTINGS_PREFIX = "welloraHydrationSettings::";
  const HYDRATION_LOG_PREFIX = "welloraHydrationLog::";
  const POSE_SESSIONS_PREFIX = "welloraPoseSessions::";
  const BOOKMARKS_PREFIX = "welloraLibraryBookmarks::";
  const TIP_CACHE_PREFIX = "welloraAiTipCache::";

  const PATHWAY_DEFINITIONS = {
    general: {
      id: "general",
      label: "General Wellness",
      shortLabel: "General Wellness",
      description: "Maintain overall wellbeing, stay active, and build healthy daily routines.",
      welcomeLine: "Your experience has been set up around balanced daily wellness and gentle movement.",
      aiIntro: "Hello! I'm Wellora AI. Since your pathway is General Wellness, I can help with balanced daily routines, gentle exercise, nutrition, hydration, sleep, and healthy aging habits. I cannot diagnose illnesses or prescribe medications.",
      aiStarters: [
        "Suggest a simple morning wellness routine",
        "How can I stay hydrated each day?",
        "Tips for better sleep tonight"
      ],
      mappedGoal: "Balance & Stability"
    },
    cognitive: {
      id: "cognitive",
      label: "Cognitive Support",
      shortLabel: "Cognitive Support",
      description: "Support memory, attention, thinking activities, familiar routines, and calm cognitive engagement.",
      welcomeLine: "Your experience has been set up around your interest in cognitive wellness and calm daily routines.",
      aiIntro: "Hello! I'm Wellora AI. Since your pathway is Cognitive Support, I can suggest simple daily routines, gentle memory and thinking activities, and calm wellness tips. I cannot diagnose conditions or prescribe medications.",
      aiStarters: [
        "Give me a gentle daily routine idea",
        "Suggest a calm memory activity for today",
        "Tips for remembering daily water and rest"
      ],
      mappedGoal: "Cognitive Function"
    },
    mobility: {
      id: "mobility",
      label: "Mobility and Physical Support",
      shortLabel: "Mobility Support",
      description: "Support movement, strength, balance, flexibility, and safe physical activity.",
      welcomeLine: "Your experience has been set up around your interest in mobility, balance, and gentle strength.",
      aiIntro: "Hello! I'm Wellora AI. Since your pathway is Mobility and Physical Support, I can help you use Wellora's gentle mobility, balance, and seated exercises safely. I cannot diagnose conditions, prescribe rehab plans, or modify medications.",
      aiStarters: [
        "What seated stretch is gentle for mornings?",
        "How do I stay safe during balance exercises?",
        "Tips for easing stiffness after sitting"
      ],
      mappedGoal: "Mobility and Flexibility"
    }
  };

  const ACCOUNT_FOR_OPTIONS = [
    { id: "myself", label: "Myself", description: "I am setting up Wellora for my own daily wellness." },
    { id: "family", label: "A parent or older family member", description: "I am helping a parent, spouse, or relative get started." },
    { id: "care_recipient", label: "Someone I care for", description: "I am setting up Wellora as a caregiver or support partner." }
  ];

  const INDEPENDENCE_OPTIONS = [
    { id: "independent", label: "I manage most things independently.", description: "Comfortable navigating routines on my own." },
    { id: "little_assistance", label: "I need a little assistance.", description: "Helpful to have gentle reminders and clear prompts." },
    { id: "regular_assistance", label: "I need regular assistance.", description: "Prefer simpler step-by-step guidance and routine support." },
    { id: "caregiver_relied", label: "I rely on a caregiver for most daily activities.", description: "Best suited for calm, guided sessions with support." }
  ];

  const ACTIVITY_OPTIONS = [
    { id: "gentle_exercises", label: "Gentle exercises" },
    { id: "memory_games", label: "Memory games" },
    { id: "thinking_activities", label: "Thinking and problem-solving activities" },
    { id: "balance_mobility", label: "Balance and mobility exercises" },
    { id: "daily_wellness", label: "Daily wellness tracking" },
    { id: "medication_reminders", label: "Medication reminders" },
    { id: "caregiver_activities", label: "Guided activities with a caregiver" }
  ];

  const SUPPORT_PREFERENCE_OPTIONS = [
    { id: "seated_routines", label: "Prefer seated or chair-supported options" },
    { id: "calm_mode", label: "Calm screen with minimal motion" },
    { id: "short_sessions", label: "Short 5 to 10 minute sessions" },
    { id: "step_reminders", label: "Simple step-by-step reminders" }
  ];

  const CAREGIVER_OPTIONS = [
    { id: "yes", label: "Yes", description: "I would like to set up optional caregiver report sharing." },
    { id: "no", label: "No", description: "Keep this account just for me right now." },
    { id: "later", label: "Maybe later", description: "I can always add caregiver sharing from Profile." }
  ];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // Ignore storage quota errors gracefully
    }
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getUserId(user) {
    if (user && (user.id || user.email)) {
      return String(user.id || user.email);
    }
    try {
      return localStorage.getItem("welloraActiveCareUserId") || "default";
    } catch (error) {
      return "default";
    }
  }

  function rememberActiveUserId(user) {
    if (!user || !(user.id || user.email)) {
      return;
    }
    try {
      localStorage.setItem("welloraActiveCareUserId", String(user.id || user.email));
    } catch (error) {
      // Ignore
    }
  }

  function getTodayKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function defaultCareProfile() {
    return {
      version: 0,
      accountFor: "myself",
      careRecipientName: "",
      primaryPathway: "general",
      secondaryInterests: [],
      independenceLevel: "independent",
      activityPreferences: [],
      supportPreferences: [],
      supportNote: "",
      caregiverPreference: "later",
      caregiverAuthorized: false,
      onboardingComplete: false,
      onboardingCompletedAt: "",
      updatedAt: ""
    };
  }

  function normalizePathwayId(value) {
    return Object.prototype.hasOwnProperty.call(PATHWAY_DEFINITIONS, value) ? value : "general";
  }

  function sanitizeText(value, maxLen) {
    return String(value || "")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen || 160);
  }

  function filterAllowedArray(list, allowedIds) {
    if (!Array.isArray(list)) {
      return [];
    }
    const allowedSet = new Set(allowedIds);
    const out = [];
    list.forEach(function (item) {
      const id = String(item || "");
      if (allowedSet.has(id) && out.indexOf(id) === -1) {
        out.push(id);
      }
    });
    return out;
  }

  function normalizeCareProfile(raw) {
    const base = defaultCareProfile();
    if (!raw || typeof raw !== "object") {
      return base;
    }

    const primaryPathway = normalizePathwayId(raw.primaryPathway);
    const secondaryInterests = filterAllowedArray(
      raw.secondaryInterests,
      Object.keys(PATHWAY_DEFINITIONS)
    ).filter(function (id) {
      return id !== primaryPathway;
    });

    const accountFor = ACCOUNT_FOR_OPTIONS.some(function (opt) { return opt.id === raw.accountFor; })
      ? raw.accountFor
      : "myself";

    const independenceLevel = INDEPENDENCE_OPTIONS.some(function (opt) { return opt.id === raw.independenceLevel; })
      ? raw.independenceLevel
      : "independent";

    const caregiverPreference = CAREGIVER_OPTIONS.some(function (opt) { return opt.id === raw.caregiverPreference; })
      ? raw.caregiverPreference
      : "later";

    return {
      version: Number(raw.version) || 0,
      accountFor: accountFor,
      careRecipientName: sanitizeText(raw.careRecipientName, 60),
      primaryPathway: primaryPathway,
      secondaryInterests: secondaryInterests,
      independenceLevel: independenceLevel,
      activityPreferences: filterAllowedArray(
        raw.activityPreferences,
        ACTIVITY_OPTIONS.map(function (opt) { return opt.id; })
      ),
      supportPreferences: filterAllowedArray(
        raw.supportPreferences,
        SUPPORT_PREFERENCE_OPTIONS.map(function (opt) { return opt.id; })
      ),
      supportNote: sanitizeText(raw.supportNote, 240),
      caregiverPreference: caregiverPreference,
      caregiverAuthorized: caregiverPreference === "yes" && Boolean(raw.caregiverAuthorized),
      onboardingComplete: raw.onboardingComplete === true,
      onboardingCompletedAt: typeof raw.onboardingCompletedAt === "string" ? raw.onboardingCompletedAt : "",
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : ""
    };
  }

  function getCareProfile(user) {
    if (user) {
      rememberActiveUserId(user);
    }
    const uid = getUserId(user);
    const localStored = readJson(CARE_STORAGE_PREFIX + uid, null);
    const cloudStored = user && user.user_metadata && user.user_metadata.wellora_care_profile
      ? user.user_metadata.wellora_care_profile
      : null;

    if (cloudStored && localStored) {
      const cloudTime = Date.parse(cloudStored.updatedAt || cloudStored.onboardingCompletedAt || "") || 0;
      const localTime = Date.parse(localStored.updatedAt || localStored.onboardingCompletedAt || "") || 0;
      const chosen = cloudTime >= localTime ? cloudStored : localStored;
      const normalized = normalizeCareProfile(chosen);
      writeJson(CARE_STORAGE_PREFIX + uid, normalized);
      return normalized;
    }

    if (cloudStored) {
      const normalized = normalizeCareProfile(cloudStored);
      writeJson(CARE_STORAGE_PREFIX + uid, normalized);
      return normalized;
    }

    return normalizeCareProfile(localStored);
  }

  function needsPersonalizedOnboarding(user) {
    const profile = getCareProfile(user);
    return !(profile.onboardingComplete === true && profile.version >= CARE_SCHEMA_VERSION);
  }

  function applyCalmMode(user) {
    if (!document.body) {
      return;
    }
    const profile = getCareProfile(user);
    const enableCalm =
      profile.primaryPathway === "cognitive" ||
      profile.supportPreferences.indexOf("calm_mode") !== -1;
    document.body.classList.toggle("wellora-calm-mode", enableCalm);
    document.body.dataset.carePathway = profile.primaryPathway;
  }

  async function saveCareProfile(supabaseClient, user, updates) {
    if (user) {
      rememberActiveUserId(user);
    }
    const uid = getUserId(user);
    const current = getCareProfile(user);
    const merged = normalizeCareProfile(
      Object.assign({}, current, updates || {}, {
        updatedAt: new Date().toISOString()
      })
    );

    // Always persist locally first for instant response and offline continuity
    writeJson(CARE_STORAGE_PREFIX + uid, merged);

    // Keep legacy goal key & welloraProfile synced without deleting existing fields
    const pathwayInfo = PATHWAY_DEFINITIONS[merged.primaryPathway];
    if (pathwayInfo && window.WelloraFlow && window.WelloraFlow.syncGoalToProfile) {
      try {
        window.WelloraFlow.syncGoalToProfile(pathwayInfo.mappedGoal);
      } catch (error) {
        // Ignore
      }
    }

    if (user && window.WelloraFlow && window.WelloraFlow.saveUserState) {
      window.WelloraFlow.saveUserState(user, {
        onboardingComplete: merged.onboardingComplete,
        onboardingVersion: merged.version,
        primaryPathway: merged.primaryPathway,
        onboardingCompletedAt: merged.onboardingCompletedAt || undefined
      });
    }

    let syncedToCloud = false;
    let cloudError = null;
    if (supabaseClient && supabaseClient.auth && typeof supabaseClient.auth.updateUser === "function") {
      try {
        const { error } = await supabaseClient.auth.updateUser({
          data: {
            wellora_care_profile: merged
          }
        });
        if (error) {
          cloudError = error;
        } else {
          syncedToCloud = true;
        }
      } catch (error) {
        cloudError = error;
      }
    }

    applyCalmMode(user);
    window.dispatchEvent(new CustomEvent("wellora:careprofilechange", { detail: { profile: merged } }));

    return {
      profile: merged,
      syncedToCloud: syncedToCloud,
      error: cloudError
    };
  }

  function readOnboardingDraft(user) {
    const uid = getUserId(user);
    return readJson(DRAFT_STORAGE_PREFIX + uid, null);
  }

  function saveOnboardingDraft(user, draft) {
    const uid = getUserId(user);
    writeJson(DRAFT_STORAGE_PREFIX + uid, Object.assign({}, draft, { savedAt: new Date().toISOString() }));
  }

  function clearOnboardingDraft(user) {
    const uid = getUserId(user);
    try {
      localStorage.removeItem(DRAFT_STORAGE_PREFIX + uid);
    } catch (error) {
      // Ignore
    }
  }

  function getPathwayInfo(pathwayId) {
    return PATHWAY_DEFINITIONS[normalizePathwayId(pathwayId)];
  }

  function getLabelById(options, id, fallback) {
    const found = options.find(function (item) { return item.id === id; });
    return found ? found.label : (fallback || id);
  }

  function getAiCareContext(user) {
    const profile = getCareProfile(user);
    return {
      primaryPathway: profile.primaryPathway,
      secondaryInterests: profile.secondaryInterests.slice(0, 2),
      activityPreferences: profile.activityPreferences.slice(0, 7),
      independenceLevel: profile.independenceLevel,
      supportPreferences: profile.supportPreferences.slice(0, 4),
      accountFor: profile.accountFor,
      supportNote: sanitizeText(profile.supportNote, 180)
    };
  }

  // Per-user Daily Wellness Check-Ins (never deleted on pathway change)
  function readCheckIns(user) {
    const uid = getUserId(user);
    const data = readJson(CHECKIN_STORAGE_PREFIX + uid, {});
    return data && typeof data === "object" ? data : {};
  }

  function getTodayCheckIn(user) {
    const map = readCheckIns(user);
    return map[getTodayKey()] || null;
  }

  function saveDailyCheckIn(user, entry) {
    const uid = getUserId(user);
    const map = readCheckIns(user);
    const dateKey = getTodayKey();
    const record = {
      date: dateKey,
      mood: sanitizeText(entry && entry.mood, 24) || "Good",
      energy: sanitizeText(entry && entry.energy, 24) || "Steady",
      hydrated: Boolean(entry && entry.hydrated),
      note: sanitizeText(entry && entry.note, 200),
      updatedAt: new Date().toISOString()
    };
    map[dateKey] = record;
    writeJson(CHECKIN_STORAGE_PREFIX + uid, map);
    return record;
  }

  function listRecentCheckIns(user, limit) {
    const map = readCheckIns(user);
    return Object.values(map)
      .filter(function (item) { return item && item.date; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
      .slice(0, limit || 10);
  }

  // Per-user Simple Medication Reminders (never sent to AI, never deleted on pathway change)
  function readMedications(user) {
    const uid = getUserId(user);
    const list = readJson(MEDS_STORAGE_PREFIX + uid, []);
    return Array.isArray(list) ? list : [];
  }

  function saveMedications(user, list) {
    const uid = getUserId(user);
    writeJson(MEDS_STORAGE_PREFIX + uid, Array.isArray(list) ? list : []);
  }

  function upsertMedication(user, item) {
    const list = readMedications(user);
    const id = item.id || ("med_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6));
    const clean = {
      id: String(id),
      label: sanitizeText(item.label, 80),
      timeLabel: sanitizeText(item.timeLabel, 24) || "09:00",
      note: sanitizeText(item.note, 140),
      takenDates: Array.isArray(item.takenDates) ? item.takenDates.slice(-90) : []
    };
    if (!clean.label) {
      return list;
    }
    const existingIdx = list.findIndex(function (m) { return m.id === clean.id; });
    if (existingIdx >= 0) {
      clean.takenDates = list[existingIdx].takenDates || clean.takenDates;
      list[existingIdx] = clean;
    } else {
      list.push(clean);
    }
    list.sort(function (a, b) { return String(a.timeLabel).localeCompare(String(b.timeLabel)); });
    saveMedications(user, list);
    return list;
  }

  function deleteMedication(user, medId) {
    const list = readMedications(user).filter(function (m) { return m.id !== medId; });
    saveMedications(user, list);
    return list;
  }

  function toggleMedicationTakenToday(user, medId) {
    const today = getTodayKey();
    const list = readMedications(user).map(function (med) {
      if (med.id !== medId) {
        return med;
      }
      const dates = Array.isArray(med.takenDates) ? med.takenDates.slice() : [];
      const idx = dates.indexOf(today);
      if (idx >= 0) {
        dates.splice(idx, 1);
      } else {
        dates.push(today);
      }
      return Object.assign({}, med, { takenDates: dates.slice(-90) });
    });
    saveMedications(user, list);
    return list;
  }

  // Per-user Cognitive Daily Routine checklist
  function readRoutineTicks(user) {
    const uid = getUserId(user);
    const all = readJson(ROUTINE_STORAGE_PREFIX + uid, {});
    const today = all && typeof all === "object" ? all[getTodayKey()] : null;
    return Array.isArray(today) ? today : [];
  }

  function toggleRoutineTick(user, stepId) {
    const uid = getUserId(user);
    const all = readJson(ROUTINE_STORAGE_PREFIX + uid, {});
    const todayKey = getTodayKey();
    const current = Array.isArray(all[todayKey]) ? all[todayKey].slice() : [];
    const idx = current.indexOf(stepId);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(stepId);
    }
    all[todayKey] = current;
    writeJson(ROUTINE_STORAGE_PREFIX + uid, all);
    return current;
  }

  function readCognitiveStats(user) {
    const uid = getUserId(user);
    return Object.assign({ matchSessions: 0, recallSessions: 0 }, readJson(COGNITIVE_BEST_PREFIX + uid, {}));
  }

  function incrementCognitiveStat(user, key) {
    const uid = getUserId(user);
    const stats = readCognitiveStats(user);
    stats[key] = (Number(stats[key]) || 0) + 1;
    stats.lastCompletedAt = new Date().toISOString();
    writeJson(COGNITIVE_BEST_PREFIX + uid, stats);
    return stats;
  }

  // Per-user Hydration Reminders & Daily Glass Tracker
  function defaultHydrationSettings() {
    return {
      enabled: false,
      intervalHours: 2,
      startHour: 8,
      endHour: 20,
      dailyGoal: 6,
      lastNotifiedAt: ""
    };
  }

  function getHydrationSettings(user) {
    const uid = getUserId(user);
    const stored = readJson(HYDRATION_SETTINGS_PREFIX + uid, {});
    const merged = Object.assign(defaultHydrationSettings(), stored || {});
    merged.enabled = Boolean(merged.enabled);
    merged.intervalHours = [1, 2, 3, 4].indexOf(Number(merged.intervalHours)) !== -1 ? Number(merged.intervalHours) : 2;
    merged.startHour = Math.min(20, Math.max(5, Number(merged.startHour) || 8));
    merged.endHour = Math.min(23, Math.max(merged.startHour + 1, Number(merged.endHour) || 20));
    merged.dailyGoal = Math.min(12, Math.max(2, Number(merged.dailyGoal) || 6));
    return merged;
  }

  function saveHydrationSettings(user, updates) {
    const uid = getUserId(user);
    const next = Object.assign(getHydrationSettings(user), updates || {});
    writeJson(HYDRATION_SETTINGS_PREFIX + uid, next);
    return next;
  }

  function readHydrationLog(user) {
    const uid = getUserId(user);
    const raw = readJson(HYDRATION_LOG_PREFIX + uid, {});
    return raw && typeof raw === "object" ? raw : {};
  }

  function getTodayHydrationCount(user) {
    const log = readHydrationLog(user);
    return Math.max(0, Number(log[getTodayKey()]) || 0);
  }

  function logWaterGlass(user, delta) {
    const uid = getUserId(user);
    const log = readHydrationLog(user);
    const key = getTodayKey();
    const step = Number.isFinite(Number(delta)) ? Number(delta) : 1;
    const nextCount = Math.max(0, Math.min(20, (Number(log[key]) || 0) + step));
    log[key] = nextCount;
    writeJson(HYDRATION_LOG_PREFIX + uid, log);
    return nextCount;
  }

  function getHydrationSummary(user) {
    const settings = getHydrationSettings(user);
    const count = getTodayHydrationCount(user);
    return {
      count: count,
      goal: settings.dailyGoal,
      percent: Math.min(100, Math.round((count / settings.dailyGoal) * 100)),
      settings: settings
    };
  }

  // Per-user AI Camera Tracker numeric session summaries (NEVER stores video or images)
  function listPoseSessions(user, limit) {
    const uid = getUserId(user);
    const list = readJson(POSE_SESSIONS_PREFIX + uid, []);
    if (!Array.isArray(list)) {
      return [];
    }
    return list.slice(0, limit || 20);
  }

  function savePoseSession(user, summary) {
    const uid = getUserId(user);
    const list = listPoseSessions(user, 50);
    const clean = {
      id: "pose_" + Date.now(),
      date: getTodayKey(),
      createdAt: new Date().toISOString(),
      mode: sanitizeText(summary && summary.mode, 32) || "arm_raises",
      modeLabel: sanitizeText(summary && summary.modeLabel, 48) || "Arm Raises",
      reps: Math.max(0, Math.min(500, Math.round(Number(summary && summary.reps) || 0))),
      avgScore: Math.max(0, Math.min(100, Math.round(Number(summary && summary.avgScore) || 0))),
      rangeScore: Math.max(0, Math.min(100, Math.round(Number(summary && summary.rangeScore) || 0))),
      paceScore: Math.max(0, Math.min(100, Math.round(Number(summary && summary.paceScore) || 0))),
      symmetryScore: Math.max(0, Math.min(100, Math.round(Number(summary && summary.symmetryScore) || 0))),
      durationSeconds: Math.max(0, Math.min(7200, Math.round(Number(summary && summary.durationSeconds) || 0)))
    };
    list.unshift(clean);
    writeJson(POSE_SESSIONS_PREFIX + uid, list.slice(0, 50));
    return clean;
  }

  // Per-user Educational Library Bookmarks
  function readBookmarkedGuides(user) {
    const uid = getUserId(user);
    const list = readJson(BOOKMARKS_PREFIX + uid, []);
    return Array.isArray(list) ? list.filter(function (id) { return typeof id === "string"; }) : [];
  }

  function toggleGuideBookmark(user, guideId) {
    const uid = getUserId(user);
    const list = readBookmarkedGuides(user);
    const id = String(guideId || "");
    const idx = list.indexOf(id);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else if (id) {
      list.push(id);
    }
    writeJson(BOOKMARKS_PREFIX + uid, list);
    return list;
  }

  // Per-user Tailored AI Tip Cache (keyed by item + care pathway signature)
  function getTipCacheSignature(user) {
    const cp = getCareProfile(user);
    return [
      cp.primaryPathway,
      cp.secondaryInterests.slice().sort().join(","),
      cp.independenceLevel,
      cp.supportPreferences.slice().sort().join(","),
      sanitizeText(cp.supportNote, 60)
    ].join("|");
  }

  function readCachedTip(user, itemType, itemId) {
    const uid = getUserId(user);
    const all = readJson(TIP_CACHE_PREFIX + uid, {});
    const key = String(itemType) + "::" + String(itemId) + "::" + getTipCacheSignature(user);
    const hit = all && all[key];
    if (!hit || typeof hit.text !== "string") {
      return null;
    }
    // 7-day freshness window
    const age = Date.now() - (Number(hit.savedAt) || 0);
    if (age > 7 * 24 * 60 * 60 * 1000) {
      return null;
    }
    return hit;
  }

  function saveCachedTip(user, itemType, itemId, text, live) {
    const uid = getUserId(user);
    const all = readJson(TIP_CACHE_PREFIX + uid, {});
    const key = String(itemType) + "::" + String(itemId) + "::" + getTipCacheSignature(user);
    const entries = Object.keys(all);
    if (entries.length > 60) {
      entries.slice(0, entries.length - 50).forEach(function (k) { delete all[k]; });
    }
    all[key] = {
      text: String(text || ""),
      live: Boolean(live),
      savedAt: Date.now()
    };
    writeJson(TIP_CACHE_PREFIX + uid, all);
  }

  window.WelloraCare = {
    CARE_SCHEMA_VERSION: CARE_SCHEMA_VERSION,
    PATHWAY_DEFINITIONS: PATHWAY_DEFINITIONS,
    ACCOUNT_FOR_OPTIONS: ACCOUNT_FOR_OPTIONS,
    INDEPENDENCE_OPTIONS: INDEPENDENCE_OPTIONS,
    ACTIVITY_OPTIONS: ACTIVITY_OPTIONS,
    SUPPORT_PREFERENCE_OPTIONS: SUPPORT_PREFERENCE_OPTIONS,
    CAREGIVER_OPTIONS: CAREGIVER_OPTIONS,
    escapeHtml: escapeHtml,
    getTodayKey: getTodayKey,
    getCareProfile: getCareProfile,
    saveCareProfile: saveCareProfile,
    needsPersonalizedOnboarding: needsPersonalizedOnboarding,
    applyCalmMode: applyCalmMode,
    readOnboardingDraft: readOnboardingDraft,
    saveOnboardingDraft: saveOnboardingDraft,
    clearOnboardingDraft: clearOnboardingDraft,
    getPathwayInfo: getPathwayInfo,
    getLabelById: getLabelById,
    getAiCareContext: getAiCareContext,
    getTodayCheckIn: getTodayCheckIn,
    saveDailyCheckIn: saveDailyCheckIn,
    listRecentCheckIns: listRecentCheckIns,
    readMedications: readMedications,
    upsertMedication: upsertMedication,
    deleteMedication: deleteMedication,
    toggleMedicationTakenToday: toggleMedicationTakenToday,
    readRoutineTicks: readRoutineTicks,
    toggleRoutineTick: toggleRoutineTick,
    readCognitiveStats: readCognitiveStats,
    incrementCognitiveStat: incrementCognitiveStat,
    getHydrationSettings: getHydrationSettings,
    saveHydrationSettings: saveHydrationSettings,
    getTodayHydrationCount: getTodayHydrationCount,
    logWaterGlass: logWaterGlass,
    getHydrationSummary: getHydrationSummary,
    listPoseSessions: listPoseSessions,
    savePoseSession: savePoseSession,
    readBookmarkedGuides: readBookmarkedGuides,
    toggleGuideBookmark: toggleGuideBookmark,
    readCachedTip: readCachedTip,
    saveCachedTip: saveCachedTip
  };
})();
