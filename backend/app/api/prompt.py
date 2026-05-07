from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import User, PromptTemplate
from app.schemas.schemas import PromptTemplateCreate, PromptTemplateUpdate

router = APIRouter(tags=["Prompt管理"])


@router.get("/prompts")
async def list_prompts(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(PromptTemplate).order_by(PromptTemplate.id))
    prompts = result.scalars().all()

    return {
        "code": 200,
        "message": "success",
        "data": [
            {
                "id": p.id,
                "name": p.name,
                "content": p.content,
                "variables": p.variables,
                "description": p.description,
                "is_default": p.is_default,
                "created_at": p.created_at.isoformat(),
                "updated_at": p.updated_at.isoformat(),
            }
            for p in prompts
        ],
    }


@router.post("/prompts")
async def create_prompt(
    req: PromptTemplateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prompt = PromptTemplate(
        name=req.name,
        content=req.content,
        description=req.description,
        variables=req.variables,
    )
    db.add(prompt)
    await db.commit()
    await db.refresh(prompt)

    return {
        "code": 200,
        "message": "模板创建成功",
        "data": {"id": prompt.id, "name": prompt.name},
    }


@router.put("/prompts/{prompt_id}")
async def update_prompt(
    prompt_id: int,
    req: PromptTemplateUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(PromptTemplate).where(PromptTemplate.id == prompt_id))
    prompt = result.scalar_one_or_none()
    if not prompt:
        raise HTTPException(status_code=404, detail="模板不存在")

    if req.name is not None:
        prompt.name = req.name
    if req.content is not None:
        prompt.content = req.content
    if req.description is not None:
        prompt.description = req.description

    await db.commit()
    return {"code": 200, "message": "更新成功"}


@router.delete("/prompts/{prompt_id}")
async def delete_prompt(
    prompt_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(PromptTemplate).where(PromptTemplate.id == prompt_id))
    prompt = result.scalar_one_or_none()
    if not prompt:
        raise HTTPException(status_code=404, detail="模板不存在")

    if prompt.is_default:
        raise HTTPException(status_code=400, detail="默认模板不能删除")

    await db.delete(prompt)
    await db.commit()
    return {"code": 200, "message": "删除成功"}


@router.post("/prompts/{prompt_id}/test")
async def test_prompt(
    prompt_id: int,
    req: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(PromptTemplate).where(PromptTemplate.id == prompt_id))
    prompt = result.scalar_one_or_none()
    if not prompt:
        raise HTTPException(status_code=404, detail="模板不存在")

    return {
        "code": 200,
        "message": "测试完成",
        "data": {
            "rendered_prompt": prompt.content,
            "response": "这是模板测试的模拟回答。",
        },
    }


@router.put("/prompts/{prompt_id}/default")
async def set_default_prompt(
    prompt_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    all_prompts = (await db.execute(select(PromptTemplate))).scalars().all()
    for p in all_prompts:
        p.is_default = (p.id == prompt_id)
    await db.commit()
    return {"code": 200, "message": "设置成功"}


@router.post("/prompts/test")
async def test_prompt_content(
    req: dict,
    current_user: User = Depends(get_current_user),
):
    content = req.get("content", "")
    return {
        "code": 200,
        "message": "测试完成",
        "data": {"result": f"模板渲染结果：{content[:100]}..."},
    }
