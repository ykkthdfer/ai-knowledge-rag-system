import re
import logging
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import (
    User, Conversation, ChatMessage,
    KnowledgeBase, Document, DocumentChunk, SystemConfig,
)
from app.schemas.schemas import ConversationCreate, ChatMessageCreate

logger = logging.getLogger(__name__)


async def _get_llm_service(db: AsyncSession):
    from app.services.llm import get_llm_service, create_llm_from_db_config
    result = await db.execute(
        select(SystemConfig).where(SystemConfig.config_key == "model")
    )
    config = result.scalar_one_or_none()
    if config and config.config_value:
        db_config = config.config_value
        if db_config.get("api_key") and db_config["api_key"] != "********":
            return create_llm_from_db_config(db_config)
    return get_llm_service()

router = APIRouter(tags=["RAG问答"])


@router.get("/conversations")
async def list_conversations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
    )
    convs = result.scalars().all()

    items = []
    for conv in convs:
        msg_result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.conv_id == conv.id)
            .order_by(ChatMessage.created_at.desc())
            .limit(1)
        )
        last_msg = msg_result.scalar_one_or_none()
        msg_count = (
            await db.execute(
                select(ChatMessage).where(ChatMessage.conv_id == conv.id)
            )
        ).scalars().all()

        items.append({
            "id": conv.id,
            "title": conv.title,
            "last_message": last_msg.content if last_msg else "",
            "message_count": len(msg_count),
            "created_at": conv.created_at.isoformat(),
            "updated_at": conv.updated_at.isoformat(),
        })

    return {"code": 200, "message": "success", "data": items}


@router.post("/conversations")
async def create_conversation(
    req: ConversationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = Conversation(
        user_id=current_user.id,
        title=req.title or "新对话",
    )
    db.add(conv)
    await db.commit()
    await db.refresh(conv)

    return {
        "code": 200,
        "message": "对话创建成功",
        "data": {"id": conv.id, "title": conv.title},
    }


@router.delete("/conversations/{conv_id}")
async def delete_conversation(
    conv_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conv_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="会话不存在")

    await db.delete(conv)
    await db.commit()
    return {"code": 200, "message": "删除成功"}


@router.get("/conversations/{conv_id}/messages")
async def get_messages(
    conv_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conv_id == conv_id)
        .order_by(ChatMessage.created_at)
    )
    messages = result.scalars().all()

    return {
        "code": 200,
        "message": "success",
        "data": [
            {
                "id": msg.id,
                "conv_id": msg.conv_id,
                "role": msg.role,
                "content": msg.content,
                "references": msg.references,
                "created_at": msg.created_at.isoformat(),
            }
            for msg in messages
        ],
    }


def _extract_keywords(query: str) -> list[str]:
    chinese_runs = re.findall(r'[\u4e00-\u9fff]+', query)
    english_terms = re.findall(r'[a-zA-Z]{2,}', query.lower())

    seen: set[str] = set()
    keywords: list[str] = []

    for run in chinese_runs:
        for i in range(len(run) - 1):
            bigram = run[i:i + 2]
            if bigram not in seen:
                seen.add(bigram)
                keywords.append(bigram)

    for t in english_terms:
        if t not in seen:
            seen.add(t)
            keywords.append(t)

    return keywords


async def _retrieve_chunks(
    db: AsyncSession,
    query: str,
    tenant_id: int,
    top_k: int = 5,
):
    kb_result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.tenant_id == tenant_id)
    )
    kbs = kb_result.scalars().all()
    if not kbs:
        return []

    kb_ids = [kb.id for kb in kbs]
    keywords = _extract_keywords(query)
    if not keywords:
        return []

    conditions = [
        DocumentChunk.content.ilike(f"%{kw}%")
        for kw in keywords
    ]
    or_clause = conditions[0]
    for cond in conditions[1:]:
        or_clause = or_clause | cond

    chunk_result = await db.execute(
        select(DocumentChunk)
        .where(DocumentChunk.kb_id.in_(kb_ids))
        .where(or_clause)
        .limit(top_k * 3)
    )
    chunks = chunk_result.scalars().all()
    if not chunks:
        return []

    doc_ids = list({c.doc_id for c in chunks})
    doc_result = await db.execute(
        select(Document).where(Document.id.in_(doc_ids))
    )
    docs = {d.id: d for d in doc_result.scalars().all()}

    scored = []
    for chunk in chunks:
        content_lower = chunk.content.lower()
        score = sum(content_lower.count(kw) for kw in keywords)
        if score > 0:
            scored.append((score, chunk))

    scored.sort(key=lambda x: x[0], reverse=True)
    results = []
    for score, chunk in scored[:top_k]:
        doc = docs.get(chunk.doc_id)
        results.append({
            "chunk_id": chunk.id,
            "doc_id": chunk.doc_id,
            "doc_name": doc.filename if doc else "未知文档",
            "content": chunk.content[:500],
            "score": round(min(score / 10.0, 1.0), 2),
        })
    return results


