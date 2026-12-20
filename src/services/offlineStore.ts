import catalogData from '../data/offlineCatalog.json';
import type {
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
  LanguageCode,
  SavedItem,
  SavedItemType,
  Scheme,
  SchemeEligibilityMatch,
  Scholarship,
  ScholarshipEligibilityResponse,
  ScholarshipMatch,
  SearchHistoryEntry,
  SourceReference,
  UploadedDocument,
} from '../types/app';

const CATALOG_CACHE_KEY = 'sahayak_offline_catalog_v1';
const SAVED_CACHE_KEY = 'sahayak_offline_saved_v1';
const CONVS_CACHE_KEY = 'sahayak_offline_convs_v1';
const HISTORY_CACHE_KEY = 'sahayak_offline_history_v1';

const BUNDLED_CATALOG = catalogData as {
  schemes: Scheme[];
  scholarships: Scholarship[];
};

const MULTILINGUAL_SYNONYMS: Record<string, string[]> = {
  odisha: ['odisha', 'ओडिशा', 'उड़ीसा', 'ଓଡ଼ିଶା', 'ଓଡିଶା', 'bhubaneswar', 'cuttack'],
  central: ['central', 'india', 'national', 'pm', 'केंद्र', 'भारत', 'राष्ट्रीय', 'କେନ୍ଦ୍ର', 'ଜାତୀୟ'],
  subhadra: ['subhadra', 'सुभद्रा', 'ସୁଭଦ୍ରା', 'women', 'महिला', 'ମହିଳା'],
  farmer: ['farmer', 'kisan', 'agri', 'agriculture', 'किसान', 'कृषि', 'खेती', 'କୃଷକ', 'ଚାଷୀ', 'କୃଷି'],
  health: ['health', 'hospital', 'medical', 'arogya', 'ayushman', 'pmjay', 'स्वास्थ्य', 'अस्पताल', 'आयुष्मान', 'ସ୍ୱାସ୍ଥ୍ୟ', 'ଡାକ୍ତରଖାନା'],
  pension: ['pension', 'elderly', 'senior', 'widow', 'disability', 'madhu', 'पेंशन', 'बुजुर्ग', 'विधवा', 'ଭତ୍ତା', 'ପେନସନ'],
  maternal: ['maternal', 'pregnant', 'mamata', 'baby', 'child', 'गर्भवती', 'मातृ', 'ममता', 'ଗର୍ଭବତୀ', 'ମମତା'],
  housing: ['house', 'housing', 'awas', 'gruha', 'home', 'आवास', 'घर', 'ଆବାସ', 'ଘର'],
  food: ['ration', 'food', 'grain', 'nfsa', 'rice', 'राशन', 'अनाज', 'ଖାଦ୍ୟ', 'ରେସନ'],
  lpg: ['gas', 'lpg', 'ujjwala', 'cooking', 'गैस', 'उज्ज्वला', 'ରନ୍ଧନ', 'ଗ୍ୟାସ୍'],
  business: ['loan', 'mudra', 'business', 'enterprise', 'ऋण', 'व्यवसाय', 'मुद्रा', 'ଋଣ', 'ବ୍ୟବସାୟ'],
  btech: ['btech', 'b.tech', 'b tech', 'engineering', 'technical', 'बीटेक', 'इंजीनियरिंग', 'ବିଟେକ୍'],
  scholarship: ['scholarship', 'student', 'school', 'college', 'medhabruti', 'post-matric', 'pre-matric', 'nsp', 'pragati', 'saksham', 'छात्रवृत्ति', 'छात्र', 'ଛାତ୍ରବୃତ୍ତି', 'ମେଧାବୃତ୍ତି'],
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function syncCatalogSchemes(schemes: Scheme[]): void {
  if (!Array.isArray(schemes) || schemes.length === 0) return;
  const current = readJson<{ schemes?: Scheme[]; scholarships?: Scholarship[] }>(
    CATALOG_CACHE_KEY,
    {},
  );
  writeJson(CATALOG_CACHE_KEY, {
    schemes,
    scholarships: current.scholarships ?? BUNDLED_CATALOG.scholarships,
  });
}

export function syncCatalogScholarships(scholarships: Scholarship[]): void {
  if (!Array.isArray(scholarships) || scholarships.length === 0) return;
  const current = readJson<{ schemes?: Scheme[]; scholarships?: Scholarship[] }>(
    CATALOG_CACHE_KEY,
    {},
  );
  writeJson(CATALOG_CACHE_KEY, {
    schemes: current.schemes ?? BUNDLED_CATALOG.schemes,
    scholarships,
  });
}

export function getOfflineCatalog(): { schemes: Scheme[]; scholarships: Scholarship[] } {
  const cached = readJson<{ schemes?: Scheme[]; scholarships?: Scholarship[] }>(
    CATALOG_CACHE_KEY,
    {},
  );
  return {
    schemes:
      Array.isArray(cached.schemes) && cached.schemes.length > 0
        ? cached.schemes
        : BUNDLED_CATALOG.schemes,
    scholarships:
      Array.isArray(cached.scholarships) && cached.scholarships.length > 0
        ? cached.scholarships
        : BUNDLED_CATALOG.scholarships,
  };
}

export function filterSchemesOffline(
  params: Record<string, string | number | boolean | undefined>,
): Scheme[] {
  const { schemes } = getOfflineCatalog();
  const q = typeof params.q === 'string' ? params.q.trim().toLowerCase() : '';
  const state = typeof params.state === 'string' ? params.state.trim().toLowerCase() : '';
  const level = typeof params.level === 'string' ? params.level.trim().toLowerCase() : '';
  const category = typeof params.category === 'string' ? params.category.trim().toLowerCase() : '';
  const occupation = typeof params.occupation === 'string' ? params.occupation.trim().toLowerCase() : '';
  const gender = typeof params.gender === 'string' ? params.gender.trim().toLowerCase() : '';
  const studentOnly = params.student_only === true || params.student_only === 'true';
  const age = typeof params.age === 'number' ? params.age : params.age ? Number(params.age) : null;
  const rawIncome = params.family_income ?? params.max_income;
  const income =
    typeof rawIncome === 'number' ? rawIncome : rawIncome ? Number(rawIncome) : null;

  return schemes.filter((s) => {
    if (q) {
      const hay = `${s.name} ${s.description} ${s.department} ${s.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (state && state !== 'all') {
      if (s.state.toLowerCase() !== state && s.state !== 'All India') return false;
    }
    if (level && level !== 'all' && s.level.toLowerCase() !== level) return false;
    if (category && category !== 'all' && !s.category.toLowerCase().includes(category)) return false;
    if (studentOnly && !s.student_only) return false;
    if (gender && gender !== 'all' && gender !== 'prefer_not_to_say') {
      if (s.gender_eligibility !== 'all' && s.gender_eligibility.toLowerCase() !== gender) {
        return false;
      }
    }
    if (age !== null && !Number.isNaN(age) && (age < s.age_min || age > s.age_max)) {
      return false;
    }
    if (occupation && occupation !== 'any') {
      if (!s.occupations.includes('any') && !s.occupations.includes(occupation)) return false;
    }
    if (income !== null && !Number.isNaN(income) && s.income_limit !== null) {
      if (income > s.income_limit) return false;
    }
    return true;
  });
}

export function getSchemeOffline(id: number): Scheme {
  const { schemes } = getOfflineCatalog();
  const found = schemes.find((s) => s.id === id);
  if (!found) {
    throw new Error('Scheme not found.');
  }
  return found;
}

export function checkSchemeEligibilityOffline(payload: {
  scheme_id?: number;
  state: string;
  age: number;
  occupation: string;
  annual_income?: number | null;
  is_student: boolean;
  gender: string;
}): SchemeEligibilityMatch[] {
  const { schemes } = getOfflineCatalog();
  const targetSchemes =
    payload.scheme_id !== undefined
      ? schemes.filter((s) => s.id === payload.scheme_id)
      : schemes;
  if (payload.scheme_id !== undefined && targetSchemes.length === 0) {
    throw new Error('Scheme not found.');
  }

  const disclaimer =
    'Preliminary informational match only (evaluated locally). Final eligibility and approval decisions always belong to the relevant government department.';

  const matches: SchemeEligibilityMatch[] = [];
  for (const s of targetSchemes) {
    const reasons: string[] = [];
    let failed = false;

    if (
      s.state !== 'All India' &&
      payload.state.toLowerCase() !== 'all' &&
      s.state.toLowerCase() !== payload.state.toLowerCase()
    ) {
      failed = true;
      reasons.push(`Restricted to ${s.state} residents.`);
    } else {
      reasons.push(`Geographic coverage matches (${s.state}).`);
    }

    if (payload.age < s.age_min || payload.age > s.age_max) {
      failed = true;
      reasons.push(`Requires age between ${s.age_min} and ${s.age_max} years.`);
    } else {
      reasons.push(`Age ${payload.age} falls within ${s.age_min}–${s.age_max} range.`);
    }

    if (s.gender_eligibility !== 'all' && payload.gender !== 'prefer_not_to_say') {
      if (payload.gender.toLowerCase() !== s.gender_eligibility.toLowerCase()) {
        failed = true;
        reasons.push(`Specifically targeted for ${s.gender_eligibility} applicants.`);
      }
    }

    if (
      payload.annual_income !== undefined &&
      payload.annual_income !== null &&
      s.income_limit !== null
    ) {
      if (payload.annual_income > s.income_limit) {
        failed = true;
        reasons.push(
          `Household income exceeds indicative cap of Rs. ${s.income_limit.toLocaleString()}.`,
        );
      } else {
        reasons.push(`Income within indicative Rs. ${s.income_limit.toLocaleString()} threshold.`);
      }
    }

    if (payload.occupation !== 'any' && !s.occupations.includes('any')) {
      if (!s.occupations.includes(payload.occupation.toLowerCase())) {
        failed = true;
        reasons.push(`Intended for ${s.occupations.join(', ')} applicants.`);
      }
    }

    if (s.student_only && !payload.is_student) {
      failed = true;
      reasons.push('Requires active student enrollment.');
    }

    let status: SchemeEligibilityMatch['status'];
    if (failed) status = 'not_matched';
    else if (s.verification_status !== 'verified' || s.income_limit === null) {
      status = 'may_qualify_verify';
    } else status = 'likely_eligible';

    if (payload.scheme_id !== undefined || status !== 'not_matched') {
      matches.push({ scheme: s, status, reasons, disclaimer });
    }
  }
  return matches;
}

export function filterScholarshipsOffline(
  params: Record<string, string | number | undefined>,
): Scholarship[] {
  const { scholarships } = getOfflineCatalog();
  const q = typeof params.q === 'string' ? params.q.trim().toLowerCase() : '';
  const lvl =
    typeof params.education_level === 'string' ? params.education_level.trim().toLowerCase() : '';
  const state = typeof params.state === 'string' ? params.state.trim().toLowerCase() : '';
  const category = typeof params.category === 'string' ? params.category.trim().toLowerCase() : '';
  const sType =
    typeof params.scholarship_type === 'string' ? params.scholarship_type.trim().toLowerCase() : '';
  const appStatus =
    typeof params.application_status === 'string'
      ? params.application_status.trim().toLowerCase()
      : '';
  const rawIncome = params.family_income ?? params.max_income;
  const income =
    typeof rawIncome === 'number' ? rawIncome : rawIncome ? Number(rawIncome) : null;

  return scholarships.filter((sch) => {
    if (q) {
      const hay =
        `${sch.name} ${sch.eligibility} ${sch.benefits} ${sch.scholarship_type} ${sch.education_level} ${sch.source_info}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (lvl && lvl !== 'all') {
      if (lvl === 'btech' || lvl === 'b.tech' || lvl === 'engineering' || lvl === 'technical') {
        const isTech =
          sch.name.toLowerCase().includes('b.tech') ||
          sch.eligibility.toLowerCase().includes('b.tech') ||
          sch.scholarship_type.toLowerCase().includes('technical');
        if (!isTech) return false;
      } else if (sch.education_level.toLowerCase() !== lvl) {
        return false;
      }
    }
    if (state && state !== 'all') {
      if (sch.state.toLowerCase() !== state && sch.state !== 'All India') return false;
    }
    if (category && category !== 'all') {
      if (!sch.category.toLowerCase().includes(category) && sch.category !== 'All Categories') {
        return false;
      }
    }
    if (sType && sType !== 'all' && !sch.scholarship_type.toLowerCase().includes(sType)) {
      return false;
    }
    if (appStatus && appStatus !== 'all' && !sch.application_status.toLowerCase().includes(appStatus)) {
      return false;
    }
    if (income !== null && !Number.isNaN(income) && sch.family_income_max !== null) {
      if (income > sch.family_income_max) return false;
    }
    return true;
  });
}

export function checkScholarshipEligibilityOffline(payload: {
  education_level: string;
  state: string;
  category: string;
  family_income?: number | null;
}): ScholarshipEligibilityResponse {
  const { scholarships } = getOfflineCatalog();
  const matches: ScholarshipMatch[] = [];

  for (const sch of scholarships) {
    if (
      payload.state.toLowerCase() !== 'all' &&
      sch.state !== 'All India' &&
      sch.state.toLowerCase() !== payload.state.toLowerCase()
    ) {
      continue;
    }
    const lvl = payload.education_level.toLowerCase();
    if (lvl !== 'all') {
      if (lvl === 'btech' || lvl === 'b.tech' || lvl === 'engineering' || lvl === 'technical') {
        const isTech =
          sch.name.toLowerCase().includes('b.tech') ||
          sch.eligibility.toLowerCase().includes('b.tech') ||
          sch.scholarship_type.toLowerCase().includes('technical');
        if (!isTech) continue;
      } else if (sch.education_level.toLowerCase() !== lvl) {
        continue;
      }
    }
    if (
      payload.family_income !== undefined &&
      payload.family_income !== null &&
      sch.family_income_max !== null &&
      payload.family_income > sch.family_income_max
    ) {
      continue;
    }
    if (
      payload.category.toLowerCase() !== 'all' &&
      sch.category !== 'All Categories' &&
      !sch.category.toLowerCase().includes(payload.category.toLowerCase())
    ) {
      continue;
    }

    let note = `Matches ${sch.education_level} level in ${sch.state}`;
    if (sch.family_income_max) {
      note += ` (indicative income cap Rs. ${sch.family_income_max.toLocaleString()})`;
    }
    matches.push({ scholarship: sch, match_note: note });
  }

  return {
    matches,
    disclaimer:
      'Preliminary local match based on your questionnaire inputs. Always verify exact cut-offs and deadlines on the official portal.',
  };
}

export function syncSavedCache(items: SavedItem[]): void {
  if (!Array.isArray(items)) return;
  writeJson(SAVED_CACHE_KEY, items);
}

export function listSavedOffline(): SavedItem[] {
  return readJson<SavedItem[]>(SAVED_CACHE_KEY, []);
}

export function saveItemOffline(item_type: SavedItemType, item_id: number): SavedItem {
  const existing = listSavedOffline();
  const found = existing.find((s) => s.item_type === item_type && s.item_id === item_id);
  if (found) return found;

  const { schemes, scholarships } = getOfflineCatalog();
  let title = `${item_type} #${item_id}`;
  let subtitle = 'Saved offline';
  let content: string | null = null;
  let url = '/app/saved';

  if (item_type === 'scheme') {
    const scheme = schemes.find((s) => s.id === item_id);
    if (scheme) {
      title = scheme.name;
      subtitle = `${scheme.state} · ${scheme.department}`;
      content = scheme.description;
      url = `/app/schemes/${scheme.id}`;
    }
  } else if (item_type === 'scholarship') {
    const sch = scholarships.find((s) => s.id === item_id);
    if (sch) {
      title = sch.name;
      subtitle = `${sch.state} · ${sch.education_level}`;
      content = `${sch.benefits} (${sch.eligibility})`;
      url = sch.official_url;
    }
  } else if (item_type === 'assistant_response') {
    const convs = readJson<ConversationDetail[]>(CONVS_CACHE_KEY, []);
    for (const c of convs) {
      const msg = c.messages.find((m) => m.id === item_id && m.role === 'assistant');
      if (msg) {
        title = c.title || 'Assistant response';
        subtitle = 'Saved offline AI/local response';
        content = msg.content;
        url = `/app/assistant?cid=${c.id}`;
        break;
      }
    }
  }

  const created: SavedItem = {
    id: Date.now(),
    item_type,
    item_id,
    title,
    subtitle,
    content,
    url,
    created_at: new Date().toISOString(),
  };
  writeJson(SAVED_CACHE_KEY, [created, ...existing]);
  return created;
}

export function unsaveItemOffline(item_type: SavedItemType, item_id: number): { deleted: boolean } {
  const next = listSavedOffline().filter(
    (s) => !(s.item_type === item_type && s.item_id === item_id),
  );
  writeJson(SAVED_CACHE_KEY, next);
  return { deleted: true };
}

export function listConversationsOffline(): ConversationSummary[] {
  const convs = readJson<ConversationDetail[]>(CONVS_CACHE_KEY, []);
  return convs.map((c) => ({
    id: c.id,
    title: c.title,
    language: c.language,
    created_at: c.created_at,
    updated_at: c.updated_at,
    last_message: c.messages[c.messages.length - 1]?.content?.slice(0, 120) ?? null,
  }));
}

export function createConversationOffline(payload?: {
  title?: string;
  language?: LanguageCode;
}): ConversationSummary {
  const now = new Date().toISOString();
  const detail: ConversationDetail = {
    id: Date.now(),
    title: payload?.title?.trim() || 'New conversation',
    language: payload?.language ?? 'en',
    created_at: now,
    updated_at: now,
    messages: [],
  };
  const convs = readJson<ConversationDetail[]>(CONVS_CACHE_KEY, []);
  writeJson(CONVS_CACHE_KEY, [detail, ...convs].slice(0, 30));
  return {
    id: detail.id,
    title: detail.title,
    language: detail.language,
    created_at: detail.created_at,
    updated_at: detail.updated_at,
    last_message: null,
  };
}

export function getConversationOffline(id: number): ConversationDetail {
  const convs = readJson<ConversationDetail[]>(CONVS_CACHE_KEY, []);
  const found = convs.find((c) => c.id === id);
  if (!found) throw new Error('Conversation not found.');
  return found;
}

export function deleteConversationOffline(id: number): { deleted: boolean } {
  const convs = readJson<ConversationDetail[]>(CONVS_CACHE_KEY, []);
  writeJson(
    CONVS_CACHE_KEY,
    convs.filter((c) => c.id !== id),
  );
  return { deleted: true };
}

export function getHistoryOffline(): SearchHistoryEntry[] {
  return readJson<SearchHistoryEntry[]>(HISTORY_CACHE_KEY, []);
}

export function recordHistoryOffline(query: string, section: string): SearchHistoryEntry {
  const entry: SearchHistoryEntry = {
    id: Date.now(),
    query,
    section,
    created_at: new Date().toISOString(),
  };
  const prev = getHistoryOffline();
  writeJson(HISTORY_CACHE_KEY, [entry, ...prev].slice(0, 25));
  return entry;
}

export function clearHistoryOffline(): { cleared: boolean } {
  writeJson(HISTORY_CACHE_KEY, []);
  return { cleared: true };
}

export function listDocumentsOffline(): UploadedDocument[] {
  return [];
}

function expandOfflineTerms(query: string): Set<string> {
  const lowered = query.toLowerCase();
  const terms = new Set<string>(
    lowered
      .split(/[\s,?.!;:'"()[\]{}]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2),
  );
  for (const [canonical, aliases] of Object.entries(MULTILINGUAL_SYNONYMS)) {
    if (aliases.some((alias) => lowered.includes(alias))) {
      terms.add(canonical);
      for (const alias of aliases) terms.add(alias);
    }
  }
  return terms;
}

function scoreOfflineHaystack(haystack: string, terms: Set<string>): number {
  const h = haystack.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (term.length >= 3 && h.includes(term)) {
      score += term.length >= 6 ? 2 : 1;
    }
  }
  return score;
}

const OFFLINE_NOTICES: Record<LanguageCode, string> = {
  en: '**Offline Local Mode** — Backend / Google Gemini AI is unreachable right now, so this answer comes strictly from SAHAYAK’s locally cached catalog.',
  hi: '**ऑफ़लाइन स्थानीय मोड** — अभी सर्वर / Google Gemini AI उपलब्ध नहीं है, इसलिए यह उत्तर SAHAYAK के स्थानीय डेटा से दिया गया है।',
  or: '**ଅଫଲାଇନ୍ ସ୍ଥାନୀୟ ମୋଡ୍** — ବର୍ତ୍ତମାନ ସର୍ଭର / Google Gemini AI ଉପଲବ୍ଧ ନାହିଁ, ତେଣୁ ଏହି ଉତ୍ତର SAHAYAK ର ସ୍ଥାନୀୟ ଡାଟାରୁ ପ୍ରଦାନ କରାଯାଇଛି।',
};

export function runOfflineChatTurn(payload: {
  message: string;
  language: LanguageCode;
  conversation_id?: number | null;
  regenerate?: boolean;
}): {
  conversationId: number;
  userMessageId: number;
  userCreatedAt: string;
  assistantMessageId: number;
  assistantCreatedAt: string;
  text: string;
  sources: SourceReference[];
} {
  const { schemes, scholarships } = getOfflineCatalog();
  const terms = expandOfflineTerms(payload.message);

  const rankedSchemes = schemes
    .map((s) => ({
      item: s,
      score: scoreOfflineHaystack(
        `${s.name} ${s.description} ${s.category} ${s.state} ${s.department} ${s.benefits.join(' ')} ${s.eligibility.join(' ')}`,
        terms,
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.item);

  const rankedScholarships = scholarships
    .map((sch) => ({
      item: sch,
      score: scoreOfflineHaystack(
        `${sch.name} ${sch.state} ${sch.education_level} ${sch.scholarship_type} ${sch.benefits} ${sch.eligibility}`,
        terms,
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.item);

  const sources: SourceReference[] = [
    ...rankedSchemes.map((s) => ({
      item_type: 'scheme' as const,
      item_id: s.id,
      title: s.name,
      official_url: s.official_url,
      source_name: s.source_name,
      source_url: s.source_url,
      verification_status: s.verification_status,
      last_verified: s.last_verified,
    })),
    ...rankedScholarships.map((sch) => ({
      item_type: 'scholarship' as const,
      item_id: sch.id,
      title: sch.name,
      official_url: sch.official_url,
      source_name: sch.source_info,
      source_url: sch.source_url,
      verification_status: sch.verification_status,
      last_verified: sch.last_verified,
    })),
  ];

  const blocks: string[] = [OFFLINE_NOTICES[payload.language] ?? OFFLINE_NOTICES.en];
  for (const s of rankedSchemes) {
    blocks.push(
      `### ${s.name} (${s.state})\n${s.description}\n- **Benefits:** ${s.benefits.slice(0, 2).join('; ')}\n- **Eligibility:** ${s.eligibility.slice(0, 3).join('; ')}\n- **Documents:** ${s.required_documents.slice(0, 4).join(', ')}\n- **Portal:** ${s.official_url}`,
    );
  }
  for (const sch of rankedScholarships) {
    blocks.push(
      `### ${sch.name} (${sch.state} · ${sch.education_level})\n- **Benefits:** ${sch.benefits}\n- **Eligibility:** ${sch.eligibility}\n- **Deadline:** ${sch.deadline}\n- **Portal:** ${sch.official_url}`,
    );
  }
  if (rankedSchemes.length === 0 && rankedScholarships.length === 0) {
    blocks.push(
      payload.language === 'hi'
        ? 'स्थानीय डेटाबेस में इस प्रश्न का सीधा मिलान नहीं मिला। आप ऑफ़लाइन रहते हुए **12 सरकारी योजनाएं**, **10 छात्रवृत्तियाँ**, **Saved Items**, **Sahayak Garden** और **Poster Studio** का उपयोग कर सकते हैं।'
        : payload.language === 'or'
          ? 'ସ୍ଥାନୀୟ ଡାଟାବେସ୍‌ରେ ଏହି ପ୍ରଶ୍ନ ପାଇଁ ସିଧାସଳଖ ତଥ୍ୟ ମିଳିଲା ନାହିଁ। ଆପଣ ଅଫଲାଇନ୍‌ରେ **୧୨ଟି ସରକାରୀ ଯୋଜନା**, **୧୦ଟି ଛାତ୍ରବୃତ୍ତି**, **Saved Items**, **Sahayak Garden** ଏବଂ **Poster Studio** ବ୍ୟବହାର କରିପାରିବେ।'
          : 'No direct scheme or scholarship matched this query in the local offline catalog. While offline, you can still browse all **12 Government Schemes**, **10 Scholarships**, **Eligibility Checkers**, **Saved Items**, **Sahayak Garden**, and **Poster Studio**. Connect to a running backend with internet for general Gemini AI questions.',
    );
  }

  const text = blocks.join('\n\n');
  const now = new Date().toISOString();
  const convs = readJson<ConversationDetail[]>(CONVS_CACHE_KEY, []);
  let conv = payload.conversation_id
    ? convs.find((c) => c.id === payload.conversation_id)
    : undefined;

  if (!conv) {
    conv = {
      id: Date.now(),
      title: payload.message.trim().slice(0, 72) || 'Offline conversation',
      language: payload.language,
      created_at: now,
      updated_at: now,
      messages: [],
    };
    convs.unshift(conv);
  } else {
    conv.language = payload.language;
    conv.updated_at = now;
  }

  const userMsgId = Date.now();
  const assistantMsgId = userMsgId + 1;
  if (!payload.regenerate) {
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: payload.message.trim(),
      created_at: now,
    };
    conv.messages.push(userMsg);
  } else {
    const lastIdx = conv.messages.length - 1;
    if (lastIdx >= 0 && conv.messages[lastIdx].role === 'assistant') {
      conv.messages.pop();
    }
  }

  const assistantMsg: ChatMessage = {
    id: assistantMsgId,
    role: 'assistant',
    content: text,
    sources,
    created_at: now,
  };
  conv.messages.push(assistantMsg);
  writeJson(CONVS_CACHE_KEY, convs.slice(0, 30));

  return {
    conversationId: conv.id,
    userMessageId: userMsgId,
    userCreatedAt: now,
    assistantMessageId: assistantMsgId,
    assistantCreatedAt: now,
    text,
    sources,
  };
}
