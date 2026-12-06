import https from 'node:https';
import { FIPI_BANK_URL, FIPI_PROJ_ID } from '../../shared/egeMeta.js';
import { encodeAnswerForFipi } from '../../shared/answerNormalizer.js';

const fipiAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
});

const SESSION_TTL_MS = 20 * 60 * 1000;

function httpsRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: options.method || 'GET',
        agent: fipiAgent,
        timeout: options.timeout || 12000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
          ...(options.headers || {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            buf: Buffer.concat(chunks),
          });
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Превышено время ожидания ответа от ФИПИ')));
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

function buildMultipart(fields) {
  const boundary = `----FipiTrainer${Math.random().toString(36).slice(2, 12)}`;
  let payload = '';
  for (const [key, value] of Object.entries(fields)) {
    payload += `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`;
  }
  payload += `--${boundary}--\r\n`;
  return {
    boundary,
    buffer: Buffer.from(payload, 'utf8'),
  };
}

export class FipiAnswerProxy {
  constructor(options = {}) {
    this.requester = options.requester || httpsRequest;
    this.sessionCookie = null;
    this.sessionUpdatedAt = 0;
  }

  async ensureSession(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this.sessionCookie && now - this.sessionUpdatedAt < SESSION_TTL_MS) {
      return this.sessionCookie;
    }
    const res = await this.requester(FIPI_BANK_URL, { method: 'GET', timeout: 10000 });
    const cookies = (res.headers?.['set-cookie'] || []).map((c) => c.split(';')[0]);
    if (cookies.length === 0) {
      throw new Error('Сервер ФИПИ не выдал идентификатор сессии');
    }
    this.sessionCookie = cookies.join('; ');
    this.sessionUpdatedAt = now;
    return this.sessionCookie;
  }

  /**
   * Проксирует проверку ответа в живой эндпоинт ФИПИ solve.php.
   * @param {object} task
   * @param {string} rawAnswer
   * @returns {Promise<{ ok: boolean, correct: boolean | null, rawCode?: string, error?: string }>}
   */
  async verify(task, rawAnswer) {
    const payload = task?.fipiCheckPayload;
    if (!payload?.guid) {
      return { ok: false, correct: null, error: 'Для этого задания автопроверка ФИПИ недоступна' };
    }

    const encodedAnswer = encodeAnswerForFipi(rawAnswer, task);
    if (!encodedAnswer) {
      return { ok: false, correct: null, error: 'Ответ не должен быть пустым' };
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const cookie = await this.ensureSession(attempt > 0);
        const mp = buildMultipart({
          guid: payload.guid,
          answer: encodedAnswer,
          ajax: '1',
          proj: payload.proj || FIPI_PROJ_ID,
        });

        const res = await this.requester('https://ege.fipi.ru/bank/solve.php', {
          method: 'POST',
          timeout: 12000,
          headers: {
            Cookie: cookie,
            Referer: 'https://ege.fipi.ru/bank/questions.php',
            'Content-Type': `multipart/form-data; boundary=${mp.boundary}`,
            'Content-Length': String(mp.buffer.length),
          },
          body: mp.buffer,
        });

        const code = res.buf.toString('utf8').trim();
        if (code === '3' || code === '1') {
          return { ok: true, correct: true, rawCode: code };
        }
        if (code === '2') {
          return { ok: true, correct: false, rawCode: code };
        }
        // Невалидная сессия — сбрасываем и пробуем один раз повторно
        if (attempt === 0) {
          this.sessionCookie = null;
          continue;
        }
        return {
          ok: false,
          correct: null,
          rawCode: code,
          error: 'ФИПИ вернул неожиданный статус проверки',
        };
      } catch (err) {
        if (attempt === 0) {
          this.sessionCookie = null;
          continue;
        }
        return {
          ok: false,
          correct: null,
          error: err instanceof Error ? err.message : 'Сервер ФИПИ временно недоступен',
        };
      }
    }

    return { ok: false, correct: null, error: 'Не удалось связаться с сервером ФИПИ' };
  }
}
