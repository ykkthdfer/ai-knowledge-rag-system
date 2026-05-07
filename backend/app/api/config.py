from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import User, SystemConfig

router = APIRouter(prefix="/config", tags=["系统配置"])

CONFIG_KEYS = {
    "model": {
        "provider": "zhipu",
        "model_name": "GLM-4-Flash",
        "api_key": "********",
        "temperature": 0.7,
        "max_tokens": 2048,
        "top_p": 0.9,
    },
    "retrieval": {
        "top_k": 5,
        "similarity_threshold": 0.7,
        "mode": "hybrid",
        "chunk_size": 512,
        "reranker_model": "bge-reranker-base",
        "reranker_top_n": 3,
        "enable_reranker": True,
    },
    "agent": {
        "routing_strategy": "llm",
        "max_rounds": 5,
        "enable_audit": True,
        "enable_sensitive_filter": True,
        "enable_desensitization": True,
        "timeout_seconds": 30,
    },
}


async def get_config(db: AsyncSession, key: str) -> dict:
    result = await db.execute(select(SystemConfig).where(SystemConfig.config_key == key))
    config = result.scalar_one_or_none()
    if config:
        return config.config_value
    return CONFIG_KEYS.get(key, {})


async def save_config(db: AsyncSession, key: str, value: dict):
    result = await db.execute(select(SystemConfig).where(SystemConfig.config_key == key))
    config = result.scalar_one_or_none()
    if config:
        config.config_value = value
    else:
        config = SystemConfig(config_key=key, config_value=value)
        db.add(config)
    await db.commit()


@router.get("/model")
async def get_model_config(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    config = await get_config(db, "model")
    return {"code": 200, "message": "success", "data": config}


@router.put("/model")
async def update_model_config(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    await save_config(db, "model", data)
    return {"code": 200, "message": "模型配置已保存"}


@router.get("/retrieval")
async def get_retrieval_config(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    config = await get_config(db, "retrieval")
    return {"code": 200, "message": "success", "data": config}


@router.put("/retrieval")
async def update_retrieval_config(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    await save_config(db, "retrieval", data)
    return {"code": 200, "message": "检索配置已保存"}


@router.get("/agent")
async def get_agent_config(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    config = await get_config(db, "agent")
    return {"code": 200, "message": "success", "data": config}


@router.put("/agent")
async def update_agent_config(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="权限不足")
    await save_config(db, "agent", data)
    return {"code": 200, "message": "Agent配置已保存"}
