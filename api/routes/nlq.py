"""MedRisk AI — Natural Language Query Route"""
import os
import sys
from fastapi import APIRouter
from pydantic import BaseModel

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from nlq.nl_to_sql import execute_query

router = APIRouter(prefix="/api/nlq", tags=["nlq"])


class NLQRequest(BaseModel):
    question: str


@router.post("")
def natural_language_query(body: NLQRequest):
    """Translate a plain-English question to SQL and return results."""
    if not body.question.strip():
        return {"error": "Question cannot be empty"}
    result = execute_query(body.question.strip())
    return result
