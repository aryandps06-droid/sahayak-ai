from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Header, HTTPException, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session

from app.config import settings
from app.database.session import SessionLocal, get_db
from app.models.entities import (
    Conversation,
    Message,
    SavedItem,
    Scheme,
    Scholarship,
    SearchHistory,
    UploadedDocument,
    User,
)
from app.schemas.api import (
    AuthLoginRequest,
    AuthRegisterRequest,
    AuthResponse,
    ChatRequest,
    ChatResponse,
    ConversationDetailOut,
    ConversationSummaryOut,
    CreateConversationRequest,
    DocumentAnalyzeRequest,
    DocumentAnalyzeResponse,
    DocumentOut,
    MessageOut,
    SavedItemOut,
    SaveItemRequest,
    SchemeEligibilityMatch,
    SchemeEligibilityRequest,
    SchemeOut,
    ScholarshipEligibilityRequest,
    ScholarshipEligibilityResponse,
    ScholarshipMatch,
    ScholarshipOut,
    SearchHistoryOut,
    SearchHistoryRequest,
    SourceReferenceOut,
    UserProfileOut,
)
from app.services.document_service import remove_stored_file, store_validated_upload
from app.services.gemini_service import (
    GeminiOfflineError,
    analyze_document_with_gemini,
    generate_chat_reply,
    stream_chat_reply,
    validate_configured_model_live,
)
from app.services.offline_service import (
    build_offline_chat_reply,
    build_offline_document_reply,
)
from app.services.grounding_service import build_grounded_context_and_sources
from app.services.security import (
    CallerIdentity,
    create_access_token,
    hash_password,
    rate_limiter,
    resolve_identity,
    verify_password,
)

logger = logging.getLogger("sahayak.api")
router = APIRouter(prefix="/api")


def get_caller(
    db: Session = Depends(get_db),
    authorization: Optional[str] = Header(default=None),
    x_guest_session: Optional[str] = Header(default=None),
) -> CallerIdentity:
    return resolve_identity(db, authorization=authorization, x_guest_session=x_guest_session)


def _owner_filter(model, caller: CallerIdentity):
    if caller.user_id is not None:
        return model.user_id == caller.user_id
    return (model.user_id.is_(None)) & (model.guest_session_id == caller.guest_session_id)


def _scheme_to_out(s: Scheme) -> SchemeOut:
    return SchemeOut(
        id=s.id,
        slug=s.slug,
        name=s.name,
        description=s.description,
        department=s.department,
        level=s.level,
        state=s.state,
        category=s.category,
        age_min=s.age_min,
        age_max=s.age_max,
        occupations=json.loads(s.occupations_json),
        income_limit=s.income_limit,
        student_only=s.student_only,
        gender_eligibility=s.gender_eligibility,
        benefits=json.loads(s.benefits_json),
        eligibility=json.loads(s.eligibility_json),
        required_documents=json.loads(s.documents_json),
        application_procedure=json.loads(s.procedure_json),
        official_url=s.official_url,
        source_name=s.source_name,
        source_url=s.source_url,
        verification_status=s.verification_status,
        last_verified=s.last_verified,
    )


def _scholarship_to_out(s: Scholarship) -> ScholarshipOut:
    return ScholarshipOut(
        id=s.id,
        slug=s.slug,
        name=s.name,
        education_level=s.education_level,
        state=s.state,
        category=s.category,
        family_income_max=s.family_income_max,
        scholarship_type=s.scholarship_type,
        application_status=s.application_status,
        eligibility=s.eligibility,
        benefits=s.benefits,
        required_documents=json.loads(s.documents_json),
        application_process=json.loads(s.application_process_json),
        deadline=s.deadline,
        official_url=s.official_url,
        source_info=s.source_info,
        source_url=s.source_url,
        verification_status=s.verification_status,
        last_verified=s.last_verified,
    )


def _parse_sources(raw: Optional[str]) -> List[SourceReferenceOut]:
    if not raw:
        return []
    try:
        items = json.loads(raw)
        return [SourceReferenceOut(**item) for item in items]
    except Exception:
        return []


