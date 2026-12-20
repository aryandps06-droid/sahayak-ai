import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  ExternalLink,
  FileText,
  History,
  MessageSquareText,
  Trash2,
} from 'lucide-react';
import { FormattedText } from '../components/app/FormattedText';
import { useAppContext } from '../contexts/AppContext';
import { api } from '../services/api';
import type {
  ConversationSummary,
  SavedItemType,
  SearchHistoryEntry,
  UploadedDocument,
} from '../types/app';

const TYPE_LABELS: Record<SavedItemType, string> = {
  scheme: 'Scheme',
  scholarship: 'Scholarship',
  assistant_response: 'AI Response',
  document_summary: 'Document Summary',
};

export function SavedPage() {
  const { t, savedItems, toggleSave, refreshSaved } = useAppContext();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [c, d, h] = await Promise.all([
        api.listConversations(),
        api.listDocuments(),
        api.getHistory(),
      ]);
      setConversations(c);
      setDocuments(d);
      setHistory(h);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <div>
        <h1
          style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
          className="text-3xl font-semibold text-[#F4EFE6] sm:text-4xl"
        >
          {t.saved.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#C9C3B8]">{t.saved.subtitle}</p>
      </div>

      {/* Saved Items (Schemes, Scholarships, AI Responses, Document Summaries) */}
      <section className="min-w-0 rounded-2xl border border-[#262624] bg-[#161615] p-5">
        <h2
          style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
          className="flex items-center gap-2 text-lg font-semibold text-[#F4EFE6]"
        >
          <Bookmark className="h-4 w-4 text-[#D9603A]" />
          {t.saved.savedSchemes}
        </h2>

        {savedItems.length === 0 ? (
          <p className="mt-3 text-sm text-[#A8A08A]">{t.saved.emptySaved}</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {savedItems.map((item) => {
              const isInternal = item.url.startsWith('/');
              const targetRoute =
                item.item_type === 'scheme' ? `/app/schemes/${item.item_id}` : item.url;
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[#D9603A]/40 bg-[#D9603A]/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#FFD0B8]">
                        {TYPE_LABELS[item.item_type]}
                      </span>
                      <span className="font-mono text-[11px] text-[#A8A08A]">
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-[#F4EFE6]">
                      {item.item_type === 'scheme' || isInternal ? (
                        <Link to={targetRoute} className="hover:text-[#FFD0B8] hover:underline">
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </div>
                    <div className="text-xs text-[#C9C3B8]">{item.subtitle}</div>
                    {(item.item_type === 'assistant_response' ||
                      item.item_type === 'document_summary') &&
                      item.content && (
                        <div className="mt-1.5 overflow-x-auto break-words rounded-xl border border-white/10 bg-[#1C1C1B] p-3 text-xs leading-relaxed text-[#F4EFE6]">
                          <FormattedText content={item.content.slice(0, 420)} />
                        </div>
                      )}
                  </div>

                  <div className="flex items-center gap-2">
                    {isInternal ? (
                      <Link
                        to={item.url}
                        className="inline-flex items-center gap-1 rounded-full border border-white/16 px-3 py-1.5 font-mono text-xs font-medium text-[#F4EFE6] hover:border-[#D9603A] hover:text-[#FFD0B8]"
                      >
                        Open
                      </Link>
                    ) : (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/16 px-3 py-1.5 font-mono text-xs font-medium text-[#F4EFE6] hover:border-[#D9603A] hover:text-[#FFD0B8]"
                      >
                        Portal
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleSave(item.item_type, item.item_id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 font-mono text-xs text-[#A8A08A] hover:bg-white/6 hover:text-[#D9603A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t.saved.remove}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        {/* Recent Conversations */}
        <section className="min-w-0 rounded-2xl border border-[#262624] bg-[#161615] p-5">
          <h2
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="flex items-center gap-2 text-lg font-semibold text-[#F4EFE6]"
          >
            <MessageSquareText className="h-4 w-4 text-[#D9603A]" />
            {t.saved.recentChats}
          </h2>
          {conversations.length === 0 ? (
            <p className="mt-3 text-sm text-[#A8A08A]">{t.assistant.noHistory}</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {conversations.map((c) => (
                <li key={c.id} className="flex min-w-0 items-center justify-between gap-2 py-2.5">
                  <Link
                    to={`/app/assistant?cid=${c.id}`}
                    className="min-w-0 flex-1 truncate text-sm font-medium text-[#F4EFE6] hover:text-[#FFD0B8] hover:underline"
                  >
                    {c.title}
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteConversation(c.id);
                      void refreshSaved();
                      void loadAll();
                    }}
                    className="shrink-0 cursor-pointer rounded p-1.5 text-[#A8A08A] hover:text-[#D9603A]"
                    aria-label={t.saved.remove}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Uploaded Documents */}
        <section className="min-w-0 rounded-2xl border border-[#262624] bg-[#161615] p-5">
          <h2
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="flex items-center gap-2 text-lg font-semibold text-[#F4EFE6]"
          >
            <FileText className="h-4 w-4 text-[#D9603A]" />
            {t.saved.recentDocs}
          </h2>
          {documents.length === 0 ? (
            <p className="mt-3 text-sm text-[#A8A08A]">{t.documents.emptyDocs}</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {documents.map((d) => (
                <li key={d.id} className="flex min-w-0 items-center justify-between gap-2 py-2.5">
                  <Link
                    to={`/app/documents?doc=${d.id}`}
                    className="min-w-0 flex-1 truncate text-sm font-medium text-[#F4EFE6] hover:text-[#FFD0B8] hover:underline"
                  >
                    {d.filename}
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteDocument(d.id);
                      void refreshSaved();
                      void loadAll();
                    }}
                    className="shrink-0 cursor-pointer rounded p-1.5 text-[#A8A08A] hover:text-[#D9603A]"
                    aria-label={t.saved.remove}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Search History */}
      <section className="min-w-0 rounded-2xl border border-[#262624] bg-[#161615] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="flex items-center gap-2 text-lg font-semibold text-[#F4EFE6]"
          >
            <History className="h-4 w-4 text-[#D9603A]" />
            {t.saved.searchHistory}
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                await api.clearHistory();
                setHistory([]);
              }}
              className="cursor-pointer font-mono text-xs font-medium text-[#FFD0B8] hover:underline"
            >
              {t.saved.clearHistory}
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-[#A8A08A]">{t.saved.emptyHistory}</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {history.map((h) => (
              <span
                key={h.id}
                className="max-w-full truncate rounded-full border border-white/12 bg-[#1C1C1B] px-3 py-1 font-mono text-xs text-[#C9C3B8]"
              >
                {h.query}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
