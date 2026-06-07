"""Analysis service — HuggingFace BART summarization + BERT NER."""

import json
import logging
import time
from datetime import datetime

from database import get_db_connection
from services.mock_service import mock_analysis
from services.model_manager import model_manager

logger = logging.getLogger(__name__)

_COMPLIANCE_KEYWORDS = {
    "fuel reduction": "fuel reduction zones",
    "evacuation": "evacuation plans",
    "resource allocation": "resource allocation",
    "inter-agency": "inter-agency coordination",
    "public notification": "public notification procedures",
}

_MAX_TOKENS = 1024

# Rule-based entity patterns
_ORG_PATTERNS = [
    "CAL FIRE", "USDA Forest Service", "NWCG", "UNEP", "Bureau of Land Management",
    "National Park Service", "Air Resources Board", "FEMA", "EPA", "Forest Service",
    "Fire Department", "Emergency Services", "National Guard",
]
_LOC_PATTERNS = [
    "California", "Sierra Nevada", "WUI", "Oregon", "Washington", "Colorado",
    "Arizona", "Nevada", "Montana", "Idaho", "Wyoming", "New Mexico",
]
_REG_PATTERNS = [
    "AB 38", "SB 901", "Executive Order", "Title 14", "PRC", "CFR",
    "Public Resources Code", "Health and Safety Code",
]


def _rule_based_analysis(text: str, filename: str, start: float) -> dict:
    """Rule-based document analysis when HuggingFace models are unavailable."""
    text_lower = text.lower()
    words = text.split()

    # Extract first 3 sentences as summary
    sentences = [s.strip() for s in text.replace('\n', ' ').split('.') if len(s.strip()) > 20]
    summary = '. '.join(sentences[:3]) + '.' if sentences else text[:300]
    if len(summary) > 500:
        summary = summary[:497] + '...'

    # Rule-based entity extraction
    orgs = [org for org in _ORG_PATTERNS if org.lower() in text_lower]
    locs = [loc for loc in _LOC_PATTERNS if loc.lower() in text_lower]
    regs = [reg for reg in _REG_PATTERNS if reg.lower() in text_lower]

    # Extract years as dates
    import re
    years = list(set(re.findall(r'\b(19|20)\d{2}\b', text)))[:5]

    entities = {
        "organizations": orgs[:5],
        "locations": locs[:5],
        "dates": years,
        "miscellaneous": regs[:5],
    }

    compliance_checklist = _build_compliance_checklist(text)
    processing_time = round(time.time() - start, 2)

    result = {
        "summary": summary,
        "entities": entities,
        "compliance_checklist": compliance_checklist,
        "document_length": len(text),
        "processing_time": processing_time,
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "_rule_based": True,
    }

    _save_analysis(filename, result)
    return result


def _extract_text(file_bytes: bytes, filename: str) -> str:
    """Extract plain text from PDF or .txt file."""
    lower = filename.lower()
    if lower.endswith(".pdf"):
        try:
            import PyPDF2
            import io
            reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
            pages = [page.extract_text() or "" for page in reader.pages]
            return "\n".join(pages)
        except Exception as exc:
            logger.warning("PyPDF2 extraction failed: %s", exc)
            return file_bytes.decode("utf-8", errors="replace")
    else:
        return file_bytes.decode("utf-8", errors="replace")


def _build_compliance_checklist(text: str) -> list:
    text_lower = text.lower()
    checklist = []
    for keyword, item_name in _COMPLIANCE_KEYWORDS.items():
        if keyword in text_lower:
            # Rough heuristic: "detailed" if mentioned multiple times
            count = text_lower.count(keyword)
            status = "detailed" if count >= 2 else "mentioned"
        else:
            status = "not_mentioned"
        checklist.append({"item": item_name, "status": status})
    return checklist


def _group_entities(ner_results: list) -> dict:
    groups: dict = {"organizations": [], "locations": [], "dates": [], "miscellaneous": []}
    type_map = {
        "ORG": "organizations",
        "LOC": "locations",
        "DATE": "dates",
        "MISC": "miscellaneous",
        "PER": "organizations",  # treat persons as org for simplicity
    }
    for ent in ner_results:
        entity_group = ent.get("entity_group", ent.get("entity", "MISC"))
        # Strip B- / I- prefixes
        entity_group = entity_group.lstrip("BI-")
        key = type_map.get(entity_group, "miscellaneous")
        word = ent.get("word", "")
        if word and word not in groups[key]:
            groups[key].append(word)
    return groups


def analyze(file_bytes: bytes, filename: str) -> dict:
    """Summarize document and extract named entities."""
    start = time.time()

    # Try to get HuggingFace models (lazy-loaded)
    summarizer = None
    ner_pipe = None

    if model_manager.is_available("summarizer"):
        try:
            summarizer = model_manager.get_model("summarizer")
        except Exception as e:
            logger.warning("Could not load summarizer: %s", e)

    if model_manager.is_available("ner"):
        try:
            ner_pipe = model_manager.get_model("ner")
        except Exception as e:
            logger.warning("Could not load NER: %s", e)

    # Extract text first (works regardless of model availability)
    try:
        text = _extract_text(file_bytes, filename)
    except Exception as e:
        logger.error("Text extraction failed: %s", e)
        return mock_analysis()

    # If no models available, use rule-based analysis
    if summarizer is None and ner_pipe is None:
        logger.info("HuggingFace models not available — using rule-based analysis.")
        return _rule_based_analysis(text, filename, start)

    try:
        # Summarize
        if summarizer is not None:
            # Truncate to ~1024 tokens (approx 4 chars/token)
            truncated = text[: _MAX_TOKENS * 4]
            try:
                summary_result = summarizer(
                    truncated,
                    max_length=150,
                    min_length=40,
                    do_sample=False,
                )
                summary = summary_result[0]["summary_text"]
            except Exception as exc:
                logger.warning("Summarization failed: %s", exc)
                summary = text[:300] + "…"
        else:
            summary = text[:300] + "…"

        # NER
        if ner_pipe is not None:
            try:
                ner_results = ner_pipe(text[: _MAX_TOKENS * 4])
                entities = _group_entities(ner_results)
            except Exception as exc:
                logger.warning("NER failed: %s", exc)
                entities = {"organizations": [], "locations": [], "dates": [], "miscellaneous": []}
        else:
            entities = {"organizations": [], "locations": [], "dates": [], "miscellaneous": []}

        compliance_checklist = _build_compliance_checklist(text)
        processing_time = round(time.time() - start, 2)

        result = {
            "summary": summary,
            "entities": entities,
            "compliance_checklist": compliance_checklist,
            "document_length": len(text),
            "processing_time": processing_time,
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

        _save_analysis(filename, result)
        return result

    except Exception as exc:
        logger.error("Analysis failed: %s", exc, exc_info=True)
        return mock_analysis()


def _save_analysis(filename: str, result: dict):
    try:
        with get_db_connection() as conn:
            conn.execute(
                """INSERT INTO policy_analyses (document_name, summary, entities, compliance_checklist)
                   VALUES (?, ?, ?, ?)""",
                (
                    filename,
                    result["summary"],
                    json.dumps(result["entities"]),
                    json.dumps(result["compliance_checklist"]),
                ),
            )
    except Exception as exc:
        logger.error("Failed to save analysis: %s", exc)