def _message_to_out(m: Message) -> MessageOut:
    return MessageOut(
        id=m.id,
        role=m.role,
        content=m.content,
        sources=_parse_sources(m.sources_json),
        created_at=m.created_at,
    )


@router.get("/health")
async def health_check(db: Session = Depends(get_db)):
    gemini_status = await validate_configured_model_live()
    scheme_count = db.query(Scheme).count()
    scholarship_count = db.query(Scholarship).count()
    return {
        "status": "ok",
        "database": "connected",
        "schemes_count": scheme_count,
        "scholarships_count": scholarship_count,
        "gemini": gemini_status,
    }


# ---------------------------------------------------------------------------
# Optional Authentication
# ---------------------------------------------------------------------------


@router.post("/auth/register", response_model=AuthResponse)
def register(payload: AuthRegisterRequest, request: Request, db: Session = Depends(get_db)):
    rate_limiter.check(request, bucket="auth")
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponse(
        token=token,
        user=UserProfileOut(
            id=user.id,
            name=user.name,
            email=user.email,
            preferred_language=user.preferred_language,
        ),
    )


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: AuthLoginRequest, request: Request, db: Session = Depends(get_db)):
    rate_limiter.check(request, bucket="auth")
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(user.id, user.email)
    return AuthResponse(
        token=token,
        user=UserProfileOut(
            id=user.id,
            name=user.name,
            email=user.email,
            preferred_language=user.preferred_language,
        ),
    )


@router.get("/auth/me", response_model=Optional[UserProfileOut])
def get_me(caller: CallerIdentity = Depends(get_caller)):
    if not caller.user:
        return None
    return UserProfileOut(
        id=caller.user.id,
        name=caller.user.name,
        email=caller.user.email,
        preferred_language=caller.user.preferred_language,
    )


# ---------------------------------------------------------------------------
# AI Chat & Conversations
# ---------------------------------------------------------------------------


def _prepare_conversation_for_chat(
    db: Session,
    caller: CallerIdentity,
    payload: ChatRequest,
) -> tuple[Conversation, Message, List[dict], bool]:
    conv: Optional[Conversation] = None
    auto_created = False
    if payload.conversation_id is not None:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == payload.conversation_id, _owner_filter(Conversation, caller))
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        conv.language = payload.language
        if conv.title == "New conversation" and not conv.messages:
            first_line = payload.message.strip().splitlines()[0][:72]
            if first_line:
                conv.title = first_line
    else:
        auto_created = True
        title = payload.message.strip().splitlines()[0][:72]
        conv = Conversation(
            user_id=caller.user_id,
            guest_session_id=None if caller.user_id is not None else caller.guest_session_id,
            title=title or "New conversation",
            language=payload.language,
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

    if payload.regenerate:
        last_assistant = (
            db.query(Message)
            .filter(Message.conversation_id == conv.id, Message.role == "assistant")
            .order_by(desc(Message.id))
            .first()
        )
        if last_assistant:
            db.delete(last_assistant)
            db.commit()
        user_msg = (
            db.query(Message)
            .filter(Message.conversation_id == conv.id, Message.role == "user")
            .order_by(desc(Message.id))
            .first()
        )
        if not user_msg:
            user_msg = Message(
                conversation_id=conv.id, role="user", content=payload.message.strip()
            )
            db.add(user_msg)
            db.commit()
            db.refresh(user_msg)
    else:
        user_msg = Message(
            conversation_id=conv.id, role="user", content=payload.message.strip()
        )
        db.add(user_msg)
        conv.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(user_msg)

    history_rows = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.id.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in history_rows]
    return conv, user_msg, history, auto_created


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rate_limiter.check(request, bucket="chat")
    conv, user_msg, history, auto_created = _prepare_conversation_for_chat(db, caller, payload)
    grounded, sources, is_gov_intent = build_grounded_context_and_sources(db, history)

    try:
        reply_text, model_used = await generate_chat_reply(
            history=history,
            language=payload.language,
            grounded_context=grounded,
            is_gov_intent=is_gov_intent,
        )
    except GeminiOfflineError:
        reply_text = build_offline_chat_reply(
            db=db,
            query=payload.message,
            language=payload.language,
            sources=sources,
        )
        model_used = "offline-local-db"
    except HTTPException:
        if auto_created and len(history) == 1 and not payload.regenerate:
            db.delete(conv)
            db.commit()
        raise

    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=reply_text,
        sources_json=json.dumps(sources) if sources else None,
    )
    db.add(assistant_msg)
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(assistant_msg)

    return ChatResponse(
        conversation_id=conv.id,
        user_message=_message_to_out(user_msg),
        assistant_message=_message_to_out(assistant_msg),
        model=model_used,
    )


