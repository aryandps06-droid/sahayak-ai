from __future__ import annotations

import json
import re
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.entities import Scheme, Scholarship

_NOTICE = {
    "en": (
        "**Offline Local Database Mode** — Internet / Google Gemini AI is currently unreachable, "
        "so this response is generated strictly from SAHAYAK's local database (no cloud AI inference)."
    ),
    "hi": (
        "**ऑफ़लाइन स्थानीय डेटाबेस मोड** — अभी इंटरनेट / Google Gemini AI उपलब्ध नहीं है, "
        "इसलिए यह उत्तर सीधे SAHAYAK के स्थानीय डेटाबेस से दिया गया है।"
    ),
    "or": (
        "**ଅଫଲାଇନ୍ ସ୍ଥାନୀୟ ଡାଟାବେସ୍ ମୋଡ୍** — ବର୍ତ୍ତମାନ ଇଣ୍ଟରନେଟ୍ / Google Gemini AI ଉପଲବ୍ଧ ନାହିଁ, "
        "ତେଣୁ ଏହି ଉତ୍ତର SAHAYAK ର ସ୍ଥାନୀୟ ଡାଟାବେସ୍‌ରୁ ସିଧାସଳଖ ପ୍ରଦାନ କରାଯାଇଛି।"
    ),
}

