from __future__ import annotations

import json
import re
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.entities import Scheme, Scholarship

MULTILINGUAL_SYNONYMS: Dict[str, Tuple[str, ...]] = {
    "odisha": ("odisha", "ओडिशा", "उड़ीसा", "ଓଡ଼ିଶା", "ଓଡିଶା", "bhubaneswar", "cuttack"),
    "central": ("central", "india", "national", "pm", "केंद्र", "भारत", "राष्ट्रीय", "କେନ୍ଦ୍ର", "ଜାତୀୟ"),
    "subhadra": ("subhadra", "सुभद्रा", "ସୁଭଦ୍ରା", "women", "महिला", "ମହିଳା"),
    "farmer": ("farmer", "kisan", "agri", "agriculture", "किसान", "कृषि", "खेती", "କୃଷକ", "ଚାଷୀ", "କୃଷି"),
    "health": ("health", "hospital", "medical", "arogya", "ayushman", "pmjay", "स्वास्थ्य", "अस्पताल", "आयुष्मान", "ସ୍ୱାସ୍ଥ୍ୟ", "ଡାକ୍ତରଖାନା", "ଚିକିତ୍ସା"),
    "pension": ("pension", "elderly", "senior", "widow", "disability", "madhu", "पेंशन", "बुजुर्ग", "विधवा", "विकलांग", "ଭତ୍ତା", "ପେନସନ", "ବିଧବା", "ବୃଦ୍ଧ"),
    "maternal": ("maternal", "pregnant", "mamata", "baby", "child", "गर्भवती", "मातृ", "ममता", "ଗର୍ଭବତୀ", "ମମତା", "ଶିଶୁ"),
    "housing": ("house", "housing", "awas", "gruha", "home", "आवास", "घर", "ମକାନ", "ଆବାସ", "ଘର"),
    "food": ("ration", "food", "grain", "nfsa", "rice", "राशन", "अनाज", "ଖାଦ୍ୟ", "ରେସନ", "ଚାଉଳ"),
    "lpg": ("gas", "lpg", "ujjwala", "cooking", "गैस", "उज्ज्वला", "ରନ୍ଧନ", "ଗ୍ୟାସ୍"),
    "business": ("loan", "mudra", "business", "enterprise", "shop", "ऋण", "व्यवसाय", "मुद्रा", "ଋଣ", "ବ୍ୟବସାୟ"),
    "btech": ("btech", "b.tech", "b tech", "engineering", "technical", "diploma", "be", "b.e", "बीटेक", "इंजीनियरिंग", "तकनीकी", "ବିଟେକ୍", "ଇଞ୍ଜିନିୟରିଂ"),
    "scholarship": ("scholarship", "student", "school", "college", "medhabruti", "post-matric", "pre-matric", "nsp", "pragati", "saksham", "छात्रवृत्ति", "छात्र", "विद्यार्थी", "स्कूल", "कॉलेज", "ଛାତ୍ରବୃତ୍ତି", "ଛାତ୍ର", "ମେଧାବୃତ୍ତି", "ସ୍କୁଲ", "କଲେଜ"),
}

ODIA_DIGITS = str.maketrans("୦୧୨୩୪୫୬୭୮୯", "0123456789")
HINDI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def _extract_income_rupees(text: str) -> Optional[int]:
    normalized = text.translate(ODIA_DIGITS).translate(HINDI_DIGITS).lower().replace(",", "")
    lakh_match = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|लाख|ଲକ୍ଷ)",
        normalized,
    )
    if lakh_match:
        return int(float(lakh_match.group(1)) * 100_000)

    rs_match = re.search(
        r"(?:rs\.?|inr|₹|income(?:\s+is|\s+below|\s+under)?)\s*(\d{4,7})",
        normalized,
    )
    if rs_match:
        return int(rs_match.group(1))
    return None


def _expand_query_terms(text: str) -> set[str]:
    lowered = text.lower()
    terms: set[str] = {
        tok.strip("?,.;:!\"'()[]{}") for tok in lowered.split() if len(tok.strip()) >= 2
    }
    for canonical, aliases in MULTILINGUAL_SYNONYMS.items():
        if any(alias in lowered for alias in aliases):
            terms.add(canonical)
            terms.update(aliases)
    return terms


def _score_text(haystack: str, terms: set[str]) -> int:
    h = haystack.lower()
    score = 0
    for term in terms:
        if len(term) >= 3 and term in h:
            score += 2 if len(term) >= 6 else 1
    return score