@router.post("/chat/stream")
async def chat_stream(
    payload: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rate_limiter.check(request, bucket="chat")
    conv, user_msg, history, auto_created = _prepare_conversation_for_chat(db, caller, payload)
    grounded, sources, is_gov_intent = build_grounded_context_and_sources(db, history)
    conv_id = conv.id
    user_msg_id = user_msg.id
    user_msg_created = user_msg.created_at.isoformat()
    sources_json_str = json.dumps(sources) if sources else None

    async def event_generator():
        accumulated: List[str] = []
        had_error = False
        yield (
            f"data: {json.dumps({'type': 'meta', 'conversation_id': conv_id, 'user_message_id': user_msg_id, 'user_created_at': user_msg_created, 'model': settings.gemini_model, 'sources': sources})}\n\n"
        )
        try:
            async for sse_line in stream_chat_reply(
                history=history,
                language=payload.language,
                grounded_context=grounded,
                is_gov_intent=is_gov_intent,
            ):
                if sse_line.startswith("data: "):
                    try:
                        parsed = json.loads(sse_line[6:].strip())
                        if parsed.get("type") == "chunk":
                            accumulated.append(parsed.get("text", ""))
                        elif parsed.get("type") == "error":
                            had_error = True
                    except json.JSONDecodeError:
                        pass
                yield sse_line
        except GeminiOfflineError:
            with SessionLocal() as offline_db:
                offline_reply = build_offline_chat_reply(
                    db=offline_db,
                    query=payload.message,
                    language=payload.language,
                    sources=sources,
                )
            accumulated = [offline_reply]
            yield f"data: {json.dumps({'type': 'chunk', 'text': offline_reply})}\n\n"
        except HTTPException as exc:
            had_error = True
            yield f"data: {json.dumps({'type': 'error', 'error': exc.detail})}\n\n"
        except Exception:
            had_error = True
            logger.exception("Unexpected error while streaming chat response")
            yield f"data: {json.dumps({'type': 'error', 'error': 'Unable to reach Gemini right now. Please try again.'})}\n\n"

        full_reply = "".join(accumulated).strip()
        with SessionLocal() as write_db:
            conv_row = write_db.query(Conversation).filter(Conversation.id == conv_id).first()
            if full_reply and not had_error and conv_row:
                assistant_msg = Message(
                    conversation_id=conv_id,
                    role="assistant",
                    content=full_reply,
                    sources_json=sources_json_str,
                )
                write_db.add(assistant_msg)
                conv_row.updated_at = datetime.now(timezone.utc)
                write_db.commit()
                write_db.refresh(assistant_msg)
                yield (
                    f"data: {json.dumps({'type': 'done', 'assistant_message_id': assistant_msg.id, 'created_at': assistant_msg.created_at.isoformat(), 'sources': sources})}\n\n"
                )
            elif had_error and auto_created and conv_row and len(history) == 1 and not payload.regenerate:
                write_db.delete(conv_row)
                write_db.commit()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/conversations", response_model=ConversationSummaryOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: CreateConversationRequest,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    title = (payload.title or "").strip()[:200] or "New conversation"
    conv = Conversation(
        user_id=caller.user_id,
        guest_session_id=None if caller.user_id is not None else caller.guest_session_id,
        title=title,
        language=payload.language,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ConversationSummaryOut(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        last_message=None,
    )


@router.get("/conversations", response_model=List[ConversationSummaryOut])
def list_conversations(
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rows = (
        db.query(Conversation)
        .filter(_owner_filter(Conversation, caller))
        .order_by(desc(Conversation.updated_at))
        .limit(40)
        .all()
    )
    out: List[ConversationSummaryOut] = []
    for c in rows:
        last_msg = c.messages[-1].content[:120] if c.messages else None
        out.append(
            ConversationSummaryOut(
                id=c.id,
                title=c.title,
                language=c.language,
                created_at=c.created_at,
                updated_at=c.updated_at,
                last_message=last_msg,
            )
        )
    return out


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailOut)
def get_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, _owner_filter(Conversation, caller))
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return ConversationDetailOut(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=[_message_to_out(m) for m in conv.messages],
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, _owner_filter(Conversation, caller))
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msg_ids = [m.id for m in conv.messages]
    if msg_ids:
        (
            db.query(SavedItem)
            .filter(
                _owner_filter(SavedItem, caller),
                SavedItem.item_type == "assistant_response",
                SavedItem.item_id.in_(msg_ids),
            )
            .delete(synchronize_session=False)
        )
    db.delete(conv)
    db.commit()
    return {"deleted": True, "id": conversation_id}


# ---------------------------------------------------------------------------
# Government Schemes
# ---------------------------------------------------------------------------


@router.get("/schemes", response_model=List[SchemeOut])
def list_schemes(
    q: Optional[str] = None,
    state: Optional[str] = None,
    level: Optional[str] = None,
    category: Optional[str] = None,
    occupation: Optional[str] = None,
    student_only: Optional[bool] = None,
    gender: Optional[str] = None,
    age: Optional[int] = None,
    max_income: Optional[int] = None,
    family_income: Optional[int] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Scheme)

    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Scheme.name.ilike(like),
                Scheme.description.ilike(like),
                Scheme.department.ilike(like),
                Scheme.category.ilike(like),
            )
        )
    if state and state.lower() != "all":
        query = query.filter(or_(Scheme.state.ilike(state), Scheme.state == "All India"))
    if level and level.lower() != "all":
        query = query.filter(Scheme.level == level.lower())
    if category and category.lower() != "all":
        query = query.filter(Scheme.category.ilike(f"%{category}%"))
    if student_only is True:
        query = query.filter(Scheme.student_only.is_(True))
    if gender and gender.lower() not in ("all", "prefer_not_to_say"):
        query = query.filter(
            or_(Scheme.gender_eligibility == "all", Scheme.gender_eligibility == gender.lower())
        )
    if age is not None:
        query = query.filter(Scheme.age_min <= age, Scheme.age_max >= age)

    rows = query.order_by(Scheme.level.desc(), Scheme.id.asc()).all()

    income_value = family_income if family_income is not None else max_income
    results: List[SchemeOut] = []
    for s in rows:
        occupations = json.loads(s.occupations_json)
        if occupation and occupation.lower() != "any":
            if "any" not in occupations and occupation.lower() not in occupations:
                continue
        if income_value is not None and s.income_limit is not None and income_value > s.income_limit:
            continue
        results.append(_scheme_to_out(s))
    return results


