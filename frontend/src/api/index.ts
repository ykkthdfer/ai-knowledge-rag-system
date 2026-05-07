import axios from 'axios'
import type { ApiResponse, LoginParams, LoginResponse } from '@/types'

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

const get = <T = unknown>(url: string, config?: Record<string, unknown>) =>
  api.get(url, config) as unknown as Promise<ApiResponse<T>>
const post = <T = unknown>(url: string, data?: unknown, config?: Record<string, unknown>) =>
  api.post(url, data, config) as unknown as Promise<ApiResponse<T>>
const put = <T = unknown>(url: string, data?: unknown) =>
  api.put(url, data) as unknown as Promise<ApiResponse<T>>
const del = <T = unknown>(url: string) =>
  api.delete(url) as unknown as Promise<ApiResponse<T>>

export const authApi = {
  login: (params: LoginParams) =>
    post<LoginResponse>('/auth/login', params),
  logout: () => post('/auth/logout'),
  getCurrentUser: () => get<import('@/types').User>('/auth/me'),
}

export const documentApi = {
  upload: (kbId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return post(`/knowledge-bases/${kbId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  list: (kbId: number, params?: { page?: number; pageSize?: number }) =>
    get<import('@/types').Document[]>(`/knowledge-bases/${kbId}/documents`, { params }),
  delete: (id: number) => del(`/documents/${id}`),
  getChunks: (id: number) => get<import('@/types').DocumentChunk[]>(`/documents/${id}/chunks`),
}

export const knowledgeBaseApi = {
  list: (params?: { page?: number; pageSize?: number }) =>
    get<import('@/types').KnowledgeBase[]>('/knowledge-bases', { params }),
  create: (data: { name: string; description: string }) =>
    post<import('@/types').KnowledgeBase>('/knowledge-bases', data),
  update: (id: number, data: { name?: string; description?: string }) =>
    put(`/knowledge-bases/${id}`, data),
  delete: (id: number) => del(`/knowledge-bases/${id}`),
}

export const chatApi = {
  createConversation: (title: string) =>
    post<import('@/types').Conversation>('/conversations', { title }),
  getConversations: () => get<import('@/types').Conversation[]>('/conversations'),
  deleteConversation: (id: number) => del(`/conversations/${id}`),
  getMessages: (convId: number) => get<import('@/types').ChatMessage[]>(`/conversations/${convId}/messages`),
  sendMessage: (convId: number, content: string) =>
    post<import('@/types').ChatMessage>(`/conversations/${convId}/messages`, { content }),
  streamChat: (convId: number, content: string) => {
    const token = localStorage.getItem('token')
    return fetch(`/api/v1/conversations/${convId}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ content }),
    })
  },
}

export const promptApi = {
  list: () => get<import('@/types').PromptTemplate[]>('/prompts'),
  create: (data: { name: string; content: string; description?: string; variables?: string[] }) =>
    post<import('@/types').PromptTemplate>('/prompts', data),
  update: (id: number, data: { name?: string; content?: string; description?: string; variables?: string[] }) =>
    put(`/prompts/${id}`, data),
  delete: (id: number) => del(`/prompts/${id}`),
  setDefault: (id: number) => put(`/prompts/${id}/default`),
  test: (content: string, variables: Record<string, string>) =>
    post<{ result: string }>('/prompts/test', { content, variables }),
}

export const dashboardApi = {
  getStats: () => get<import('@/types').DashboardStats>('/dashboard/stats'),
}

export const rbacApi = {
  getRoles: () => get<import('@/types').Role[]>('/roles'),
  createRole: (data: { name: string; description: string; permissions: string[] }) =>
    post<import('@/types').Role>('/roles', data),
  updateRole: (id: number, data: { name?: string; description?: string; permissions?: string[] }) =>
    put(`/roles/${id}`, data),
  deleteRole: (id: number) => del(`/roles/${id}`),
  getUsers: (params?: { page?: number; pageSize?: number }) =>
    get<import('@/types').User[]>('/users', { params }),
  createUser: (data: { username: string; email: string; password: string; role: string }) =>
    post<import('@/types').User>('/users', data),
  updateUser: (id: number, data: { email?: string; role?: string; is_active?: boolean }) =>
    put(`/users/${id}`, data),
  deleteUser: (id: number) => del(`/users/${id}`),
}

export const configApi = {
  getModel: () => get<import('@/types').ModelConfig>('/config/model'),
  saveModel: (data: import('@/types').ModelConfig) => put('/config/model', data),
  getRetrieval: () => get<import('@/types').RetrievalConfig>('/config/retrieval'),
  saveRetrieval: (data: import('@/types').RetrievalConfig) => put('/config/retrieval', data),
  getAgent: () => get<import('@/types').AgentConfig>('/config/agent'),
  saveAgent: (data: import('@/types').AgentConfig) => put('/config/agent', data),
}

export default api
