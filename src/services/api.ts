import {
  checkScholarshipEligibilityOffline,
  checkSchemeEligibilityOffline,
  clearHistoryOffline,
  createConversationOffline,
  deleteConversationOffline,
  filterScholarshipsOffline,
  filterSchemesOffline,
  getConversationOffline,
  getHistoryOffline,
  getOfflineCatalog,
  getSchemeOffline,
  listConversationsOffline,
  listDocumentsOffline,
  listSavedOffline,
  recordHistoryOffline,
  runOfflineChatTurn,
  saveItemOffline,
  syncCatalogScholarships,
  syncCatalogSchemes,
  syncSavedCache,
  unsaveItemOffline,
} from './offlineStore';
import type {
  AuthResponse,
  ConversationDetail,
  ConversationSummary,
  HealthStatus,
  LanguageCode,
  SavedItem,
  SavedItemType,
  Scheme,
  SchemeEligibilityMatch,
  Scholarship,
  ScholarshipEligibilityResponse,
  SearchHistoryEntry,
  SourceReference,
  UploadedDocument,
  UserProfile,
} from '../types/app';

const TOKEN_KEY = 'sahayak_auth_token';
const GUEST_KEY = 'sahayak_guest_session';
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

class BackendUnreachableError extends Error {}

type OfflineListener = (offline: boolean) => void;
const offlineListeners = new Set<OfflineListener>();
let currentOfflineState = typeof navigator !== 'undefined' ? !navigator.onLine : false;

function setOfflineState(next: boolean): void {
  if (currentOfflineState !== next) {
    currentOfflineState = next;
    for (const listener of offlineListeners) {
      listener(next);
    }
  }
}

export function getOfflineMode(): boolean {
  return currentOfflineState;
}

export function subscribeOfflineMode(listener: OfflineListener): () => void {
  offlineListeners.add(listener);
  return () => {
    offlineListeners.delete(listener);
  };
}