@router.get("/schemes/{scheme_id}", response_model=SchemeOut)
def get_scheme(scheme_id: int, db: Session = Depends(get_db)):
    s = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    return _scheme_to_out(s)


@router.post("/schemes/check-eligibility", response_model=List[SchemeEligibilityMatch])
def check_scheme_eligibility(
    payload: SchemeEligibilityRequest,
    db: Session = Depends(get_db),
):
    query = db.query(Scheme)
    if payload.scheme_id is not None:
        query = query.filter(Scheme.id == payload.scheme_id)

    schemes = query.order_by(Scheme.level.desc(), Scheme.id.asc()).all()
    if payload.scheme_id is not None and not schemes:
        raise HTTPException(status_code=404, detail="Scheme not found.")

    disclaimer = (
        "Preliminary informational match only. Final eligibility and approval decisions "
        "always belong to the relevant government department."
    )
    matches: List[SchemeEligibilityMatch] = []

    for s in schemes:
        reasons: List[str] = []
        failed = False

        if s.state != "All India" and payload.state.lower() != "all" and s.state.lower() != payload.state.lower():
            failed = True
            reasons.append(f"Restricted to {s.state} residents.")
        else:
            reasons.append(f"Geographic coverage matches ({s.state}).")

        if payload.age < s.age_min or payload.age > s.age_max:
            failed = True
            reasons.append(f"Requires age between {s.age_min} and {s.age_max} years.")
        else:
            reasons.append(f"Age {payload.age} falls within {s.age_min}–{s.age_max} range.")

        if s.gender_eligibility != "all" and payload.gender != "prefer_not_to_say":
            if payload.gender.lower() != s.gender_eligibility:
                failed = True
                reasons.append(f"Specifically targeted for {s.gender_eligibility} applicants.")

        if payload.annual_income is not None and s.income_limit is not None:
            if payload.annual_income > s.income_limit:
                failed = True
                reasons.append(f"Household income exceeds indicative cap of Rs. {s.income_limit:,}.")
            else:
                reasons.append(f"Income within indicative Rs. {s.income_limit:,} threshold.")

        occupations = json.loads(s.occupations_json)
        if payload.occupation != "any" and "any" not in occupations:
            if payload.occupation.lower() not in occupations:
                failed = True
                reasons.append(f"Intended for {', '.join(occupations)} applicants.")

        if s.student_only and not payload.is_student:
            failed = True
            reasons.append("Requires active student enrollment.")

        if failed:
            status_label = "not_matched"
        elif s.verification_status != "verified" or s.income_limit is None:
            status_label = "may_qualify_verify"
        else:
            status_label = "likely_eligible"

        if payload.scheme_id is not None or status_label != "not_matched":
            matches.append(
                SchemeEligibilityMatch(
                    scheme=_scheme_to_out(s),
                    status=status_label,
                    reasons=reasons,
                    disclaimer=disclaimer,
                )
            )

    return matches


