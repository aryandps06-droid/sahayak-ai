export type LanguageCode = 'en' | 'hi' | 'or';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  preferred_language: LanguageCode;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface HealthStatus {
  status: string;
  database: string;
  schemes_count: number;
  scholarships_count: number;
  gemini: {
    configured: boolean;
    key_count?: number;
    model: string;
    model_supported: boolean;
    message: string;
  };
}

export type VerificationStatus =
  | 'verified'
  | 'needs_revalidation'
  | 'requires_verification';

export interface SourceReference {
  item_type: 'scheme' | 'scholarship';
  item_id: number;
  title: string;
  official_url: string;
  source_name: string;
  source_url?: string;
  verification_status: VerificationStatus;
  last_verified: string;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: SourceReference[];
  created_at: string;
}

export interface ConversationSummary {
  id: number;
  title: string;
  language: LanguageCode;
  created_at: string;
  updated_at: string;
  last_message?: string | null;
}

export interface ConversationDetail {
  id: number;
  title: string;
  language: LanguageCode;
  created_at: string;
  updated_at: string;
  messages: ChatMessage[];
}

export interface Scheme {
  id: number;
  slug: string;
  name: string;
  description: string;
  department: string;
  level: 'state' | 'central';
  state: string;
  category: string;
  age_min: number;
  age_max: number;
  occupations: string[];
  income_limit: number | null;
  student_only: boolean;
  gender_eligibility: string;
  benefits: string[];
  eligibility: string[];
  required_documents: string[];
  application_procedure: string[];
  official_url: string;
  source_name: string;
  source_url: string;
  verification_status: VerificationStatus;
  last_verified: string;
}

export interface SchemeEligibilityMatch {
  scheme: Scheme;
  status: 'likely_eligible' | 'may_qualify_verify' | 'not_matched';
  reasons: string[];
  disclaimer: string;
}

export interface Scholarship {
  id: number;
  slug: string;
  name: string;
  education_level: string;
  state: string;
  category: string;
  family_income_max: number | null;
  scholarship_type: string;
  application_status: string;
  eligibility: string;
  benefits: string;
  required_documents: string[];
  application_process: string[];
  deadline: string;
  official_url: string;
  source_info: string;
  source_url: string;
  verification_status: VerificationStatus;
  last_verified: string;
}

export interface ScholarshipMatch {
  scholarship: Scholarship;
  match_note: string;
}

export interface ScholarshipEligibilityResponse {
  matches: ScholarshipMatch[];
  disclaimer: string;
}

export interface UploadedDocument {
  id: number;
  filename: string;
  mime_type: string;
  file_size: number;
  extracted_text: string;
  summary_json?: string | null;
  created_at: string;
}

export type SavedItemType =
  | 'scheme'
  | 'scholarship'
  | 'assistant_response'
  | 'document_summary';

export interface SavedItem {
  id: number;
  item_type: SavedItemType;
  item_id: number;
  title: string;
  subtitle: string;
  content?: string | null;
  url: string;
  created_at: string;
}

export interface SearchHistoryEntry {
  id: number;
  query: string;
  section: string;
  created_at: string;
}