export function getGuestSessionId(): string {
  let existing = localStorage.getItem(GUEST_KEY);
  if (!existing) {
    existing = `guest-${crypto.randomUUID()}`;
    localStorage.setItem(GUEST_KEY, existing);
  }
  return existing;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function buildHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  const token = getStoredToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    headers.set('X-Guest-Session', getGuestSessionId());
  }
  return headers;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = buildHeaders(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let resp: Response;
  try {
    resp = await fetch(apiUrl(path), { ...init, headers });
  } catch {
    setOfflineState(true);
    throw new BackendUnreachableError(
      'SAHAYAK backend is unreachable right now. Running in offline local mode.',
    );
  }
  const contentType = resp.headers.get('content-type') ?? '';
  if (!resp.ok) {
    if (!contentType.includes('application/json') && (resp.status === 404 || resp.status >= 500)) {
      setOfflineState(true);
      throw new BackendUnreachableError('SAHAYAK backend is unavailable on this host.');
    }
    let message = `Request failed (${resp.status})`;
    try {
      const err = await resp.json();
      if (err?.detail) message = String(err.detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  if (!contentType.includes('application/json')) {
    setOfflineState(true);
    throw new BackendUnreachableError('Received non-JSON response from static host.');
  }
  setOfflineState(false);
  return (await resp.json()) as T;
}

async function withOfflineFallback<T>(remote: () => Promise<T>, offline: () => T): Promise<T> {
  try {
    return await remote();
  } catch (err) {
    if (err instanceof BackendUnreachableError) {
      return offline();
    }
    throw err;
  }
}

export const api = {
  health: () =>
    withOfflineFallback(
      () => requestJson<HealthStatus>('/api/health'),
      () => {
        const catalog = getOfflineCatalog();
        return {
          status: 'offline',
          database: 'local-cache',
          schemes_count: catalog.schemes.length,
          scholarships_count: catalog.scholarships.length,
          gemini: {
            configured: false,
            key_count: 0,
            model: 'offline-local-db',
            model_supported: true,
            message: 'Offline / Local Cache Mode',
          },
        };
      },
    ),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    preferred_language: LanguageCode;
  }) =>
    requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => withOfflineFallback(() => requestJson<UserProfile | null>('/api/auth/me'), () => null),

  createConversation: (payload?: { title?: string; language?: LanguageCode }) =>
    withOfflineFallback(
      () =>
        requestJson<ConversationSummary>('/api/conversations', {
          method: 'POST',
          body: JSON.stringify(payload ?? {}),
        }),
      () => createConversationOffline(payload),
    ),

  listConversations: () =>
    withOfflineFallback(
      () => requestJson<ConversationSummary[]>('/api/conversations'),
      () => listConversationsOffline(),
    ),

  getConversation: (id: number) =>
    withOfflineFallback(
      () => requestJson<ConversationDetail>(`/api/conversations/${id}`),
      () => getConversationOffline(id),
    ),

  deleteConversation: (id: number) =>
    withOfflineFallback(
      () =>
        requestJson<{ deleted: boolean }>(`/api/conversations/${id}`, {
          method: 'DELETE',
        }),
      () => deleteConversationOffline(id),
    ),

  async streamChat(
    payload: {
      message: string;
      language: LanguageCode;
      conversation_id?: number | null;
      regenerate?: boolean;
    },
    handlers: {
      onMeta: (meta: {
        conversation_id: number;
        user_message_id: number;
        user_created_at: string;
        model: string;
        sources?: SourceReference[];
      }) => void;
      onChunk: (delta: string) => void;
      onDone: (done: {
        assistant_message_id: number;
        created_at: string;
        sources?: SourceReference[];
      }) => void;
      onError: (message: string) => void;
    },
    signal?: AbortSignal,
  ): Promise<void> {
    const emitOfflineTurn = () => {
      setOfflineState(true);
      const offline = runOfflineChatTurn(payload);
      handlers.onMeta({
        conversation_id: offline.conversationId,
        user_message_id: offline.userMessageId,
        user_created_at: offline.userCreatedAt,
        model: 'offline-local-db',
        sources: offline.sources,
      });
      handlers.onChunk(offline.text);
      handlers.onDone({
        assistant_message_id: offline.assistantMessageId,
        created_at: offline.assistantCreatedAt,
        sources: offline.sources,
      });
    };

    const headers = buildHeaders({ 'Content-Type': 'application/json' });
    let resp: Response;
    try {
      resp = await fetch(apiUrl('/api/chat/stream'), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      emitOfflineTurn();
      return;
    }

    const contentType = resp.headers.get('content-type') ?? '';
    if (!resp.ok) {
      if (!contentType.includes('application/json') && (resp.status === 404 || resp.status >= 500)) {
        emitOfflineTurn();
        return;
      }
      let msg = `Chat error (${resp.status})`;
      try {
        const err = await resp.json();
        if (err?.detail) msg = String(err.detail);
      } catch {
        // ignore
      }
      handlers.onError(msg);
      return;
    }

    if (contentType.includes('text/html')) {
      emitOfflineTurn();
      return;
    }
    setOfflineState(false);

    const reader = resp.body?.getReader();
    if (!reader) {
      handlers.onError('Streaming is unavailable in this browser.');
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const jsonText = line.slice(5).trim();
        if (!jsonText) continue;
        try {
          const event = JSON.parse(jsonText);
          if (event.type === 'meta') handlers.onMeta(event);
          else if (event.type === 'chunk') handlers.onChunk(event.text ?? '');
          else if (event.type === 'done') handlers.onDone(event);
          else if (event.type === 'error') handlers.onError(event.error ?? 'Unknown error');
        } catch {
          // ignore partial event line
        }
      }
    }
  },

  listSchemes: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v));
      }
    });
    const qs = sp.toString();
    const isUnfiltered = qs === '';
    return withOfflineFallback(
      async () => {
        const list = await requestJson<Scheme[]>(`/api/schemes${qs ? `?${qs}` : ''}`);
        if (isUnfiltered) syncCatalogSchemes(list);
        return list;
      },
      () => filterSchemesOffline(params),
    );
  },

  getScheme: (id: number) =>
    withOfflineFallback(
      () => requestJson<Scheme>(`/api/schemes/${id}`),
      () => getSchemeOffline(id),
    ),

  checkSchemeEligibility: (payload: {
    scheme_id?: number;
    state: string;
    age: number;
    occupation: string;
    annual_income?: number | null;
    is_student: boolean;
    gender: string;
  }) =>
    withOfflineFallback(
      () =>
        requestJson<SchemeEligibilityMatch[]>('/api/schemes/check-eligibility', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => checkSchemeEligibilityOffline(payload),
    ),

  listScholarships: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') {
        sp.set(k, String(v));
      }
    });
    const qs = sp.toString();
    const isUnfiltered = qs === '';
    return withOfflineFallback(
      async () => {
        const list = await requestJson<Scholarship[]>(`/api/scholarships${qs ? `?${qs}` : ''}`);
        if (isUnfiltered) syncCatalogScholarships(list);
        return list;
      },
      () => filterScholarshipsOffline(params),
    );
  },

  checkScholarshipEligibility: (payload: {
    education_level: string;
    state: string;
    category: string;
    family_income?: number | null;
  }) =>
    withOfflineFallback(
      () =>
        requestJson<ScholarshipEligibilityResponse>('/api/scholarships/check-eligibility', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => checkScholarshipEligibilityOffline(payload),
    ),

  uploadDocument: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return requestJson<UploadedDocument>('/api/documents/upload', {
      method: 'POST',
      body: fd,
    }).catch((err) => {
      if (err instanceof BackendUnreachableError) {
        throw new Error(
          'Document upload & Gemini analysis require the SAHAYAK backend server. Connect online or run the backend locally.',
        );
      }
      throw err;
    });
  },

  listDocuments: () =>
    withOfflineFallback(
      () => requestJson<UploadedDocument[]>('/api/documents'),
      () => listDocumentsOffline(),
    ),

  analyzeDocument: (payload: {
    document_id: number;
    question?: string;
    language: LanguageCode;
  }) =>
    requestJson<{ document_id: number; analysis: string; model: string }>(
      '/api/documents/analyze',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  deleteDocument: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/documents/${id}`, {
      method: 'DELETE',
    }),

  listSaved: () =>
    withOfflineFallback(
      async () => {
        const items = await requestJson<SavedItem[]>('/api/saved');
        syncSavedCache(items);
        return items;
      },
      () => listSavedOffline(),
    ),

  saveItem: (item_type: SavedItemType, item_id: number) =>
    withOfflineFallback(
      () =>
        requestJson<SavedItem>('/api/saved', {
          method: 'POST',
          body: JSON.stringify({ item_type, item_id }),
        }),
      () => saveItemOffline(item_type, item_id),
    ),

  unsaveItem: (item_type: SavedItemType, item_id: number) =>
    withOfflineFallback(
      () =>
        requestJson<{ deleted: boolean }>(`/api/saved/${item_type}/${item_id}`, {
          method: 'DELETE',
        }),
      () => unsaveItemOffline(item_type, item_id),
    ),

  getHistory: () =>
    withOfflineFallback(
      () => requestJson<SearchHistoryEntry[]>('/api/history'),
      () => getHistoryOffline(),
    ),

  recordHistory: (query: string, section: string) =>
    withOfflineFallback(
      () =>
        requestJson<SearchHistoryEntry>('/api/history', {
          method: 'POST',
          body: JSON.stringify({ query, section }),
        }),
      () => recordHistoryOffline(query, section),
    ),

  clearHistory: () =>
    withOfflineFallback(
      () =>
        requestJson<{ cleared: boolean }>('/api/history', {
          method: 'DELETE',
        }),
      () => clearHistoryOffline(),
    ),
};