_LABELS = {
    "en": {
        "benefits": "Benefits",
        "eligibility": "Eligibility",
        "documents": "Required Documents",
        "steps": "How to Apply",
        "deadline": "Deadline",
        "portal": "Official Portal",
        "verified": "Status",
        "no_match": (
            "I could not find a matching scheme or scholarship in the local offline database for this query.\n\n"
            "**What works 100% offline right now:**\n"
            "- Browse all **12 Government Schemes** and **10 Scholarships** in their finder tabs\n"
            "- Run **Eligibility Checks** using local criteria\n"
            "- Upload & extract text from **PDF documents** in Document Assistant\n"
            "- View **Saved Items**, **Search History**, **Sahayak Garden**, and **Poster Studio**\n\n"
            "For open-ended general questions, coding, or image/AI document explanations, reconnect to the internet."
        ),
        "doc_header": "Offline PDF Text Extraction",
        "doc_no_text": (
            "This file appears to be an image or scanned PDF without embedded selectable text. "
            "Visual OCR and AI explanation require an internet connection to reach Google Gemini."
        ),
    },
    "hi": {
        "benefits": "लाभ",
        "eligibility": "पात्रता",
        "documents": "आवश्यक दस्तावेज़",
        "steps": "आवेदन प्रक्रिया",
        "deadline": "अंतिम तिथि",
        "portal": "आधिकारिक पोर्टल",
        "verified": "सत्यापन स्थिति",
        "no_match": (
            "आपके प्रश्न से मेल खाने वाली योजना या छात्रवृत्ति स्थानीय ऑफ़लाइन डेटाबेस में नहीं मिली।\n\n"
            "**अभी ऑफ़लाइन ये सुविधाएं पूरी तरह काम कर रही हैं:**\n"
            "- सभी **12 सरकारी योजनाएं** और **10 छात्रवृत्तियाँ** खोजें और देखें\n"
            "- स्थानीय पात्रता जांच (**Eligibility Check**) चलाएं\n"
            "- **Document Assistant** में PDF का टेक्स्ट निकालें और पढ़ें\n"
            "- **Saved Items**, **Sahayak Garden** और **Poster Studio** का उपयोग करें\n\n"
            "सामान्य AI प्रश्नों या इमेज/स्कैन किए गए दस्तावेज़ विश्लेषण के लिए इंटरनेट से जुड़ें।"
        ),
        "doc_header": "ऑफ़लाइन PDF टेक्स्ट निष्कर्षण",
        "doc_no_text": (
            "यह फ़ाइल एक इमेज या स्कैन किया हुआ PDF प्रतीत होती है जिसमें सेलेक्ट करने योग्य टेक्स्ट नहीं है। "
            "विज़ुअल विश्लेषण के लिए इंटरनेट कनेक्शन आवश्यक है।"
        ),
    },
    "or": {
        "benefits": "ସୁବିଧା",
        "eligibility": "ଯୋଗ୍ୟତା",
        "documents": "ଆବଶ୍ୟକୀୟ ଦସ୍ତାବିଜ୍",
        "steps": "ଆବେଦନ ପ୍ରକ୍ରିୟା",
        "deadline": "ଶେଷ ତାରିଖ",
        "portal": "ସରକାରୀ ପୋର୍ଟାଲ୍",
        "verified": "ଯାଞ୍ଚ ସ୍ଥିତି",
        "no_match": (
            "ଏହି ପ୍ରଶ୍ନ ପାଇଁ ସ୍ଥାନୀୟ ଅଫଲାଇନ୍ ଡାଟାବେସ୍‌ରେ କୌଣସି ମେଳ ଖାଉଥିବା ଯୋଜନା କିମ୍ବା ଛାତ୍ରବୃତ୍ତି ମିଳିଲା ନାହିଁ।\n\n"
            "**ବର୍ତ୍ତମାନ ଅଫଲାଇନ୍‌ରେ କ’ଣ କାମ କରୁଛି:**\n"
            "- ସମସ୍ତ **୧୨ଟି ସରକାରୀ ଯୋଜନା** ଏବଂ **୧୦ଟି ଛାତ୍ରବୃତ୍ତି** ଖୋଜନ୍ତୁ\n"
            "- ସ୍ଥାନୀୟ ଯୋଗ୍ୟତା ଯାଞ୍ଚ (**Eligibility Check**) ବ୍ୟବହାର କରନ୍ତୁ\n"
            "- **Document Assistant** ରେ PDF ରୁ ଟେକ୍ସ୍ଟ ପଢ଼ନ୍ତୁ\n"
            "- **Saved Items**, **Sahayak Garden** ଏବଂ **Poster Studio** ବ୍ୟବହାର କରନ୍ତୁ\n\n"
            "ସାଧାରଣ AI ପ୍ରଶ୍ନ କିମ୍ବା ଇମେଜ୍ ବିଶ୍ଳେଷଣ ପାଇଁ ଇଣ୍ଟରନେଟ୍ ସଂଯୋଗ କରନ୍ତୁ।"
        ),
        "doc_header": "ଅଫଲାଇନ୍ PDF ଟେକ୍ସ୍ଟ ନିଷ୍କାସନ",
        "doc_no_text": (
            "ଏହି ଫାଇଲ୍‌ଟି ଏକ ଇମେଜ୍ କିମ୍ବା ସ୍କାନ୍ ହୋଇଥିବା PDF ପରି ଦେଖାଯାଉଛି। "
            "ଇମେଜ୍ ପଠନ ଏବଂ AI ବୁଝାମଣା ପାଇଁ ଇଣ୍ଟରନେଟ୍ ଆବଶ୍ୟକ।"
        ),
    },
}


