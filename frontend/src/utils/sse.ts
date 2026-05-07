import type { Reference } from '@/types'

export interface SSEChunkEvent {
  type: 'chunk'
  content: string
}

export interface SSEReferencesEvent {
  type: 'references'
  data: Reference[]
}

export interface SSEDoneEvent {
  type: 'done'
}

export interface SSEErrorEvent {
  type: 'error'
  message: string
}

export type SSEEvent = SSEChunkEvent | SSEReferencesEvent | SSEDoneEvent | SSEErrorEvent

export interface SSECallbacks {
  onChunk: (content: string) => void
  onReferences: (references: Reference[]) => void
  onDone: () => void
  onError: (error: Error) => void
  onServerError?: (message: string) => void
}

export async function streamChat(
  convId: number,
  content: string,
  callbacks: SSECallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const token = localStorage.getItem('token')
  const response = await fetch(`/api/v1/conversations/${convId}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ content }),
    signal,
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  }

  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('Response body is null')
  }

  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data: ')) continue

        const jsonStr = trimmed.slice(6)
        if (!jsonStr) continue

        try {
          const event: SSEEvent = JSON.parse(jsonStr)
          switch (event.type) {
            case 'chunk':
              callbacks.onChunk((event as SSEChunkEvent).content)
              break
            case 'references':
              callbacks.onReferences((event as SSEReferencesEvent).data)
              break
            case 'error':
              if (callbacks.onServerError) {
                callbacks.onServerError((event as SSEErrorEvent).message)
              }
              break
            case 'done':
              callbacks.onDone()
              return
          }
        } catch {
          // skip malformed JSON
        }
      }
    }
    callbacks.onDone()
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      callbacks.onDone()
    } else {
      callbacks.onError(err instanceof Error ? err : new Error(String(err)))
    }
  }
}