GOV_INTENT_KEYWORDS: Tuple[str, ...] = (
    "scheme",
    "schemes",
    "yojana",
    "scholarship",
    "scholarships",
    "subsidy",
    "pension",
    "ration",
    "nfsa",
    "onorc",
    "subhadra",
    "kalia",
    "cm-kisan",
    "pm-kisan",
    "pmkisan",
    "pmjay",
    "ayushman",
    "awas",
    "pmay",
    "ujjwala",
    "pmuy",
    "madhu babu",
    "mamata",
    "medhabruti",
    "e-medhabruti",
    "pragati",
    "saksham",
    "nmmss",
    "nsp",
    "mudra",
    "pmmy",
    "government",
    "govt",
    "sarkari",
    "welfare",
    "public service",
    "entitlement",
    "caste certificate",
    "income certificate",
    "domicile",
    "residence certificate",
    "birth certificate",
    "bpl",
    "anganwadi",
    "mo seba",
    "panchayat",
    "odisha benefit",
    "benefits available in odisha",
    "योजना",
    "छात्रवृत्ति",
    "सरकारी",
    "सुभद्रा",
    "पेंशन",
    "राशन",
    "प्रमाण पत्र",
    "किसान सम्मान",
    "ଆବାସ",
    "ଛାତ୍ରବୃତ୍ତି",
    "ଯୋଜନା",
    "ସରକାରୀ",
    "ସୁଭଦ୍ରା",
    "ଭତ୍ତା",
    "ରେସନ",
    "ପ୍ରମାଣପତ୍ର",
)

FOLLOWUP_HINTS: Tuple[str, ...] = (
    "document",
    "documents",
    "deadline",
    "last date",
    "apply",
    "portal",
    "eligible",
    "eligibility",
    "benefit",
    "it",
    "this",
    "that",
    "दस्तावेज़",
    "पात्रता",
    "आवेदन",
    "ଅନ୍ତିମ ତାରିଖ",
    "ଦଲିଲ",
    "ଆବେଦନ",
)


def _matches_intent_keyword(text: str, kw: str) -> bool:
    if kw.isascii():
        return re.search(rf"\b{re.escape(kw)}\b", text) is not None
    return kw in text


def detect_government_intent(history: List[Dict[str, str]]) -> bool:
    """
    Smart intent detection: returns True only when the current query (or an active
    short follow-up in a government-assistance thread) concerns schemes, scholarships,
    certificates, or public services. General knowledge, coding, math, writing, and
    career questions stay in General AI Mode.
    """
    user_msgs = [m["content"].strip().lower() for m in history if m.get("role") == "user" and m.get("content")]
    if not user_msgs:
        return False

    latest = user_msgs[-1]
    if any(_matches_intent_keyword(latest, kw) for kw in GOV_INTENT_KEYWORDS):
        return True

    # If the latest turn is a short follow-up referencing a previous government-focused turn
    if len(user_msgs) >= 2 and len(latest.split()) <= 16:
        prev_window = " ".join(user_msgs[-3:-1])
        if any(_matches_intent_keyword(prev_window, kw) for kw in GOV_INTENT_KEYWORDS) and any(
            _matches_intent_keyword(latest, hint) for hint in FOLLOWUP_HINTS
        ):
            return True

    return False


