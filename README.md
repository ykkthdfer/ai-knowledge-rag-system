📄 **AI智能问答RAG系统 - 最终需求方案 (MVP+)**

### 一、项目定位与目标
- **定位**：企业级可运营、可观测、可迭代的RAG知识库问答平台
- **核心目标**：跑通“解析→检索→生成→评估→优化”全链路，支持多Agent协同治理与多模型热切换，实现开箱即用、质量可量化、运营可闭环。

---

### 二、核心技术栈（定型）
| 组件 | 免费方案 | 说明 |
|:---|:---|:---|
| **LLM** | 智谱 GLM-4-Flash | 完全免费 |
| **Embedding** | 本地 bge-small-zh | 本地运行，无需 GPU |
| **Reranker** | 本地 bge-reranker-base | 本地运行，无需 GPU |
| **向量数据库** | PostgreSQL + pgvector | 开源免费 |
| **存储** | MinIO | 开源免费 |
| **缓存** | Redis | 开源免费 |

| 层级 | 选型 | 说明 |
|:---|:---|:---|
| **后端** | Python 3.11+ / FastAPI / Celery+Redis / SQLAlchemy+Pydantic V2 | 异步任务、强类型校验、高并发支撑 |
| **AI 层** | LangChain + LangGraph / BGE-Embedding-v2 + BGE-Reranker-v2-m3 | 混合检索、精排、状态机编排、中英双优，**全部国内可部署** |
| **存储** | PostgreSQL 15+ (`pgvector`+JSONB+RLS) / MinIO(文件) / Redis(缓存) | 一套库管向量 + 关系数据，免迁移，强隔离 |
| **前端** | React 18 + AntD 5 + React Query + Monaco Editor + ECharts | 企业后台标准，支持 Prompt 高亮、数据看板、流式输出、多轮对话 |
| **运维** | Docker Compose / Nginx / OpenObserve | 一键部署、日志+指标+链路一体化监控、**轻量极简** |

---

### 三、核心功能需求清单
#### 1. 知识库管理
- 多格式上传：PDF/Word/Excel/图片/PPT，支持批量拖拽
- 智能解析：`Unstructured`+`PaddleOCR`，保留标题/表格/段落结构
- 分块策略：父子文档结构（小Chunk检索，父Chunk召回），支持自定义分隔符与阈值
- 版本控制：每次上传生成`kb_version_id`，支持回滚、AB对比、增量更新
- 质量看板：解析成功率、分块数、向量化耗时、低置信度文档标记

#### 2. RAG问答引擎
- 混合检索：BM25(关键词) + `pgvector` HNSW(语义)，权重可配
- 重排序：BGE-Reranker对Top-50精排取Top-5，支持阈值过滤
- 动态Prompt：DB存储模板，支持变量注入`{{context}}`/`{{history}}`/`{{query}}`，提供在线测试面板
- **多轮对话**：会话级上下文管理，支持滑窗/摘要压缩，完整对话历史保持
- **流式输出**：支持 Server-Sent Events (SSE) 实时消息推送，打字机效果呈现
- **智谱API集成**：默认使用智谱AI API（chatglm系列模型），支持模型参数配置，**国内直连**
- 引用溯源：答案强制附带`[doc_id:chunk_id]`，点击可高亮原文
- 多模型路由：抽象Model Router层，支持**智谱/通义/本地模型**一键切换与降级（国内友好）

#### 3. Agent协同编排 (LangGraph)
- 状态图：`Router → Retriever → QA → Audit → Output`
- 节点职责：
  - `Router`：意图分类（检索/计算/闲聊/敏感）
  - `Retriever`：执行混合检索+重排，返回结构化Context
  - `QA`：按模板生成，控制`max_tokens`/`temperature`
  - `Audit`：事实一致性校验、敏感词拦截、引用完整性检查
- 机制：状态持久化至DB、超时熔断、失败降级（转纯LLM或返回兜底话术）

#### 4. 运营后台
- RBAC权限：租户/部门/知识库维度隔离，RLS行级控制
- 数据看板：对话量、Token消耗、响应延迟、用户反馈分布
- 质量评估：集成`Ragas`，自动跑批`Context Recall`/`Faithfulness`/`Answer Relevance`
- 反馈闭环：👍/👎收集 → 负例入`bad_case`库 → 定期触发Prompt/分块策略调优

---

### 四、系统架构与数据流（简版）
```
[前端React] → Nginx → FastAPI(API网关) → Celery(异步解析/向量化) → PostgreSQL(pgvector+业务数据)
                                      ↓
                              LangGraph(Agent编排) → 智谱API/通义API/本地模型
                                      ↓
                                OpenObserve(日志/指标/链路一体化)
```

---

### 五、质量、安全与运维
- **质量门禁**：黄金问答集基线测试，Ragas Faithfulness ≥ 0.75 方可发版
- **防幻觉**：无相关文档时强制走Fallback；上下文超限自动摘要截断
- **安全合规**：输入清洗防Prompt注入、敏感词过滤、对话脱敏存储、操作审计日志
- **部署**：`docker-compose up -d` 一键拉起，`.env` 切换云/私有环境，预留K8s Helm接口

---

### 六、迭代计划与验收标准
| 阶段 | 周期 | 交付内容 | 验收标准 |
|:---|:---|:---|:---|
| **P1 基础RAG** | W1-3 | 上传→解析→向量化→单轮问答→基础前端 | 解析成功率>90%，P99延迟<5s，引用可点击 |
| **P2 质量运营** | W4-5 | 混合检索+重排、Prompt管理、RBAC、日志看板 | Ragas Faithfulness≥0.75，权限隔离生效 |
| **P3 Agent扩展** | W6-8 | LangGraph多Agent、审核拦截、多模型路由、评测流水线 | 多Agent稳定运行，OpenObserve全链路可观测 |

**总体验收**：支持10万+Chunks，并发50 QPS，核心接口P99<8s，提供完整API文档+部署手册+压测报告。

---

### 七、核心交付物清单
✅ 前后端源码与Docker Compose编排脚本  
✅ Swagger API文档与Postman测试集  
✅ 部署运维手册（含监控/日志/备份指南）  
✅ RAG质量评测报告模板（Ragas配置+基线数据）  
✅ Agent状态图与故障降级SOP

> 本方案已收敛为可直接进入开发排期的PRD级文档。如需输出**数据库ER图**、**LangGraph StateGraph代码骨架**或**Docker Compose生产模板**，回复对应模块名称即可。