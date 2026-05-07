export interface User {
  id: number
  username: string
  email: string
  role: string
  tenant_id: number
  avatar?: string
  is_active?: boolean
}

export interface LoginParams {
  username: string
  password: string
}

export interface LoginResponse {
  token: string
  user: User
}

export interface KnowledgeBase {
  id: number
  name: string
  description: string
  document_count: number
  chunk_count: number
  created_at: string
  updated_at: string
}

export interface Document {
  id: number
  kb_id: number
  filename: string
  file_type: string
  file_size: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  chunk_count: number
  progress: number
  created_at: string
  updated_at: string
}

export interface DocumentChunk {
  id: number
  doc_id: number
  content: string
  chunk_index: number
  token_count: number
}

export interface Conversation {
  id: number
  title: string
  last_message: string
  message_count: number
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  id: number
  conv_id: number
  role: 'user' | 'assistant' | 'system'
  content: string
  references?: Reference[]
  created_at: string
}

export interface Reference {
  doc_id: number
  doc_name: string
  chunk_id: number
  content: string
  score: number
}

export interface PromptTemplate {
  id: number
  name: string
  content: string
  variables: string[]
  description: string
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface Role {
  id: number
  name: string
  description: string
  permissions: string[]
}

export interface Permission {
  id: number
  name: string
  code: string
  description: string
}

export interface DashboardStats {
  total_documents: number
  total_chunks: number
  total_conversations: number
  total_users: number
  avg_response_time: number
  parse_success_rate: number
  daily_conversations: { date: string; count: number }[]
  token_usage: { date: string; count: number }[]
  feedback_distribution: { positive: number; negative: number }
}

export interface ModelConfig {
  provider: string
  model_name: string
  api_key: string
  temperature: number
  max_tokens: number
  top_p: number
}

export interface RetrievalConfig {
  top_k: number
  similarity_threshold: number
  mode: 'vector' | 'hybrid' | 'keyword'
  chunk_size: number
  reranker_model: string
  reranker_top_n: number
  enable_reranker: boolean
}

export interface AgentConfig {
  routing_strategy: string
  max_rounds: number
  enable_audit: boolean
  enable_sensitive_filter: boolean
  enable_desensitization: boolean
  timeout_seconds: number
}

export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
}