def build_grounded_context_and_sources(
    db: Session,
    history: List[Dict[str, str]],
) -> Tuple[str, List[Dict[str, object]], bool]:
    """
    Detects whether the query requires Specialized SAHAYAK Mode (schemes, scholarships,
    public services) or General AI Mode. In Specialized Mode, searches structured
    Scheme & Scholarship tables using parsed requirements across EN, HI, and OR.
    """
    if not detect_government_intent(history):
        return "", [], False

    recent_user_text = " ".join(
        m["content"] for m in history[-4:] if m.get("role") == "user"
    ).strip()
    if not recent_user_text:
        return "", [], False

    terms = _expand_query_terms(recent_user_text)
    parsed_income = _extract_income_rupees(recent_user_text)
    wants_btech = "btech" in terms
    wants_odisha = "odisha" in terms

    schemes = db.query(Scheme).all()
    scholarships = db.query(Scholarship).all()

    scored_schemes: List[Tuple[int, Scheme]] = []
    for s in schemes:
        if parsed_income is not None and s.income_limit is not None and parsed_income > s.income_limit:
            continue
        haystack = " ".join([
            s.name,
            s.description,
            s.department,
            s.state,
            s.level,
            s.category,
            s.benefits_json,
            s.eligibility_json,
            s.documents_json,
            "farmer" if "farmer" in s.occupations_json else "",
            "maternal" if "maternal" in s.category.lower() else "",
            "pension" if "pension" in s.category.lower() else "",
            "housing" if "housing" in s.category.lower() else "",
            "food" if "food" in s.category.lower() else "",
            "lpg" if "energy" in s.category.lower() else "",
            "health" if "health" in s.category.lower() else "",
            "business" if "credit" in s.category.lower() else "",
            "subhadra" if "subhadra" in s.slug else "",
        ])
        sc = _score_text(haystack, terms)
        if wants_odisha and s.state == "Odisha":
            sc += 2
        if sc > 0:
            scored_schemes.append((sc, s))

    scored_scholarships: List[Tuple[int, Scholarship]] = []
    for sch in scholarships:
        if parsed_income is not None and sch.family_income_max is not None and parsed_income > sch.family_income_max:
            continue
        haystack = " ".join([
            sch.name,
            sch.state,
            sch.education_level,
            sch.category,
            sch.scholarship_type,
            sch.eligibility,
            sch.benefits,
            sch.documents_json,
            "scholarship",
        ])
        sc = _score_text(haystack, terms)
        if wants_btech and ("b.tech" in sch.name.lower() or "b.tech" in sch.eligibility.lower() or "technical" in sch.scholarship_type.lower()):
            sc += 5
        if wants_odisha and sch.state == "Odisha":
            sc += 2
        if sc > 0:
            scored_scholarships.append((sc, sch))

    scored_schemes.sort(key=lambda item: (item[0], 1 if item[1].state == "Odisha" else 0), reverse=True)
    scored_scholarships.sort(key=lambda item: (item[0], 1 if item[1].state == "Odisha" else 0), reverse=True)

    best_scheme_score = scored_schemes[0][0] if scored_schemes else 0
    best_sch_score = scored_scholarships[0][0] if scored_scholarships else 0
    global_best = max(best_scheme_score, best_sch_score)

    min_relevant = max(2, int(global_best * 0.55)) if global_best >= 4 else 1
    top_schemes = [s for sc, s in scored_schemes if sc >= min_relevant][:3]
    top_scholarships = [sch for sc, sch in scored_scholarships if sc >= min_relevant][:4]

    if not top_schemes and not top_scholarships and wants_odisha:
        top_schemes = [s for s in schemes if s.state == "Odisha"][:3]
        top_scholarships = [sch for sch in scholarships if sch.state == "Odisha"][:2]

    missing_details: List[str] = []
    if not wants_odisha and "central" not in terms:
        missing_details.append("state of residence (optional, helps show state-specific schemes)")

    context_blocks: List[str] = []
    if parsed_income is not None:
        context_blocks.append(
            f"[DETECTED USER CONSTRAINT] Approximate annual family income mentioned: Rs. {parsed_income:,}. "
            "Records whose verified cap is below this amount were filtered out."
        )
    if missing_details:
        context_blocks.append(
            f"[OPTIONAL CLARIFICATION] Only if genuinely needed to narrow options, you may invite the user to optionally share: {', '.join(missing_details)}."
        )

    sources: List[Dict[str, object]] = []

    for s in top_schemes:
        benefits = json.loads(s.benefits_json)
        eligibility = json.loads(s.eligibility_json)
        docs = json.loads(s.documents_json)
        income_note = f"Rs. {s.income_limit:,}" if s.income_limit else "Verify on official portal"
        status_note = (
            "needs_revalidation (older check date — advise confirming latest rules on official portal)"
            if s.verification_status == "needs_revalidation"
            else s.verification_status
        )
        context_blocks.append(
            f"[DATABASE RECORD — SCHEME]\n"
            f"Name: {s.name}\n"
            f"Classification: {s.level.upper()} ({s.state})\n"
            f"Department: {s.department}\n"
            f"Verification Status: {status_note} | Actual Last Checked Date: {s.last_verified}\n"
            f"Indicative Income Limit: {income_note}\n"
            f"Benefits: {'; '.join(benefits)}\n"
            f"Eligibility Criteria: {'; '.join(eligibility)}\n"
            f"Required Documents: {'; '.join(docs)}\n"
            f"Official Application URL: {s.official_url}\n"
            f"Official Source URL: {s.source_url} ({s.source_name})"
        )
        sources.append(
            {
                "item_type": "scheme",
                "item_id": s.id,
                "title": s.name,
                "official_url": s.official_url,
                "source_name": s.source_name,
                "source_url": s.source_url,
                "verification_status": s.verification_status,
                "last_verified": s.last_verified,
            }
        )

    for sch in top_scholarships:
        docs = json.loads(sch.documents_json)
        income_note = (
            f"Up to Rs. {sch.family_income_max:,}/year"
            if sch.family_income_max
            else "Verify income limit on official portal"
        )
        status_note = (
            "needs_revalidation (older check date — advise confirming latest rules on official portal)"
            if sch.verification_status == "needs_revalidation"
            else sch.verification_status
        )
        context_blocks.append(
            f"[DATABASE RECORD — SCHOLARSHIP]\n"
            f"Name: {sch.name}\n"
            f"State & Education Level: {sch.state} | {sch.education_level} ({sch.scholarship_type})\n"
            f"Verification Status: {status_note} | Actual Last Checked Date: {sch.last_verified}\n"
            f"Family Income Requirement: {income_note}\n"
            f"Benefits: {sch.benefits}\n"
            f"Eligibility Criteria: {sch.eligibility}\n"
            f"Required Documents: {'; '.join(docs)}\n"
            f"Application Deadline: {sch.deadline}\n"
            f"Official Application URL: {sch.official_url}\n"
            f"Official Source URL: {sch.source_url} ({sch.source_info})"
        )
        sources.append(
            {
                "item_type": "scholarship",
                "item_id": sch.id,
                "title": sch.name,
                "official_url": sch.official_url,
                "source_name": sch.source_info,
                "source_url": sch.source_url,
                "verification_status": sch.verification_status,
                "last_verified": sch.last_verified,
            }
        )

    return "\n\n".join(context_blocks), sources, True
