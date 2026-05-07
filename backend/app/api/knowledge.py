import os
import shutil
import logging
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import User, KnowledgeBase, Document, DocumentChunk
from app.schemas.schemas import (
    KnowledgeBaseCreate, KnowledgeBaseUpdate, KnowledgeBaseResponse,
    DocumentResponse, DocumentChunkResponse,
)
from app.services.document_parser import extract_text, split_text
from app.services.embedding import get_embedding_service

logger = logging.getLogger(__name__)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

router = APIRouter(tags=["知识库"])


@router.get("/knowledge-bases")
async def list_knowledge_bases(
    page: int = 1,
    page_size: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        select(KnowledgeBase)
        .where(KnowledgeBase.tenant_id == current_user.tenant_id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    kbs = result.scalars().all()

    count_query = (
        select(func.count())
        .select_from(KnowledgeBase)
        .where(KnowledgeBase.tenant_id == current_user.tenant_id)
    )
    total = (await db.execute(count_query)).scalar()

    items = []
    for kb in kbs:
        doc_count = (
            await db.execute(
                select(func.count()).select_from(Document).where(Document.kb_id == kb.id)
            )
        ).scalar()
        chunk_count = (
            await db.execute(
                select(func.count())
                .select_from(DocumentChunk)
                .where(DocumentChunk.kb_id == kb.id)
            )
        ).scalar()
        items.append({
            "id": kb.id,
            "name": kb.name,
            "description": kb.description,
            "document_count": doc_count or 0,
            "chunk_count": chunk_count or 0,
            "created_at": kb.created_at.isoformat(),
            "updated_at": kb.updated_at.isoformat(),
        })

    return {"code": 200, "message": "success", "data": items, "total": total, "page": page, "page_size": page_size}


@router.post("/knowledge-bases")
async def create_knowledge_base(
    req: KnowledgeBaseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kb = KnowledgeBase(
        tenant_id=current_user.tenant_id,
        name=req.name,
        description=req.description,
    )
    db.add(kb)
    await db.commit()
    await db.refresh(kb)

    return {
        "code": 200,
        "message": "知识库创建成功",
        "data": {"id": kb.id, "name": kb.name},
    }


@router.put("/knowledge-bases/{kb_id}")
async def update_knowledge_base(
    kb_id: int,
    req: KnowledgeBaseUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(KnowledgeBase).where(
            KnowledgeBase.id == kb_id,
            KnowledgeBase.tenant_id == current_user.tenant_id,
        )
    )
    kb = result.scalar_one_or_none()
    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    if req.name is not None:
        kb.name = req.name
    if req.description is not None:
        kb.description = req.description

    await db.commit()
    return {"code": 200, "message": "更新成功"}


@router.delete("/knowledge-bases/{kb_id}")
async def delete_knowledge_base(
    kb_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(KnowledgeBase).where(
            KnowledgeBase.id == kb_id,
            KnowledgeBase.tenant_id == current_user.tenant_id,
        )
    )
    kb = result.scalar_one_or_none()
    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    await db.delete(kb)
    await db.commit()
    return {"code": 200, "message": "删除成功"}


@router.get("/knowledge-bases/{kb_id}/documents")
async def list_documents(
    kb_id: int,
    page: int = 1,
    page_size: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        select(Document)
        .where(Document.kb_id == kb_id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    docs = result.scalars().all()

    total = (
        await db.execute(select(func.count()).select_from(Document).where(Document.kb_id == kb_id))
    ).scalar()

    items = [
        {
            "id": doc.id,
            "kb_id": doc.kb_id,
            "filename": doc.filename,
            "file_type": doc.file_type,
            "file_size": doc.file_size,
            "status": doc.status,
            "chunk_count": doc.chunk_count,
            "progress": doc.progress,
            "created_at": doc.created_at.isoformat(),
            "updated_at": doc.updated_at.isoformat(),
        }
        for doc in docs
    ]

    return {"code": 200, "message": "success", "data": items, "total": total}


@router.post("/knowledge-bases/{kb_id}/documents")
async def upload_document(
    kb_id: int,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kb_result = await db.execute(
        select(KnowledgeBase).where(
            KnowledgeBase.id == kb_id,
            KnowledgeBase.tenant_id == current_user.tenant_id,
        )
    )
    kb = kb_result.scalar_one_or_none()
    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    allowed_types = {
        "application/pdf": "pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
        "text/plain": "txt",
        "text/markdown": "md",
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/gif": "gif",
        "image/webp": "webp",
        "image/bmp": "bmp",
    }
    SUPPORTED_EXTS = {"pdf", "docx", "xlsx", "txt", "md", "png", "jpg", "jpeg", "gif", "webp", "bmp"}
    file_ext = allowed_types.get(file.content_type)
    if not file_ext:
        if file.filename:
            ext = file.filename.rsplit(".", 1)[-1].lower()
            if ext in SUPPORTED_EXTS:
                file_ext = ext
    if not file_ext:
        raise HTTPException(status_code=400, detail=f"不支持的文件类型，支持: {', '.join(sorted(SUPPORTED_EXTS))}")

    kb_dir = UPLOAD_DIR / str(kb_id)
    kb_dir.mkdir(exist_ok=True)

    doc = Document(
        kb_id=kb_id,
        filename=file.filename or "unknown",
        file_type=file_ext,
        file_size=0,
        status="parsing",
        progress=0,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    file_path = kb_dir / f"{doc.id}_{file.filename}"
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
        doc.file_size = len(content)

    await db.commit()

    IMAGE_TYPES = {"png", "jpg", "jpeg", "gif", "webp", "bmp"}
    if file_ext in IMAGE_TYPES:
        doc.chunk_count = 0
        doc.status = "completed"
        doc.progress = 1.0
        await db.commit()
    else:
        try:
            text = extract_text(str(file_path), file_ext)
            chunk_size = kb.chunk_size or 512
            chunk_overlap = kb.chunk_overlap or 64
            chunks = split_text(text, chunk_size, chunk_overlap)

            doc.status = "embedding"
            doc.progress = 0.5
            await db.commit()

            embedder = None
            chunk_records = []
            for i, chunk in enumerate(chunks):
                chunk_record = DocumentChunk(
                    doc_id=doc.id,
                    kb_id=kb_id,
                    content=chunk["content"],
                    chunk_index=chunk["chunk_index"],
                    token_count=chunk["token_count"],
                )
                chunk_records.append(chunk_record)
                db.add(chunk_record)

            await db.commit()

            try:
                embedder = get_embedding_service(kb.embedding_model or "bge-small-zh")
                contents = [c["content"] for c in chunks]
                embeddings = embedder.encode(contents)

                for record, embedding in zip(chunk_records, embeddings):
                    record.embedding = embedding

                await db.commit()
            except Exception:
                pass

            doc.chunk_count = len(chunks)
            doc.status = "completed"
            doc.progress = 1.0
            await db.commit()

        except Exception as e:
            logger.error(f"文档处理失败: {e}", exc_info=True)
            doc.status = "failed"
            doc.progress = 0
            await db.commit()
            raise HTTPException(status_code=500, detail=f"文档处理失败: {str(e)}")

    return {
        "code": 200,
        "message": "文档上传并解析成功",
        "data": {
            "id": doc.id,
            "filename": doc.filename,
            "chunk_count": doc.chunk_count,
            "status": doc.status,
        },
    }


@router.get("/documents/{doc_id}/chunks")
async def get_document_chunks(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(DocumentChunk).where(DocumentChunk.doc_id == doc_id).order_by(DocumentChunk.chunk_index)
    )
    chunks = result.scalars().all()

    return {
        "code": 200,
        "message": "success",
        "data": [
            {
                "id": c.id,
                "doc_id": c.doc_id,
                "content": c.content,
                "chunk_index": c.chunk_index,
                "token_count": c.token_count,
            }
            for c in chunks
        ],
    }


@router.delete("/documents/{doc_id}")
async def delete_document(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    await db.delete(doc)
    await db.commit()
    return {"code": 200, "message": "删除成功"}
