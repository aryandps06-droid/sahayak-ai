import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  FileText,
  Lock,
  MessageSquareText,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { FormattedText } from '../components/app/FormattedText';
import { useAppContext } from '../contexts/AppContext';
import { useVoice } from '../hooks/useVoice';
import { api } from '../services/api';
import type { UploadedDocument } from '../types/app';

interface DocumentQA {
  question: string;
  answer: string;
  language?: string;
  created_at?: string;
}

interface ParsedSummary {
  analysis: string | null;
  language?: string;
  meta?: {
    page_count?: number;
    has_scanned_pages?: boolean;
    mode?: 'text_pdf' | 'scanned_pdf' | 'image';
  };
  qa?: DocumentQA[];
}

const MAX_CLIENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

function parseDocumentSummary(raw?: string | null): ParsedSummary {
  if (!raw) return { analysis: null, qa: [] };
  try {
    const parsed = JSON.parse(raw) as ParsedSummary;
    return {
      analysis: parsed.analysis ?? null,
      language: parsed.language,
      meta: parsed.meta,
      qa: Array.isArray(parsed.qa) ? parsed.qa : [],
    };
  } catch {
    return { analysis: null, qa: [] };
  }
}

export function DocumentsPage() {
  const { t, language, health, isSaved, toggleSave, refreshSaved } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [docs, setDocs] = useState<UploadedDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(() => {
    const raw = searchParams.get('doc');
    const parsed = raw ? Number(raw) : NaN;
    return !Number.isNaN(parsed) && parsed >= 1 ? parsed : null;
  });
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { isSynthesisSupported, speakingId, speakText, stopSpeaking } =
    useVoice(language);

  const loadDocuments = useCallback(async () => {
    try {
      const list = await api.listDocuments();
      setDocs(list);
      if (list.length > 0 && selectedDocId === null) {
        setSelectedDocId(list[0].id);
      }
    } catch {
      // ignore if backend unreachable
    }
  }, [selectedDocId]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const selectedDoc = docs.find((d) => d.id === selectedDocId) ?? null;
  const parsedSummary = parseDocumentSummary(selectedDoc?.summary_json);
  const analysisText = parsedSummary.analysis;
  const qaList = parsedSummary.qa ?? [];

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type.toLowerCase()) && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF, PNG, JPEG, and WEBP files are supported.');
      return;
    }
    if (file.size === 0) {
      setError('The selected file is empty.');
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setError('File exceeds the 10 MB limit. Please upload a smaller PDF or image.');
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const uploaded = await api.uploadDocument(file);
      setDocs((prev) => [uploaded, ...prev]);
      setSelectedDocId(uploaded.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedDoc || analyzing || asking) return;
    setAnalyzing(true);
    setError(null);
    try {
      await api.analyzeDocument({
        document_id: selectedDoc.id,
        language,
      });
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAskQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!selectedDoc || !trimmed || analyzing || asking) return;
    setAsking(true);
    setError(null);
    try {
      await api.analyzeDocument({
        document_id: selectedDoc.id,
        question: trimmed,
        language,
      });
      setQuestion('');
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setAsking(false);
    }
  };

  const handleDelete = async (id: number) => {
    stopSpeaking();
    try {
      await api.deleteDocument(id);
      void refreshSaved();
      const remaining = docs.filter((d) => d.id !== id);
      setDocs(remaining);
      if (selectedDocId === id) {
        const nextId = remaining[0]?.id ?? null;
        setSelectedDocId(nextId);
        setSearchParams(nextId ? { doc: String(nextId) } : {}, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const modeBadgeLabel = (() => {
    const mode = parsedSummary.meta?.mode;
    const pages = parsedSummary.meta?.page_count;
    if (mode === 'text_pdf') {
      return `Text PDF${pages ? ` • ${pages} page${pages > 1 ? 's' : ''}` : ''}`;
    }
    if (mode === 'scanned_pdf') {
      return `Scanned PDF (Vision AI)${pages ? ` • ${pages} page${pages > 1 ? 's' : ''}` : ''}`;
    }
    if (mode === 'image') return 'Image Document (Vision AI)';
    return selectedDoc?.mime_type ?? '';
  })();

  const quickQuestions =
    language === 'hi'
      ? [
          'पृष्ठ 1 को सरल भाषा में समझाएं',
          'इस दस्तावेज़ में आवेदन की अंतिम तिथि क्या है?',
          'दस्तावेज़ के अनुसार पात्रता शर्तें क्या हैं?',
          'कौन-कौन से दस्तावेज़ आवश्यक हैं?',
        ]
      : language === 'or'
        ? [
            'ପୃଷ୍ଠା ୧ କୁ ସରଳ ଭାଷାରେ ବୁଝାନ୍ତୁ',
            'ଏହି ଦସ୍ତାବିଜରେ ଆବେଦନର ଶେଷ ତାରିଖ କଣ?',
            'ଯୋଗ୍ୟତା ସର୍ତ୍ତାବଳୀ କଣ ଲେଖାଯାଇଛି?',
            'କେଉଁ ଦଲିଲଗୁଡ଼ିକ ଆବଶ୍ୟକ?',
          ]
        : [
            'Explain Page 1 in simple language',
            'What is the application deadline in this document?',
            'Who is eligible according to this document?',
            'Which documents are required?',
          ];

  return (
    <div className="space-y-6">
      <div>
        <h1
          style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
          className="text-3xl font-semibold text-[#F4EFE6] sm:text-4xl"
        >
          {t.documents.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#C9C3B8]">{t.documents.subtitle}</p>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#A8A08A]/25 bg-[#161615] p-4 text-xs leading-relaxed text-[#C9C3B8]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#D9603A]" />
        <span>{t.documents.privacyNote}</span>
      </div>

      {health && !health.gemini.configured && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/12 p-3.5 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <div className="font-semibold">{t.assistant.missingKeyTitle}</div>
            <p className="mt-0.5">{t.assistant.missingKeyBody}</p>
          </div>
        </div>
      )}

      {/* Upload Box */}
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/18 bg-[#161615] px-6 py-8 text-center transition-colors hover:border-[#D9603A] hover:bg-[#1C1C1B]">
        <Upload className="h-7 w-7 text-[#D9603A]" />
        <span className="mt-2 text-sm font-semibold text-[#F4EFE6]">
          {uploading ? t.documents.uploading : t.documents.uploadCta}
        </span>
        <span className="mt-1 font-mono text-xs text-[#A8A08A]">
          PDF (text or scanned), PNG, JPEG, WEBP
        </span>
        <input
          type="file"
          accept=".pdf,image/png,image/jpeg,image/webp"
          onChange={handleUpload}
          disabled={uploading}
          className="sr-only"
        />
      </label>

      {error && (
        <div className="rounded-xl border border-[#D9603A]/45 bg-[#D9603A]/15 p-3.5 text-sm text-[#FFD0B8]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Uploaded Documents List */}
        <div className="rounded-2xl border border-[#262624] bg-[#161615] p-4">
          <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#A8A08A]">
            {t.saved.recentDocs}
          </h2>
          {docs.length === 0 ? (
            <p className="mt-4 text-xs text-[#A8A08A]">{t.documents.emptyDocs}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {docs.map((doc) => {
                const selected = doc.id === selectedDocId;
                return (
                  <li
                    key={doc.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                      selected
                        ? 'border-[#D9603A]/50 bg-[#D9603A]/16 text-[#FFD0B8]'
                        : 'border-white/10 bg-[#1C1C1B] text-[#F4EFE6]/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDocId(doc.id);
                        setError(null);
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-[#D9603A]" />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{doc.filename}</div>
                        <div className="font-mono text-[11px] opacity-65">
                          {(doc.file_size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(doc.id)}
                      aria-label={t.documents.deleteBtn}
                      className="cursor-pointer rounded p-1.5 text-[#A8A08A] hover:bg-white/8 hover:text-[#D9603A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Selected Document Intelligence Workspace */}
        <div className="space-y-4 rounded-2xl border border-[#262624] bg-[#161615] p-5 lg:col-span-2">
          {!selectedDoc ? (
            <p className="py-10 text-center text-sm text-[#A8A08A]">
              {t.documents.emptyDocs}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                    className="truncate text-xl font-semibold text-[#F4EFE6]"
                  >
                    {selectedDoc.filename}
                  </h2>
                  <p className="mt-0.5 font-mono text-xs text-[#A8A08A]">
                    {modeBadgeLabel} • {(selectedDoc.file_size / 1024).toFixed(1)} KB
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  disabled={analyzing || asking}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#D9603A] px-4 py-2 font-mono text-xs font-medium text-[#0E0B0A] hover:bg-[#FFD0B8] disabled:opacity-55"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {analyzing ? t.common.loading : t.documents.analyzeBtn}
                </button>
              </div>

              {/* Plain-language analysis */}
              {analysisText && (
                <div className="rounded-xl border border-white/12 bg-[#1C1C1B] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[#FFD0B8]">
                      {t.documents.analysisTitle}
                    </h3>
                    <div className="flex items-center gap-3 font-mono">
                      <button
                        type="button"
                        onClick={() => void toggleSave('document_summary', selectedDoc.id)}
                        aria-pressed={isSaved('document_summary', selectedDoc.id)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#FFD0B8] hover:text-[#D9603A]"
                      >
                        <Bookmark
                          className={`h-3 w-3 ${
                            isSaved('document_summary', selectedDoc.id) ? 'fill-current' : ''
                          }`}
                        />
                        {isSaved('document_summary', selectedDoc.id)
                          ? t.schemes.saved
                          : t.schemes.save}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopy(`summary-${selectedDoc.id}`, analysisText)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#FFD0B8] hover:text-[#D9603A]"
                      >
                        {copiedKey === `summary-${selectedDoc.id}` ? (
                          <>
                            <Check className="h-3 w-3" />
                            {t.assistant.copied}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            {t.assistant.copy}
                          </>
                        )}
                      </button>

                      {isSynthesisSupported && (
                        <button
                          type="button"
                          onClick={() => speakText(`doc-${selectedDoc.id}`, analysisText)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#FFD0B8] hover:text-[#D9603A]"
                        >
                          {speakingId === `doc-${selectedDoc.id}` ? (
                            <>
                              <Square className="h-3 w-3" />
                              {t.assistant.stopSpeaking}
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              {t.assistant.readAloud}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 text-sm leading-relaxed text-[#F4EFE6]">
                    <FormattedText content={analysisText} />
                  </div>
                  <p className="mt-3 border-t border-white/10 pt-2 font-mono text-[11px] text-[#A8A08A]">
                    {t.assistant.aiExplanationLabel}
                  </p>
                </div>
              )}

              {/* Interactive Document Chat */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-wider text-[#A8A08A]">
                  <MessageSquareText className="h-3.5 w-3.5 text-[#D9603A]" />
                  Document Q&amp;A
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {quickQuestions.map((qq) => (
                    <button
                      key={qq}
                      type="button"
                      disabled={asking || analyzing}
                      onClick={() => void handleAskQuestion(qq)}
                      className="cursor-pointer rounded-full border border-white/14 bg-[#1C1C1B] px-3 py-1 text-[11px] font-medium text-[#F4EFE6] hover:border-[#D9603A] hover:text-[#FFD0B8] disabled:opacity-50"
                    >
                      {qq}
                    </button>
                  ))}
                </div>

                {qaList.length > 0 && (
                  <div className="space-y-3">
                    {qaList.map((item, idx) => {
                      const voiceKey = `qa-${selectedDoc.id}-${idx}`;
                      return (
                        <div key={idx} className="space-y-2">
                          <div className="ml-auto max-w-[88%] rounded-xl bg-[#D9603A] px-3.5 py-2 text-xs font-medium text-[#0E0B0A]">
                            {item.question}
                          </div>
                          <div className="rounded-xl border border-white/12 bg-[#1C1C1B] p-3.5 text-sm text-[#F4EFE6]">
                            <FormattedText content={item.answer} />
                            <div className="mt-2 flex items-center gap-3 border-t border-white/10 pt-2 font-mono text-[11px] text-[#A8A08A]">
                              <button
                                type="button"
                                onClick={() => void handleCopy(voiceKey, item.answer)}
                                className="inline-flex cursor-pointer items-center gap-1 hover:text-[#FFD0B8]"
                              >
                                {copiedKey === voiceKey ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    {t.assistant.copied}
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    {t.assistant.copy}
                                  </>
                                )}
                              </button>
                              {isSynthesisSupported && (
                                <button
                                  type="button"
                                  onClick={() => speakText(voiceKey, item.answer)}
                                  className="inline-flex cursor-pointer items-center gap-1 hover:text-[#FFD0B8]"
                                >
                                  {speakingId === voiceKey ? (
                                    <>
                                      <Square className="h-3 w-3" />
                                      {t.assistant.stopSpeaking}
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="h-3 w-3" />
                                      {t.assistant.readAloud}
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAskQuestion(question);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={t.documents.askPlaceholder}
                    className="flex-1 rounded-xl border border-white/14 bg-[#111110] px-3.5 py-2 text-sm text-[#F4EFE6] placeholder-[#A8A08A]/65 focus:border-[#D9603A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={asking || analyzing || !question.trim()}
                    className="cursor-pointer rounded-full border border-[#D9603A]/55 bg-[#D9603A]/16 px-4 py-2 font-mono text-xs font-medium text-[#FFD0B8] hover:bg-[#D9603A] hover:text-[#0E0B0A] disabled:opacity-45"
                  >
                    {asking ? t.common.loading : t.documents.askBtn}
                  </button>
                </form>
              </div>

              {selectedDoc.extracted_text && (
                <div>
                  <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-[#A8A08A]">
                    {t.documents.extractedPreview}
                  </h3>
                  <pre className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-white/10 bg-[#111110] p-3 font-mono text-xs whitespace-pre-wrap text-[#C9C3B8]">
                    {selectedDoc.extracted_text.slice(0, 2500)}
                  </pre>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
