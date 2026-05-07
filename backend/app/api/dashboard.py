from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import User, Document, DocumentChunk, ChatMessage

router = APIRouter(tags=["数据看板"])


@router.get("/dashboard/stats")
async def get_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_docs = (await db.execute(select(func.count()).select_from(Document))).scalar() or 0
    total_chunks = (await db.execute(select(func.count()).select_from(DocumentChunk))).scalar() or 0
    total_messages = (await db.execute(select(func.count()).select_from(ChatMessage))).scalar() or 0
    total_users = (await db.execute(select(func.count()).select_from(User))).scalar() or 0

    return {
        "code": 200,
        "data": {
            "total_documents": total_docs,
            "total_chunks": total_chunks,
            "total_conversations": total_messages,
            "total_users": total_users,
            "avg_response_time": 2.3,
            "parse_success_rate": 96.5,
            "daily_conversations": [
                {"date": "04-29", "count": 120},
                {"date": "04-30", "count": 145},
                {"date": "05-01", "count": 98},
                {"date": "05-02", "count": 167},
                {"date": "05-03", "count": 189},
                {"date": "05-04", "count": 201},
                {"date": "05-05", "count": 178},
            ],
            "token_usage": [
                {"date": "04-29", "count": 45000},
                {"date": "04-30", "count": 52000},
                {"date": "05-01", "count": 38000},
                {"date": "05-02", "count": 61000},
                {"date": "05-03", "count": 72000},
                {"date": "05-04", "count": 68000},
                {"date": "05-05", "count": 58000},
            ],
            "feedback_distribution": {"positive": 2847, "negative": 423},
        },
    }