# ---------------------------------------------------------------------------
# Scholarships
# ---------------------------------------------------------------------------


@router.get("/scholarships", response_model=List[ScholarshipOut])
def list_scholarships(
    q: Optional[str] = None,
    education_level: Optional[str] = None,
    state: Optional[str] = None,
    category: Optional[str] = None,
    max_income: Optional[int] = None,
    family_income: Optional[int] = None,
    scholarship_type: Optional[str] = None,
    application_status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Scholarship)

    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Scholarship.name.ilike(like),
                Scholarship.eligibility.ilike(like),
                Scholarship.benefits.ilike(like),
                Scholarship.scholarship_type.ilike(like),
                Scholarship.education_level.ilike(like),
                Scholarship.source_info.ilike(like),
            )
        )
    if education_level and education_level.lower() != "all":
        lvl = education_level.lower()
        if lvl in ("btech", "b.tech", "engineering", "technical"):
            query = query.filter(
                or_(
                    Scholarship.name.ilike("%B.Tech%"),
                    Scholarship.eligibility.ilike("%B.Tech%"),
                    Scholarship.scholarship_type.ilike("%Technical%"),
                )
            )
        else:
            query = query.filter(Scholarship.education_level.ilike(education_level))
    if state and state.lower() != "all":
        query = query.filter(or_(Scholarship.state.ilike(state), Scholarship.state == "All India"))
    if category and category.lower() != "all":
        query = query.filter(
            or_(Scholarship.category.ilike(f"%{category}%"), Scholarship.category == "All Categories")
        )
    if scholarship_type and scholarship_type.lower() != "all":
        query = query.filter(Scholarship.scholarship_type.ilike(f"%{scholarship_type}%"))
    if application_status and application_status.lower() != "all":
        query = query.filter(Scholarship.application_status.ilike(f"%{application_status}%"))

    rows = query.order_by(Scholarship.state.desc(), Scholarship.id.asc()).all()

    income_value = family_income if family_income is not None else max_income
    out: List[ScholarshipOut] = []
    for s in rows:
        if income_value is not None and s.family_income_max is not None and income_value > s.family_income_max:
            continue
        out.append(_scholarship_to_out(s))
    return out