def _build_rag_messages(
    query: str,
    context_chunks: list,
    history: list,
    system_prompt: str = "",
) -> list:
    if not system_prompt:
        system_prompt = (
            "你是一个专业的AI知识问答助手。请基于以下参考资料回答用户的问题。\n"
            "如果参考资料中没有相关信息，请如实说明并基于你的知识回答。\n"
            "回答要准确、简洁、有条理。"
        )

    messages = [{"role": "system", "content": system_prompt}]

    if context_chunks:
        context_parts = []
        for i, chunk in enumerate(context_chunks, 1):
            context_parts.append(
                f"[参考资料{i}] (来源: {chunk['doc_name']}, 相关度: {chunk['score']})\n{chunk['content']}"
            )
        context_text = "\n\n".join(context_parts)
        messages.append({
            "role": "system",
            "content": f"以下是检索到的相关参考资料:\n\n{context_text}",
        })

    for msg in history[-10:]:
        messages.append({"role": msg.role, "content": msg.content})

    messages.append({"role": "user", "content": query})
    return messages


@router.post("/conversations/{conv_id}/messages")
async def send_message(
    conv_id: int,
    req: ChatMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv_result = await db.execute(
        select(Conversation).where(
            Conversation.id == conv_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = conv_result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="会话不存在")

    user_msg = ChatMessage(conv_id=conv_id, role="user", content=req.content)
    db.add(user_msg)
    await db.commit()

    references = await _retrieve_chunks(db, req.content, current_user.tenant_id)

    history_result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conv_id == conv_id)
        .order_by(ChatMessage.created_at)
    )
    history = history_result.scalars().all()

    messages = _build_rag_messages(req.content, references, history)

    from app.services.llm import get_llm_service
    try:
        llm = await _get_llm_service(db)
        answer = await llm.chat(messages)
    except Exception as e:
        logger.error("LLM调用失败: %s", str(e), exc_info=True)
        return {
            "code": 503,
            "message": "AI 服务暂时无法响应，请在系统配置中检查模型 API 是否正确。",
            "data": None,
        }

    assistant_msg = ChatMessage(
        conv_id=conv_id,
        role="assistant",
        content=answer,
        references=references if references else None,
        model_name=getattr(llm, "model", None),
    )
    db.add(assistant_msg)
    await db.commit()
    await db.refresh(assistant_msg)

    return {
        "code": 200,
        "message": "success",
        "data": {
            "id": assistant_msg.id,
            "conv_id": assistant_msg.conv_id,
            "role": assistant_msg.role,
            "content": assistant_msg.content,
            "references": assistant_msg.references,
            "created_at": assistant_msg.created_at.isoformat(),
        },
    }


@router.post("/conversations/{conv_id}/chat")
async def stream_chat(
    conv_id: int,
    req: ChatMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    import asyncio
    import json
    import time

    conv_result = await db.execute(
        select(Conversation).where(
            Conversation.id == conv_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = conv_result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="会话不存在")

    user_msg = ChatMessage(conv_id=conv_id, role="user", content=req.content)
    db.add(user_msg)
    await db.commit()

    references = await _retrieve_chunks(db, req.content, current_user.tenant_id)

    history_result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conv_id == conv_id)
        .order_by(ChatMessage.created_at)
    )
    history = history_result.scalars().all()

    messages = _build_rag_messages(req.content, references, history)

    from app.services.llm import get_llm_service

    try:
        llm = await _get_llm_service(db)
    except Exception as e:
        logger.error("LLM服务初始化失败: %s", str(e), exc_info=True)

        async def error_generate():
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 服务暂时无法响应，请在系统配置中检查模型 API 是否正确。'}, ensure_ascii=False)}\n\n"
            yield f"data: {json.dumps({'type': 'done'}, ensure_ascii=False)}\n\n"

        return StreamingResponse(error_generate(), media_type="text/event-stream")

    start_ms = int(time.time() * 1000)

    async def generate():
        full_answer = ""
        has_error = False
        try:
            async for chunk in llm.chat_stream(messages):
                full_answer += chunk
                yield f"data: {json.dumps({'type': 'chunk', 'content': chunk}, ensure_ascii=False)}\n\n"
        except Exception as e:
            logger.error("LLM流式调用失败: %s", str(e), exc_info=True)
            has_error = True
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 服务暂时无法响应，请在系统配置中检查模型 API 是否正确。'}, ensure_ascii=False)}\n\n"

        if references and not has_error:
            yield f"data: {json.dumps({'type': 'references', 'data': references}, ensure_ascii=False)}\n\n"

        yield f"data: {json.dumps({'type': 'done'}, ensure_ascii=False)}\n\n"

        if not has_error and full_answer:
            latency_ms = int(time.time() * 1000) - start_ms
            assistant_msg = ChatMessage(
                conv_id=conv_id,
                role="assistant",
                content=full_answer,
                references=references if references else None,
                model_name=llm.model,
                latency_ms=latency_ms,
            )
            db.add(assistant_msg)
            await db.commit()

    return StreamingResponse(generate(), media_type="text/event-stream")
