(function () {
  'use strict';

  const config = window.APP_CONFIG;

  class ApiError extends Error {
    constructor(message, status = 0, payload = null) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.payload = payload;
    }
  }

  function getToken() {
    return localStorage.getItem(config.TOKEN_STORAGE_KEY);
  }

  function saveSession(token, user = {}) {
    localStorage.setItem(config.TOKEN_STORAGE_KEY, token);
    localStorage.setItem(config.USER_STORAGE_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(config.TOKEN_STORAGE_KEY);
    localStorage.removeItem(config.USER_STORAGE_KEY);
  }

  function readStoredUser() {
    try {
      return JSON.parse(localStorage.getItem(config.USER_STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function getErrorMessage(payload, fallback) {
    if (typeof payload === 'string' && payload.trim()) return payload;
    if (!payload || typeof payload !== 'object') return fallback;
    if (typeof payload.detail === 'string') return payload.detail;
    if (typeof payload.message === 'string') return payload.message;
    if (typeof payload.error === 'string') return payload.error;
    if (Array.isArray(payload.message)) return payload.message.join('; ');
    if (payload.errors && typeof payload.errors === 'object') {
      return Object.values(payload.errors).flat().join('; ') || fallback;
    }
    return fallback;
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');

    if (options.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (options.authenticated) {
      const token = getToken();
      if (!token) throw new ApiError('Sua sessão não foi encontrada. Entre novamente.', 401);
      headers.set('Authorization', `Bearer ${token}`);
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), config.REQUEST_TIMEOUT_MS);
    const url = new URL(path, `${config.API_BASE_URL.replace(/\/$/, '')}/`);

    try {
      const response = await fetch(url, {
        method: options.method || 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal
      });

      const raw = await response.text();
      let payload = null;
      if (raw) {
        try {
          payload = JSON.parse(raw);
        } catch {
          payload = raw;
        }
      }

      if (!response.ok) {
        const fallback = `A API respondeu com HTTP ${response.status}.`;
        throw new ApiError(getErrorMessage(payload, fallback), response.status, payload);
      }

      return payload;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error.name === 'AbortError') {
        throw new ApiError('A API demorou mais de 70 segundos para responder. O servidor pode estar iniciando (cold start). Tente novamente.', 0);
      }
      if (error instanceof TypeError) {
        throw new ApiError('Não foi possível conectar à API. Verifique a internet, a disponibilidade do servidor e a configuração de CORS.', 0);
      }
      throw new ApiError(error.message || 'Falha inesperada na comunicação com a API.', 0);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  function extractToken(payload) {
    const token = payload?.token;
    return typeof token === 'string' && token.trim() ? token : null;
  }

  function extractUser(payload, fallback = {}) {
    const source = payload?.user || {};
    const username = source.username || fallback.username || '';
    return {
      id: source.id ?? null,
      username,
      name: username,
      email: source.email || fallback.email || ''
    };
  }

  function startSessionFromAuthResponse(payload, fallback = {}) {
    const token = extractToken(payload);
    if (!token) {
      throw new ApiError('A API respondeu sem o campo "token" esperado no Swagger.', 200, payload);
    }
    const user = extractUser(payload, fallback);
    saveSession(token, user);
    return { token, user, payload };
  }

  async function registerUser(data) {
    const payload = await request(config.REGISTER_ENDPOINT, {
      method: 'POST',
      body: {
        username: data.username,
        email: data.email,
        password: data.password
      }
    });
    return startSessionFromAuthResponse(payload, data);
  }

  async function loginUser(credentials) {
    const payload = await request(config.LOGIN_ENDPOINT, {
      method: 'POST',
      body: {
        username: credentials.username,
        password: credentials.password
      }
    });
    return startSessionFromAuthResponse(payload, credentials);
  }

  function normalizeTask(task) {
    if (!task || task.id === undefined || task.id === null) {
      throw new ApiError('Uma tarefa retornada pela API não possui o identificador "id" documentado no Swagger.', 200, task);
    }
    return {
      id: String(task.id),
      title: String(task.title ?? ''),
      description: String(task.description ?? ''),
      completed: task.done === true,
      createdAt: task.created_at || null,
      raw: task
    };
  }

  async function getTasks() {
    const payload = await request(config.TASKS_ENDPOINT, { authenticated: true });
    if (!Array.isArray(payload)) {
      throw new ApiError('A resposta de GET /api/tasks/ não veio no formato de lista esperado pelo Swagger.', 200, payload);
    }
    return payload.map(normalizeTask);
  }

  async function getTask(taskId) {
    const id = encodeURIComponent(taskId);
    const payload = await request(`${config.TASKS_ENDPOINT}${id}/`, { authenticated: true });
    return normalizeTask(payload);
  }

  async function createTask(data) {
    return request(config.TASKS_ENDPOINT, {
      method: 'POST',
      authenticated: true,
      body: {
        title: data.title,
        description: data.description || '',
        done: false
      }
    });
  }

  async function updateTask(task, changes) {
    const body = {};
    if (Object.prototype.hasOwnProperty.call(changes, 'title')) body.title = changes.title;
    if (Object.prototype.hasOwnProperty.call(changes, 'description')) body.description = changes.description;
    if (Object.prototype.hasOwnProperty.call(changes, 'completed')) body.done = changes.completed;

    if (Object.keys(body).length === 0) {
      throw new ApiError('Nenhum campo foi informado para atualizar a tarefa.');
    }

    const id = encodeURIComponent(task.id);
    return request(`${config.TASKS_ENDPOINT}${id}/`, {
      method: config.TASK_UPDATE_METHOD,
      authenticated: true,
      body
    });
  }

  async function deleteTask(taskId) {
    const id = encodeURIComponent(taskId);
    return request(`${config.TASKS_ENDPOINT}${id}/`, {
      method: 'DELETE',
      authenticated: true
    });
  }

  window.TodoAPI = Object.freeze({
    ApiError,
    request,
    registerUser,
    loginUser,
    getTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
    getToken,
    saveSession,
    clearSession,
    readStoredUser
  });
})();