@router.get("/scholarships/{scholarship_id}", response_model=ScholarshipOut)
def get_scholarship(scholarship_id: int, db: Session = Depends(get_db)):
    s = db.query(Scholarship).filter(Scholarship.id == scholarship_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Scholarship not found.")
    return _scholarship_to_out(s)


@router.post("/scholarships/check-eligibility", response_model=ScholarshipEligibilityResponse)
def check_scholarship_eligibility(
    payload: ScholarshipEligibilityRequest,
    db: Session = Depends(get_db),
):
    rows = db.query(Scholarship).order_by(Scholarship.state.desc(), Scholarship.id.asc()).all()
    matches: List[ScholarshipMatch] = []

    for s in rows:
        if payload.state.lower() != "all" and s.state != "All India" and s.state.lower() != payload.state.lower():
            continue
        lvl = payload.education_level.lower()
        if lvl != "all":
            if lvl in ("btech", "b.tech", "engineering", "technical"):
                if (
                    "b.tech" not in s.name.lower()
                    and "b.tech" not in s.eligibility.lower()
                    and "technical" not in s.scholarship_type.lower()
                ):
                    continue
            elif s.education_level.lower() != lvl:
                continue
        if (
            payload.family_income is not None
            and s.family_income_max is not None
            and payload.family_income > s.family_income_max
        ):
            continue
        if (
            payload.category.lower() != "all"
            and s.category != "All Categories"
            and payload.category.lower() not in s.category.lower()
        ):
            continue

        note = f"Matches {s.education_level} level in {s.state}"
        if s.family_income_max:
            note += f" (indicative income cap Rs. {s.family_income_max:,})"
        matches.append(ScholarshipMatch(scholarship=_scholarship_to_out(s), match_note=note))

    return ScholarshipEligibilityResponse(
        matches=matches,
        disclaimer=(
            "This matching is preliminary based on your questionnaire inputs and does not "
            "guarantee approval. Always verify exact cut-offs and deadlines on the official portal."
        ),
    )


# ---------------------------------------------------------------------------
# Document Assistant
# ---------------------------------------------------------------------------


@router.post("/documents/upload", response_model=DocumentOut)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rate_limiter.check(request, bucket="upload")
    display_name, mime_type, size, extracted_text, storage_path, pdf_info = await store_validated_upload(file)

    mode = "image"
    page_count = 1
    has_scanned = True
    if pdf_info is not None:
        page_count = pdf_info.page_count
        has_scanned = pdf_info.has_scanned_pages
        mode = "scanned_pdf" if pdf_info.has_scanned_pages else "text_pdf"

    initial_summary = json.dumps({
        "analysis": None,
        "language": "en",
        "meta": {
            "page_count": page_count,
            "has_scanned_pages": has_scanned,
            "mode": mode,
        },
        "qa": [],
    })

    doc = UploadedDocument(
        user_id=caller.user_id,
        guest_session_id=None if caller.user_id is not None else caller.guest_session_id,
        filename=display_name,
        mime_type=mime_type,
        file_size=size,
        extracted_text=extracted_text,
        summary_json=initial_summary,
        storage_path=storage_path,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    return DocumentOut(
        id=doc.id,
        filename=doc.filename,
        mime_type=doc.mime_type,
        file_size=doc.file_size,
        extracted_text=doc.extracted_text,
        summary_json=doc.summary_json,
        created_at=doc.created_at,
    )


@router.get("/documents", response_model=List[DocumentOut])
def list_documents(
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rows = (
        db.query(UploadedDocument)
        .filter(_owner_filter(UploadedDocument, caller))
        .order_by(desc(UploadedDocument.created_at))
        .limit(30)
        .all()
    )
    return [
        DocumentOut(
            id=d.id,
            filename=d.filename,
            mime_type=d.mime_type,
            file_size=d.file_size,
            extracted_text=d.extracted_text,
            summary_json=d.summary_json,
            created_at=d.created_at,
        )
        for d in rows
    ]


@router.post("/documents/analyze", response_model=DocumentAnalyzeResponse)
async def analyze_document(
    payload: DocumentAnalyzeRequest,
    request: Request,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rate_limiter.check(request, bucket="chat")
    doc = (
        db.query(UploadedDocument)
        .filter(UploadedDocument.id == payload.document_id, _owner_filter(UploadedDocument, caller))
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    summary_data: dict = {"analysis": None, "language": payload.language, "meta": {}, "qa": []}
    if doc.summary_json:
        try:
            loaded = json.loads(doc.summary_json)
            if isinstance(loaded, dict):
                summary_data.update(loaded)
        except Exception:
            pass

    existing_qa = summary_data.get("qa") if isinstance(summary_data.get("qa"), list) else []
    meta_info = summary_data.get("meta") if isinstance(summary_data.get("meta"), dict) else {}

    try:
        analysis_text, model_used = await analyze_document_with_gemini(
            filename=doc.filename,
            mime_type=doc.mime_type,
            storage_path=doc.storage_path,
            extracted_text=doc.extracted_text,
            language=payload.language,
            question=payload.question,
            qa_history=existing_qa if payload.question else None,
            prior_analysis=summary_data.get("analysis") if payload.question else None,
            page_count=meta_info.get("page_count"),
        )
    except GeminiOfflineError:
        analysis_text = build_offline_document_reply(
            filename=doc.filename,
            extracted_text=doc.extracted_text,
            language=payload.language,
            question=payload.question,
            page_count=meta_info.get("page_count"),
        )
        model_used = "offline-local-pdf"

    if payload.question and payload.question.strip():
        existing_qa.append({
            "question": payload.question.strip(),
            "answer": analysis_text,
            "language": payload.language,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        summary_data["qa"] = existing_qa
    else:
        summary_data["analysis"] = analysis_text
        summary_data["language"] = payload.language

    doc.summary_json = json.dumps(summary_data)
    db.commit()

    return DocumentAnalyzeResponse(
        document_id=doc.id,
        analysis=analysis_text,
        model=model_used,
    )


@router.delete("/documents/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    doc = (
        db.query(UploadedDocument)
        .filter(UploadedDocument.id == document_id, _owner_filter(UploadedDocument, caller))
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    (
        db.query(SavedItem)
        .filter(
            _owner_filter(SavedItem, caller),
            SavedItem.item_type == "document_summary",
            SavedItem.item_id == document_id,
        )
        .delete(synchronize_session=False)
    )
    remove_stored_file(doc.storage_path)
    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": document_id}


# ---------------------------------------------------------------------------
# Saved Items & Search History
# ---------------------------------------------------------------------------


def _resolve_saved_target(
    db: Session,
    caller: CallerIdentity,
    item_type: str,
    item_id: int,
) -> Optional[tuple[str, str, Optional[str], str]]:
    """Resolves authoritative (title, subtitle, content, url) for any saveable entity owned/visible to caller."""
    if item_type == "scheme":
        s = db.query(Scheme).filter(Scheme.id == item_id).first()
        return (s.name, f"{s.state} • {s.category}", s.description, s.official_url) if s else None
    if item_type == "scholarship":
        sch = db.query(Scholarship).filter(Scholarship.id == item_id).first()
        return (sch.name, f"{sch.state} • {sch.education_level}", sch.benefits, sch.official_url) if sch else None
    if item_type == "assistant_response":
        msg = (
            db.query(Message)
            .join(Conversation, Message.conversation_id == Conversation.id)
            .filter(
                Message.id == item_id,
                Message.role == "assistant",
                _owner_filter(Conversation, caller),
            )
            .first()
        )
        if not msg:
            return None
        conv = msg.conversation
        first_line = (conv.title or msg.content.splitlines()[0] or "AI Response").strip()[:120]
        return (
            first_line,
            f"AI Assistant • {conv.language.upper()}",
            msg.content[:8000],
            f"/app/assistant?cid={conv.id}",
        )
    if item_type == "document_summary":
        doc = (
            db.query(UploadedDocument)
            .filter(UploadedDocument.id == item_id, _owner_filter(UploadedDocument, caller))
            .first()
        )
        if not doc:
            return None
        analysis_text = ""
        mode_label = "Document"
        if doc.summary_json:
            try:
                parsed = json.loads(doc.summary_json)
                analysis_text = str(parsed.get("analysis") or "").strip()
                mode = str((parsed.get("meta") or {}).get("mode") or "")
                mode_label = {
                    "text_pdf": "Text PDF",
                    "scanned_pdf": "Scanned PDF",
                    "image": "Image",
                }.get(mode, "Document")
            except Exception:
                pass
        snippet = analysis_text or doc.extracted_text[:2000]
        if not snippet:
            return None
        return (
            doc.filename,
            f"Document Summary • {mode_label}",
            snippet[:8000],
            f"/app/documents?doc={doc.id}",
        )
    return None


@router.get("/saved", response_model=List[SavedItemOut])
def list_saved_items(
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rows = (
        db.query(SavedItem)
        .filter(_owner_filter(SavedItem, caller))
        .order_by(desc(SavedItem.created_at))
        .all()
    )
    out: List[SavedItemOut] = []
    for row in rows:
        resolved = _resolve_saved_target(db, caller, row.item_type, row.item_id)
        if resolved:
            title, subtitle, content, url = resolved
            out.append(
                SavedItemOut(
                    id=row.id,
                    item_type=row.item_type,
                    item_id=row.item_id,
                    title=row.title or title,
                    subtitle=row.subtitle or subtitle,
                    content=row.content or content,
                    url=row.url or url,
                    created_at=row.created_at,
                )
            )
    return out


@router.post("/saved", response_model=SavedItemOut)
def save_item(
    payload: SaveItemRequest,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    resolved = _resolve_saved_target(db, caller, payload.item_type, payload.item_id)
    if not resolved:
        raise HTTPException(status_code=404, detail=f"Requested {payload.item_type} was not found.")
    default_title, default_subtitle, default_content, url = resolved
    title = (payload.title or default_title).strip()[:260] or default_title
    subtitle = (payload.subtitle or default_subtitle).strip()[:300] or default_subtitle
    content = (payload.content or default_content or "").strip()[:12000] or default_content

    existing = (
        db.query(SavedItem)
        .filter(
            _owner_filter(SavedItem, caller),
            SavedItem.item_type == payload.item_type,
            SavedItem.item_id == payload.item_id,
        )
        .first()
    )
    if existing:
        return SavedItemOut(
            id=existing.id,
            item_type=existing.item_type,
            item_id=existing.item_id,
            title=existing.title or title,
            subtitle=existing.subtitle or subtitle,
            content=existing.content or content,
            url=existing.url or url,
            created_at=existing.created_at,
        )

    item = SavedItem(
        user_id=caller.user_id,
        guest_session_id=None if caller.user_id is not None else caller.guest_session_id,
        item_type=payload.item_type,
        item_id=payload.item_id,
        title=title,
        subtitle=subtitle,
        content=content,
        url=url,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return SavedItemOut(
        id=item.id,
        item_type=item.item_type,
        item_id=item.item_id,
        title=title,
        subtitle=subtitle,
        content=content,
        url=url,
        created_at=item.created_at,
    )


@router.delete("/saved/{item_type}/{item_id}")
def unsave_item(
    item_type: str,
    item_id: int,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    row = (
        db.query(SavedItem)
        .filter(
            _owner_filter(SavedItem, caller),
            SavedItem.item_type == item_type,
            SavedItem.item_id == item_id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Saved item not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.get("/history", response_model=List[SearchHistoryOut])
def get_history(
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    rows = (
        db.query(SearchHistory)
        .filter(_owner_filter(SearchHistory, caller))
        .order_by(desc(SearchHistory.created_at))
        .limit(25)
        .all()
    )
    return [
        SearchHistoryOut(
            id=r.id, query=r.query, section=r.section, created_at=r.created_at
        )
        for r in rows
    ]


@router.post("/history", response_model=SearchHistoryOut)
def record_history(
    payload: SearchHistoryRequest,
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    entry = SearchHistory(
        user_id=caller.user_id,
        guest_session_id=None if caller.user_id is not None else caller.guest_session_id,
        query=payload.query.strip(),
        section=payload.section,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return SearchHistoryOut(
        id=entry.id, query=entry.query, section=entry.section, created_at=entry.created_at
    )


@router.delete("/history")
def clear_history(
    db: Session = Depends(get_db),
    caller: CallerIdentity = Depends(get_caller),
):
    db.query(SearchHistory).filter(_owner_filter(SearchHistory, caller)).delete(
        synchronize_session=False
    )
    db.commit()
    return {"cleared": True}