def build_offline_chat_reply(
    db: Session,
    query: str,
    language: str,
    sources: List[Dict[str, object]],
) -> str:
    """Formats a grounded offline reply from local SQLite Scheme & Scholarship rows."""
    lang = language if language in _LABELS else "en"
    lbl = _LABELS[lang]
    notice = _NOTICE[lang]

    scheme_ids = [int(s["item_id"]) for s in sources if s.get("item_type") == "scheme" and s.get("item_id")]
    sch_ids = [int(s["item_id"]) for s in sources if s.get("item_type") == "scholarship" and s.get("item_id")]

    schemes: List[Scheme] = (
        db.query(Scheme).filter(Scheme.id.in_(scheme_ids)).all() if scheme_ids else []
    )
    scholarships: List[Scholarship] = (
        db.query(Scholarship).filter(Scholarship.id.in_(sch_ids)).all() if sch_ids else []
    )

    if not schemes and not scholarships:
        q = query.strip().lower()
        if q:
            tokens = [tok for tok in re.split(r"\W+", q) if len(tok) >= 3]
            if tokens:
                all_schemes = db.query(Scheme).all()
                all_scholarships = db.query(Scholarship).all()
                schemes = [
                    s for s in all_schemes
                    if any(tok in f"{s.name} {s.description} {s.category} {s.state}".lower() for tok in tokens)
                ][:3]
                scholarships = [
                    sch for sch in all_scholarships
                    if any(tok in f"{sch.name} {sch.eligibility} {sch.benefits} {sch.state}".lower() for tok in tokens)
                ][:3]

    if not schemes and not scholarships:
        return f"{notice}\n\n{lbl['no_match']}"

    blocks: List[str] = [notice]

    for s in schemes[:3]:
        benefits = json.loads(s.benefits_json)
        eligibility = json.loads(s.eligibility_json)
        docs = json.loads(s.documents_json)
        steps = json.loads(s.procedure_json)
        blocks.append(
            f"### {s.name} ({s.state} · {s.level.title()})\n"
            f"{s.description}\n\n"
            f"- **{lbl['benefits']}:** {'; '.join(benefits[:2])}\n"
            f"- **{lbl['eligibility']}:** {'; '.join(eligibility[:3])}\n"
            f"- **{lbl['documents']}:** {', '.join(docs[:4])}\n"
            f"- **{lbl['steps']}:** {steps[0] if steps else 'Check official portal'}\n"
            f"- **{lbl['verified']}:** `{s.verification_status}` (checked `{s.last_verified}`) · "
            f"**{lbl['portal']}:** {s.official_url}"
        )

    for sch in scholarships[:3]:
        docs = json.loads(sch.documents_json)
        income_txt = f"Rs. {sch.family_income_max:,}/year" if sch.family_income_max else "Verify on portal"
        blocks.append(
            f"### {sch.name} ({sch.state} · {sch.education_level})\n"
            f"- **{lbl['benefits']}:** {sch.benefits}\n"
            f"- **{lbl['eligibility']}:** {sch.eligibility} (Income cap: {income_txt})\n"
            f"- **{lbl['documents']}:** {', '.join(docs[:4])}\n"
            f"- **{lbl['deadline']}:** {sch.deadline}\n"
            f"- **{lbl['verified']}:** `{sch.verification_status}` (checked `{sch.last_verified}`) · "
            f"**{lbl['portal']}:** {sch.official_url}"
        )

    return "\n\n".join(blocks)


def build_offline_document_reply(
    filename: str,
    extracted_text: str,
    language: str,
    question: Optional[str] = None,
    page_count: Optional[int] = None,
) -> str:
    """Provides offline local-only PDF text excerpts when Gemini is unreachable."""
    lang = language if language in _LABELS else "en"
    lbl = _LABELS[lang]
    notice = _NOTICE[lang]
    text = (extracted_text or "").strip()

    if not text:
        return f"{notice}\n\n### {lbl['doc_header']}: {filename}\n{lbl['doc_no_text']}"

    page_note = f" ({page_count} page(s))" if page_count else ""
    if question:
        q = question.strip()
        page_match = re.search(r"page\s*(\d+)", q, flags=re.IGNORECASE)
        if page_match:
            target = f"--- Page {page_match.group(1)} ---"
            idx = text.find(target)
            if idx != -1:
                next_idx = text.find("--- Page ", idx + len(target))
                snippet = text[idx : (next_idx if next_idx != -1 else idx + 2200)].strip()
                return f"{notice}\n\n### {filename}{page_note}\n{snippet}"

        terms = [tok for tok in re.split(r"\W+", q.lower()) if len(tok) >= 3]
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        matched = [line for line in lines if any(t in line.lower() for t in terms)][:12]
        if matched:
            excerpt = "\n".join(f"- {m}" for m in matched)
            return f"{notice}\n\n### {lbl['doc_header']} ({filename}{page_note})\n{excerpt}"

    preview = text[:2400]
    suffix = "\n\n...(truncated offline preview)" if len(text) > 2400 else ""
    return f"{notice}\n\n### {lbl['doc_header']}: {filename}{page_note}\n{preview}{suffix}"
