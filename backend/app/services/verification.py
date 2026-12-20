from __future__ import annotations

from datetime import date
from urllib.parse import urlparse

OFFICIAL_DOMAIN_SUFFIXES = (
    ".gov.in",
    ".nic.in",
    ".org.in",
    "aicte-india.org",
    "nsiindia.gov.in",
    "mudra.org.in",
    "jansamarth.in",
)

# Records checked more than 180 days ago must be flagged for revalidation
REVALIDATION_MAX_AGE_DAYS = 180


def is_official_government_url(url: str) -> bool:
    """Checks that a URL uses HTTPS and points to a recognized official government/statutory host."""
    if not url:
        return False
    try:
        parsed = urlparse(url.strip())
    except ValueError:
        return False
    if parsed.scheme != "https" or not parsed.netloc:
        return False
    host = parsed.netloc.lower().split(":")[0]
    return any(host == suffix or host.endswith(suffix) for suffix in OFFICIAL_DOMAIN_SUFFIXES)


def is_record_outdated(last_verified: str, today: date | None = None) -> bool:
    """Returns True if last_verified is missing, unparseable, or older than REVALIDATION_MAX_AGE_DAYS."""
    if not last_verified:
        return True
    try:
        verified_dt = date.fromisoformat(last_verified.strip()[:10])
    except ValueError:
        return True
    ref = today or date.today()
    return (ref - verified_dt).days > REVALIDATION_MAX_AGE_DAYS


def enforce_verification_status(
    requested_status: str,
    official_url: str,
    source_url: str,
    deadline: str = "",
    last_verified: str = "",
) -> str:
    """
    Deterministic server-side verification gate.
    Never automatically marks an official-domain record as currently verified:
    - Non-official/missing URLs or unverified records -> 'requires_verification'
    - Records checked more than 180 days ago -> 'needs_revalidation'
    """
    if not is_official_government_url(official_url) or not is_official_government_url(source_url):
        return "requires_verification"
    if requested_status != "verified":
        return "requires_verification"
    if deadline and "requires" in deadline.lower():
        return "requires_verification"
    if last_verified and is_record_outdated(last_verified):
        return "needs_revalidation"
    return "verified"
