-- AI智能问答RAG系统 - 数据库初始化脚本
-- PostgreSQL 15+

-- 启用pgvector扩展
CREATE EXTENSION IF NOT EXISTS vector;

-- 创建租户表
CREATE TABLE IF NOT EXISTS tenants (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建用户表
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL REFERENCES tenants(id),
    username VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(128) NOT NULL,
    password_hash VARCHAR(256) NOT NULL,
    role VARCHAR(32) DEFAULT 'user',
    avatar VARCHAR(512),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- 创建知识库表
CREATE TABLE IF NOT EXISTS knowledge_bases (
    id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    name VARCHAR(128) NOT NULL,
    description TEXT,
    embedding_model VARCHAR(128) DEFAULT 'bge-small-zh',
    chunk_size INTEGER DEFAULT 512,
    chunk_overlap INTEGER DEFAULT 64,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_kb_tenant ON knowledge_bases(tenant_id);

-- 创建文档表
CREATE TABLE IF NOT EXISTS documents (
    id BIGSERIAL PRIMARY KEY,
    kb_id BIGINT NOT NULL REFERENCES knowledge_bases(id) ON DELETE CASCADE,
    filename VARCHAR(256) NOT NULL,
    file_type VARCHAR(32),
    file_size BIGINT,
    status VARCHAR(32) DEFAULT 'pending',
    chunk_count INTEGER DEFAULT 0,
    progress FLOAT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_doc_kb ON documents(kb_id);

-- 创建文档块表
CREATE TABLE IF NOT EXISTS document_chunks (
    id BIGSERIAL PRIMARY KEY,
    doc_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    kb_id BIGINT NOT NULL,
    content TEXT NOT NULL,
    chunk_index INTEGER,
    token_count INTEGER,
    embedding vector(512),
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chunk_doc ON document_chunks(doc_id);
CREATE INDEX IF NOT EXISTS idx_chunk_kb ON document_chunks(kb_id);

-- 创建向量索引 (HNSW)
CREATE INDEX IF NOT EXISTS idx_chunk_embedding ON document_chunks
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- 创建全文索引
ALTER TABLE document_chunks ADD COLUMN IF NOT EXISTS ts_content tsvector
    GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED;
CREATE INDEX IF NOT EXISTS idx_chunk_ts ON document_chunks USING gin(ts_content);

-- 创建对话表
CREATE TABLE IF NOT EXISTS conversations (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    title VARCHAR(256),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conv_user ON conversations(user_id);

-- 创建对话消息表
CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    conv_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL,
    content TEXT NOT NULL,
    references JSONB,
    token_count INTEGER,
    model_name VARCHAR(128),
    latency_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON chat_messages(conv_id);

-- 创建Prompt模板表
CREATE TABLE IF NOT EXISTS prompt_templates (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    content TEXT NOT NULL,
    variables TEXT[],
    description TEXT,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建角色表
CREATE TABLE IF NOT EXISTS roles (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(64) NOT NULL UNIQUE,
    description TEXT,
    permissions TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建系统配置表
CREATE TABLE IF NOT EXISTS system_configs (
    id BIGSERIAL PRIMARY KEY,
    config_key VARCHAR(128) NOT NULL UNIQUE,
    config_value JSONB NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 初始化默认数据
INSERT INTO tenants (id, name) VALUES (1, '默认租户')
    ON CONFLICT (id) DO NOTHING;

INSERT INTO roles (name, description, permissions) VALUES
    ('超级管理员', '系统最高权限', ARRAY['*']),
    ('租户管理员', '管理本租户', ARRAY['kb:read','kb:write','kb:delete','user:read','user:write','chat:read']),
    ('知识库管理员', '维护知识库', ARRAY['kb:read','kb:write','doc:read','doc:write','doc:delete']),
    ('普通用户', '日常使用', ARRAY['chat:read','chat:write','kb:read'])
    ON CONFLICT (name) DO NOTHING;

-- 默认密码: admin123 (bcrypt hash)
INSERT INTO users (tenant_id, username, email, password_hash, role) VALUES
    (1, 'admin', 'admin@rag.local', '$2b$12$LJ3m4ys3Lz0YBGQxKvGqeOBUOzHMHHMFGCoN7G7F8J3YlQ3Yq5JHe', 'admin')
    ON CONFLICT (username) DO NOTHING;

INSERT INTO prompt_templates (name, content, variables, description, is_default) VALUES
    ('默认问答模板',
     '你是一个专业的知识问答助手。请基于以下上下文回答用户的问题。

上下文：
{{context}}

历史对话：
{{history}}

用户问题：{{query}}

请给出准确、简洁的回答，并在回答末尾标注引用来源。',
     ARRAY['context', 'history', 'query'],
     '标准的RAG问答模板',
     TRUE)
    ON CONFLICT DO NOTHING;
