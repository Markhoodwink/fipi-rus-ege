import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createDefaultProgressV2,
  normalizeProgressV2,
  mergeProgressV2,
  clampInt,
  normalizeExamDate,
  toDateKey,
  MAX_ATTEMPT_HISTORY,
  MAX_VARIANT_HISTORY,
  MIN_DAILY_GOAL,
  MAX_DAILY_GOAL,
} from '../../shared/progressMerge.js';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 дней
const USERNAME_REGEX = /^[a-zA-Z0-9а-яА-ЯёЁ._-]{3,32}$/;

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function safeReadJson(filePath, fallback) {
  if (!filePath || !fs.existsSync(filePath)) return fallback;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, saltHex, storedHashHex) {
  if (!password || !saltHex || !storedHashHex) return false;
  try {
    const derived = crypto.scryptSync(password, saltHex, 64);
    const stored = Buffer.from(storedHashHex, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export class ProfileStore {
  constructor(options = {}) {
    this.runtimeDir = options.runtimeDir || null;
    this.usersPath = this.runtimeDir ? path.join(this.runtimeDir, 'users.json') : null;
    this.sessionsPath = this.runtimeDir ? path.join(this.runtimeDir, 'sessions.json') : null;
    this.progressDir = this.runtimeDir ? path.join(this.runtimeDir, 'progress') : null;

    this.users = {}; // userId -> userRecord
    this.usernameIndex = new Map(); // usernameLower -> userId
    this.sessions = {}; // token -> { userId, createdAt, expiresAt }
    this.memoryProgress = new Map(); // fallback in-memory cache when runtimeDir is null

    if (this.runtimeDir) {
      fs.mkdirSync(this.progressDir, { recursive: true });
      this.loadFromDisk();
    }
  }

  loadFromDisk() {
    const rawUsers = safeReadJson(this.usersPath, {});
    this.users = {};
    this.usernameIndex.clear();
    for (const [id, user] of Object.entries(rawUsers)) {
      if (!user || typeof user !== 'object' || !user.username) continue;
      const usernameLower = String(user.usernameLower || user.username).trim().toLowerCase();
      this.users[id] = { ...user, id, usernameLower };
      this.usernameIndex.set(usernameLower, id);
    }

    const rawSessions = safeReadJson(this.sessionsPath, {});
    const now = Date.now();
    this.sessions = {};
    let pruned = false;
    for (const [token, sess] of Object.entries(rawSessions)) {
      if (!sess || typeof sess !== 'object' || !sess.userId || !this.users[sess.userId]) {
        pruned = true;
        continue;
      }
      const exp = new Date(sess.expiresAt).getTime();
      if (Number.isNaN(exp) || exp <= now) {
        pruned = true;
        continue;
      }
      this.sessions[token] = sess;
    }
    if (pruned && this.sessionsPath) {
      this.persistSessions();
    }
  }

  persistUsers() {
    if (!this.usersPath) return;
    atomicWriteJson(this.usersPath, this.users);
  }

  persistSessions() {
    if (!this.sessionsPath) return;
    atomicWriteJson(this.sessionsPath, this.sessions);
  }

  getProgressPath(userId) {
    if (!this.progressDir) return null;
    const safeId = String(userId).replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.progressDir, `${safeId}.json`);
  }

  toPublicUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      targetScore: user.targetScore,
      examDate: user.examDate,
      dailyGoal: user.dailyGoal,
      createdAt: user.createdAt,
    };
  }

  validateCredentials({ username, password, displayName }) {
    const cleanUser = String(username || '').trim();
    if (!USERNAME_REGEX.test(cleanUser)) {
      return {
        ok: false,
        error:
          'Логин должен содержать от 3 до 32 символов (буквы, цифры, точка, дефис или подчёркивание).',
      };
    }
    const cleanPass = String(password || '');
    if (cleanPass.length < 6 || cleanPass.length > 128) {
      return {
        ok: false,
        error: 'Пароль должен содержать от 6 до 128 символов.',
      };
    }
    const cleanDisplay = String(displayName || '').trim().slice(0, 48) || cleanUser;
    return { ok: true, username: cleanUser, password: cleanPass, displayName: cleanDisplay };
  }

  registerUser({ username, password, displayName, initialProgress }) {
    const check = this.validateCredentials({ username, password, displayName });
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }

    const usernameLower = check.username.toLowerCase();
    if (this.usernameIndex.has(usernameLower)) {
      return {
        ok: false,
        status: 409,
        error: 'Пользователь с таким логином уже зарегистрирован. Выберите другой логин или войдите.',
      };
    }

    const now = new Date().toISOString();
    const id = `u_${crypto.randomBytes(12).toString('hex')}`;
    const { salt, hash } = hashPassword(check.password);

    const normalizedInitial = initialProgress
      ? normalizeProgressV2(initialProgress, { canonicalMode: 'server' })
      : createDefaultProgressV2();

    const user = {
      id,
      username: check.username,
      usernameLower,
      displayName: check.displayName,
      passwordHash: hash,
      passwordSalt: salt,
      targetScore: clampInt(normalizedInitial.preferences?.targetScore, 40, 100, 85),
      examDate: normalizeExamDate(normalizedInitial.preferences?.examDate),
      dailyGoal: clampInt(
        normalizedInitial.preferences?.dailyGoal,
        MIN_DAILY_GOAL,
        MAX_DAILY_GOAL,
        15
      ),
      createdAt: now,
      updatedAt: now,
    };

    this.users[id] = user;
    this.usernameIndex.set(usernameLower, id);
    this.persistUsers();

    // Сохраняем стартовый прогресс (включая импортированный из гостевого localStorage)
    const initialToSave = {
      ...normalizedInitial,
      preferences: {
        targetScore: user.targetScore,
        examDate: user.examDate,
        dailyGoal: user.dailyGoal,
      },
      updatedAt: now,
    };
    this.saveProgress(id, initialToSave);

    const session = this.createSession(id);
    return {
      ok: true,
      user: this.toPublicUser(user),
      token: session.token,
      progress: initialToSave,
    };
  }

  authenticateUser({ username, password, initialProgress }) {
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '');
    if (!cleanUser || !cleanPass) {
      return { ok: false, status: 400, error: 'Введите логин и пароль.' };
    }

    const userId = this.usernameIndex.get(cleanUser.toLowerCase());
    const user = userId ? this.users[userId] : null;
    if (!user || !verifyPassword(cleanPass, user.passwordSalt, user.passwordHash)) {
      return { ok: false, status: 401, error: 'Неверный логин или пароль.' };
    }

    let progress = this.getProgress(user.id);
    if (initialProgress && typeof initialProgress === 'object') {
      progress = this.syncProgress(user.id, initialProgress, { unionBookmarks: true });
    }

    const session = this.createSession(user.id);
    return {
      ok: true,
      user: this.toPublicUser(user),
      token: session.token,
      progress,
    };
  }

  createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const session = {
      token,
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    };
    this.sessions[token] = {
      userId,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    };
    this.persistSessions();
    return session;
  }

  getUserBySessionToken(token) {
    if (!token || typeof token !== 'string') return null;
    const sess = this.sessions[token];
    if (!sess) return null;
    const exp = new Date(sess.expiresAt).getTime();
    if (Number.isNaN(exp) || exp <= Date.now()) {
      delete this.sessions[token];
      this.persistSessions();
      return null;
    }
    const user = this.users[sess.userId];
    return user ? this.toPublicUser(user) : null;
  }

  revokeSession(token) {
    if (!token || !this.sessions[token]) return false;
    delete this.sessions[token];
    this.persistSessions();
    return true;
  }

  updateSettings(userId, patch = {}) {
    const user = this.users[userId];
    if (!user) return null;

    if (typeof patch.displayName === 'string') {
      const trimmed = patch.displayName.trim().slice(0, 48);
      if (trimmed.length >= 1) {
        user.displayName = trimmed;
      }
    }
    if (patch.targetScore !== undefined) {
      user.targetScore = clampInt(patch.targetScore, 40, 100, user.targetScore);
    }
    if (patch.dailyGoal !== undefined) {
      user.dailyGoal = clampInt(patch.dailyGoal, MIN_DAILY_GOAL, MAX_DAILY_GOAL, user.dailyGoal);
    }
    if (patch.examDate !== undefined) {
      user.examDate = patch.examDate === null || patch.examDate === '' ? null : normalizeExamDate(patch.examDate);
    }
    user.updatedAt = new Date().toISOString();
    this.persistUsers();

    // Обновляем настройки и в файле прогресса
    const progress = this.getProgress(userId);
    progress.preferences = {
      targetScore: user.targetScore,
      examDate: user.examDate,
      dailyGoal: user.dailyGoal,
    };
    progress.updatedAt = user.updatedAt;
    this.saveProgress(userId, progress);

    return this.toPublicUser(user);
  }

  getProgress(userId) {
    const filePath = this.getProgressPath(userId);
    const raw = filePath
      ? safeReadJson(filePath, null)
      : this.memoryProgress.get(userId) || null;
    const normalized = normalizeProgressV2(raw, { canonicalMode: 'server' });
    const user = this.users[userId];
    if (user) {
      normalized.preferences = {
        targetScore: user.targetScore,
        examDate: user.examDate,
        dailyGoal: user.dailyGoal,
      };
    }
    return normalized;
  }

  saveProgress(userId, progressObj) {
    const normalized = normalizeProgressV2(progressObj, { canonicalMode: 'server' });
    const filePath = this.getProgressPath(userId);
    if (filePath) {
      atomicWriteJson(filePath, normalized);
    } else {
      this.memoryProgress.set(userId, normalized);
    }
    return normalized;
  }

  syncProgress(userId, clientProgress, options = {}) {
    const existing = this.getProgress(userId);
    const merged = mergeProgressV2(existing, clientProgress, {
      canonicalMode: 'server',
      unionBookmarks: options.unionBookmarks !== false,
    });
    const user = this.users[userId];
    if (user) {
      merged.preferences = {
        targetScore: user.targetScore,
        examDate: user.examDate,
        dailyGoal: user.dailyGoal,
      };
    }
    merged.updatedAt = new Date().toISOString();
    return this.saveProgress(userId, merged);
  }

  /**
   * Инкрементальная запись попытки, самопроверки, избранного, заметки или завершённого варианта.
   */
  applyIncrementalUpdate(userId, payload = {}, taskLookup = null) {
    const progress = this.getProgress(userId);
    const now = new Date().toISOString();
    const kind = String(payload.kind || 'attempt');

    if (kind === 'variant' && payload.variant && typeof payload.variant === 'object') {
      const v = payload.variant;
      const item = {
        id: String(v.id || `var_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`),
        completedAt: typeof v.completedAt === 'string' ? v.completedAt : now,
        mode: ['full', 'custom', 'smart', 'diagnostic'].includes(v.mode) ? v.mode : 'custom',
        primaryScore: clampInt(v.primaryScore, 0, 50, 0),
        secondaryScore:
          v.secondaryScore === null || v.secondaryScore === undefined
            ? null
            : clampInt(v.secondaryScore, 0, 100, 0),
        totalTasks: clampInt(v.totalTasks, 0, 100, 0),
        correctCount: clampInt(v.correctCount, 0, 100, 0),
        durationSec: clampInt(v.durationSec, 0, 86400, 0),
        perEgeBreakdown: v.perEgeBreakdown && typeof v.perEgeBreakdown === 'object' ? v.perEgeBreakdown : {},
      };
      progress.variantHistory = [
        item,
        ...progress.variantHistory.filter((x) => x.id !== item.id),
      ].slice(0, MAX_VARIANT_HISTORY);
      progress.updatedAt = now;
      return this.saveProgress(userId, progress);
    }

    const fipiId = String(payload.fipiId || '').trim().toUpperCase();
    if (!fipiId) {
      return progress;
    }

    const taskMeta = typeof taskLookup === 'function' ? taskLookup(fipiId) : null;
    const egeNumber =
      typeof payload.egeNumber === 'number' && payload.egeNumber >= 1 && payload.egeNumber <= 27
        ? payload.egeNumber
        : taskMeta?.egeNumber ?? progress.tasks[fipiId]?.egeNumber ?? null;

    const existing = progress.tasks[fipiId] || {
      fipiId,
      egeNumber,
      status: 'unsolved',
      attempts: [],
      attemptsCount: 0,
      correctCount: 0,
      wrongCount: 0,
      lastAttemptAt: null,
      lastCorrectAt: null,
      bookmarked: progress.favorites.includes(fipiId),
      note: progress.notes[fipiId] || '',
      updatedAt: now,
    };

    if (kind === 'bookmark') {
      const bookmarked =
        typeof payload.bookmarked === 'boolean' ? payload.bookmarked : !existing.bookmarked;
      existing.bookmarked = bookmarked;
      existing.egeNumber = egeNumber;
      existing.updatedAt = now;
      progress.tasks[fipiId] = existing;
      if (bookmarked) {
        if (!progress.favorites.includes(fipiId)) progress.favorites.push(fipiId);
      } else {
        progress.favorites = progress.favorites.filter((id) => id !== fipiId);
      }
      progress.updatedAt = now;
      return this.saveProgress(userId, progress);
    }

    if (kind === 'note') {
      const noteText = String(payload.note ?? '');
      existing.note = noteText;
      existing.egeNumber = egeNumber;
      existing.updatedAt = now;
      progress.tasks[fipiId] = existing;
      if (noteText.trim()) {
        progress.notes[fipiId] = noteText;
      } else {
        delete progress.notes[fipiId];
      }
      progress.updatedAt = now;
      return this.saveProgress(userId, progress);
    }

    if (kind === 'self_check') {
      const passed = Boolean(payload.passed);
      existing.egeNumber = egeNumber;
      existing.status = passed ? 'self_checked' : 'wrong';
      existing.attemptsCount = (existing.attemptsCount || 0) + 1;
      if (passed) {
        existing.correctCount = (existing.correctCount || 0) + 1;
        existing.lastCorrectAt = now;
        progress.streak = (progress.streak || 0) + 1;
        progress.bestStreak = Math.max(progress.bestStreak || 0, progress.streak);
      } else {
        existing.wrongCount = (existing.wrongCount || 0) + 1;
        progress.streak = 0;
      }
      if (typeof payload.selfScore === 'number' && Number.isFinite(payload.selfScore)) {
        existing.selfScore = payload.selfScore;
      }
      existing.lastAttemptAt = now;
      existing.updatedAt = now;
      progress.tasks[fipiId] = existing;

      const source = ['bank', 'smart', 'variant', 'mistakes'].includes(payload.source)
        ? payload.source
        : 'bank';
      progress.attemptHistory = [
        ...progress.attemptHistory,
        {
          fipiId,
          egeNumber,
          kesCodes: Array.isArray(payload.kesCodes) ? payload.kesCodes : taskMeta?.kesCodes || [],
          themes: Array.isArray(payload.themes) ? payload.themes : taskMeta?.themes || [],
          correct: passed,
          timestamp: now,
          source,
        },
      ].slice(-MAX_ATTEMPT_HISTORY);

      const dayKey = toDateKey(now);
      const dayEntry = progress.dailyActivity[dayKey] || { solved: 0, correct: 0 };
      dayEntry.solved += 1;
      if (passed) dayEntry.correct += 1;
      progress.dailyActivity[dayKey] = dayEntry;
      progress.updatedAt = now;
      return this.saveProgress(userId, progress);
    }

    // Стандартная попытка ответа (kind === 'attempt')
    const answer = String(payload.answer ?? '');
    const correct = typeof payload.correct === 'boolean' ? payload.correct : null;
    const source = ['bank', 'smart', 'variant', 'mistakes'].includes(payload.source)
      ? payload.source
      : 'bank';

    existing.egeNumber = egeNumber;
    existing.attempts = [...(existing.attempts || []), { answer, correct, at: now }].slice(-20);
    existing.lastAnswer = answer;
    existing.lastAttemptAt = now;
    existing.updatedAt = now;

    if (correct === true) {
      existing.status = 'correct';
      existing.attemptsCount = (existing.attemptsCount || 0) + 1;
      existing.correctCount = (existing.correctCount || 0) + 1;
      existing.lastCorrectAt = now;
      progress.streak = (progress.streak || 0) + 1;
      progress.bestStreak = Math.max(progress.bestStreak || 0, progress.streak);
    } else if (correct === false) {
      existing.status = 'wrong';
      existing.attemptsCount = (existing.attemptsCount || 0) + 1;
      existing.wrongCount = (existing.wrongCount || 0) + 1;
      progress.streak = 0;
    }

    progress.tasks[fipiId] = existing;

    if (typeof correct === 'boolean') {
      progress.attemptHistory = [
        ...progress.attemptHistory,
        {
          fipiId,
          egeNumber,
          kesCodes: Array.isArray(payload.kesCodes) ? payload.kesCodes : taskMeta?.kesCodes || [],
          themes: Array.isArray(payload.themes) ? payload.themes : taskMeta?.themes || [],
          correct,
          timestamp: now,
          source,
        },
      ].slice(-MAX_ATTEMPT_HISTORY);

      const dayKey = toDateKey(now);
      const dayEntry = progress.dailyActivity[dayKey] || { solved: 0, correct: 0 };
      dayEntry.solved += 1;
      if (correct) dayEntry.correct += 1;
      progress.dailyActivity[dayKey] = dayEntry;
    }

    progress.updatedAt = now;
    return this.saveProgress(userId, progress);
  }
}
