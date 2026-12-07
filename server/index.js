import fs from 'node:fs';
import path from 'node:path';
import { TaskStore } from './services/taskStore.js';
import { FipiAnswerProxy } from './services/fipiProxy.js';
import { ProfileStore } from './services/profileStore.js';
import { createApp } from './app.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));

const PORT = Number(process.env.PORT) || 3005;
const BASE_PATH = process.env.BASE_PATH || '';

const taskStore = new TaskStore({
  tasksPath: path.join(ROOT_DIR, 'data', 'tasks.json'),
  answersPath: path.join(ROOT_DIR, 'data', 'answers.json'),
  verifiedPath: path.join(ROOT_DIR, 'data', 'verified-answers.json'),
});

const profileStore = new ProfileStore({
  runtimeDir: path.join(ROOT_DIR, 'data', 'runtime'),
});

const fipiProxy = new FipiAnswerProxy();

const app = createApp({
  taskStore,
  fipiProxy,
  profileStore,
  appVersion: pkg.version,
  basePath: BASE_PATH,
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(
    `[fipi-rus-ege v${pkg.version}] Сервер запущен на http://127.0.0.1:${PORT} (BASE_PATH="${BASE_PATH || '/'}", заданий в памяти: ${taskStore.meta.totalTasks})`
  );
});
