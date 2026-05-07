import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Input,
  Button,
  List,
  Typography,
  Tag,
  Avatar,
  Spin,
  Empty,
  Modal,
  message,
} from 'antd'
import {
  SendOutlined,
  UserOutlined,
  RobotOutlined,
  PlusOutlined,
  DeleteOutlined,
  MessageOutlined,
  LoadingOutlined,
} from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { chatApi } from '@/api'
import { streamChat } from '@/utils/sse'
import type { Conversation, ChatMessage, Reference } from '@/types'

const { Text } = Typography

export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)
  const [streamingContent, setStreamingContent] = useState('')
  const [streamingRefs, setStreamingRefs] = useState<Reference[]>([])
  const [convLoading, setConvLoading] = useState(true)
  const [msgLoading, setMsgLoading] = useState(false)
  const [createConvVisible, setCreateConvVisible] = useState(false)
  const [newConvTitle, setNewConvTitle] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const loadConversations = useCallback(async () => {
    setConvLoading(true)
    try {
      const res = await chatApi.getConversations()
      if (res.code === 200) {
        setConversations(res.data)
        if (res.data.length > 0 && !selectedConv) {
          setSelectedConv(res.data[0])
        }
      }
    } catch {
      message.error('加载会话列表失败')
    } finally {
      setConvLoading(false)
    }
  }, [selectedConv])

  const loadMessages = useCallback(async (convId: number) => {
    setMsgLoading(true)
    try {
      const res = await chatApi.getMessages(convId)
      if (res.code === 200) {
        setMessages(res.data)
      }
    } catch {
      message.error('加载消息失败')
    } finally {
      setMsgLoading(false)
    }
  }, [])

  useEffect(() => {
    loadConversations()
  }, [])

  useEffect(() => {
    if (selectedConv) {
      loadMessages(selectedConv.id)
    }
  }, [selectedConv, loadMessages])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent])

  const handleCreateConv = async () => {
    if (!newConvTitle.trim()) {
      message.warning('请输入会话标题')
      return
    }
    try {
      const res = await chatApi.createConversation(newConvTitle.trim())
      if (res.code === 200) {
        message.success('会话创建成功')
        setCreateConvVisible(false)
        setNewConvTitle('')
        setSelectedConv(res.data)
        loadConversations()
      }
    } catch {
      message.error('创建会话失败')
    }
  }

  const handleDeleteConv = async (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除该会话及其所有消息吗？',
      onOk: async () => {
        const res = await chatApi.deleteConversation(id)
        if (res.code === 200) {
          message.success('删除成功')
          if (selectedConv?.id === id) {
            setSelectedConv(null)
            setMessages([])
          }
          loadConversations()
        }
      },
    })
  }

  const handleSend = async () => {
    if (!inputValue.trim() || !selectedConv) return

    const userMsg: ChatMessage = {
      id: Date.now(),
      conv_id: selectedConv.id,
      role: 'user',
      content: inputValue.trim(),
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    setSending(true)
    setStreamingContent('')
    setStreamingRefs([])

    const controller = new AbortController()
    abortRef.current = controller

    try {
      await streamChat(selectedConv.id, userMsg.content, {
        onChunk: (content) => {
          setStreamingContent((prev) => prev + content)
        },
        onReferences: (refs) => {
          setStreamingRefs(refs)
        },
        onDone: () => {
          setStreamingContent((prev) => {
            if (prev) {
              const assistantMsg: ChatMessage = {
                id: Date.now() + 1,
                conv_id: selectedConv.id,
                role: 'assistant',
                content: prev,
                references: streamingRefs.length > 0 ? streamingRefs : undefined,
                created_at: new Date().toISOString(),
              }
              setMessages((m) => [...m, assistantMsg])
            }
            return ''
          })
          setStreamingRefs([])
          setSending(false)
          abortRef.current = null
        },
        onError: () => {
          message.error('发送失败，请重试')
          setSending(false)
          setStreamingContent('')
          setStreamingRefs([])
          abortRef.current = null
        },
        onServerError: () => {
          message.error('AI 服务暂时无法响应，请在系统配置中检查模型 API 是否正确。')
          setSending(false)
          setStreamingContent('')
          setStreamingRefs([])
          abortRef.current = null
        },
      }, controller.signal)
    } catch {
      message.error('发送失败，请重试')
      setSending(false)
      setStreamingContent('')
      setStreamingRefs([])
    }
  }

  const handleStopStream = () => {
    abortRef.current?.abort()
  }

  const renderReferences = (references: Reference[]) => {
    if (!references || references.length === 0) return null
    return (
      <div style={{
        marginTop: 12,
        padding: '12px 16px',
        background: 'rgba(0, 255, 255, 0.05)',
        borderRadius: 8,
        border: '1px solid rgba(0, 255, 255, 0.1)',
      }}>
        <div style={{
          fontSize: 12,
          color: 'var(--neon-cyan)',
          marginBottom: 8,
          fontFamily: "'Courier New', monospace",
        }}>
          {'>'} REFERENCES
        </div>
        {references.map((ref, idx) => (
          <Tag
            key={idx}
            style={{
              margin: '4px 4px 0 0',
              fontSize: 11,
              background: 'rgba(0, 255, 255, 0.1)',
              border: '1px solid rgba(0, 255, 255, 0.2)',
              color: 'var(--text-primary)',
            }}
          >
            {ref.doc_name} ({(ref.score * 100).toFixed(0)}%)
          </Tag>
        ))}
      </div>
    )
  }

  const MarkdownRenderer = ({ content }: { content: string }) => (
    <ReactMarkdown
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          const isInline = !match
          if (isInline) {
            return (
              <code
                style={{
                  background: 'rgba(0, 255, 255, 0.1)',
                  padding: '2px 6px',
                  borderRadius: 4,
                  color: 'var(--neon-cyan)',
                  fontFamily: "'Courier New', monospace",
                  fontSize: '0.9em',
                }}
                {...props}
              >
                {children}
              </code>
            )
          }
          return (
            <SyntaxHighlighter
              style={vscDarkPlus}
              language={match[1]}
              PreTag="div"
              customStyle={{
                margin: '12px 0',
                borderRadius: 8,
                border: '1px solid rgba(0, 255, 255, 0.2)',
                background: 'rgba(0, 0, 0, 0.5)',
              }}
            >
              {String(children).replace(/\n$/, '')}
            </SyntaxHighlighter>
          )
        },
        p({ children }) {
          return <p style={{ margin: '8px 0', lineHeight: 1.8 }}>{children}</p>
        },
        ul({ children }) {
          return <ul style={{ margin: '8px 0', paddingLeft: 20 }}>{children}</ul>
        },
        ol({ children }) {
          return <ol style={{ margin: '8px 0', paddingLeft: 20 }}>{children}</ol>
        },
        h1({ children }) {
          return <h1 style={{ margin: '16px 0 12px', color: 'var(--neon-cyan)', fontSize: '1.5em' }}>{children}</h1>
        },
        h2({ children }) {
          return <h2 style={{ margin: '14px 0 10px', color: 'var(--neon-cyan)', fontSize: '1.3em' }}>{children}</h2>
        },
        h3({ children }) {
          return <h3 style={{ margin: '12px 0 8px', color: 'var(--neon-cyan)', fontSize: '1.1em' }}>{children}</h3>
        },
        blockquote({ children }) {
          return (
            <blockquote style={{
              margin: '12px 0',
              padding: '12px 16px',
              borderLeft: '3px solid var(--neon-magenta)',
              background: 'rgba(255, 0, 255, 0.05)',
              borderRadius: '0 8px 8px 0',
            }}>
              {children}
            </blockquote>
          )
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 180px)' }}>
      <div
        className="cyber-card"
        style={{
          width: 280,
          marginRight: 16,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{
          padding: '16px',
          borderBottom: '1px solid rgba(0, 255, 255, 0.15)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span style={{
            color: 'var(--neon-cyan)',
            fontFamily: "'Orbitron', monospace",
            fontSize: 14,
          }}>
            会话列表
          </span>
          <Button
            type="primary"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setCreateConvVisible(true)}
            className="cyber-button"
            style={{ padding: '4px 12px', height: 28, fontSize: 12 }}
          >
            新建
          </Button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: '12px' }}>
          <List
            loading={convLoading}
            dataSource={conversations}
            locale={{ emptyText: <Empty description="暂无会话" /> }}
            renderItem={(conv) => (
              <List.Item
                style={{
                  cursor: 'pointer',
                  background: selectedConv?.id === conv.id ? 'rgba(0, 255, 255, 0.1)' : 'transparent',
                  borderRadius: 8,
                  padding: '12px',
                  marginBottom: 8,
                  border: selectedConv?.id === conv.id ? '1px solid rgba(0, 255, 255, 0.3)' : '1px solid transparent',
                  transition: 'all 0.3s',
                }}
                onClick={() => setSelectedConv(conv)}
                actions={[
                  <Button
                    key="del"
                    type="text"
                    size="small"
                    icon={<DeleteOutlined />}
                    style={{ color: 'var(--text-secondary)' }}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDeleteConv(conv.id)
                    }}
                  />,
                ]}
              >
                <List.Item.Meta
                  avatar={
                    <Avatar
                      size="small"
                      icon={<MessageOutlined />}
                      style={{
                        background: selectedConv?.id === conv.id
                          ? 'linear-gradient(135deg, var(--neon-cyan), var(--neon-magenta))'
                          : 'rgba(0, 255, 255, 0.2)',
                      }}
                    />
                  }
                  title={
                    <Text style={{
                      fontSize: 13,
                      color: selectedConv?.id === conv.id ? 'var(--neon-cyan)' : 'var(--text-primary)',
                    }}>
                      {conv.title}
                    </Text>
                  }
                  description={
                    <Text style={{ fontSize: 11, color: 'var(--text-secondary)' }} ellipsis>
                      {conv.last_message || '暂无消息'}
                    </Text>
                  }
                />
              </List.Item>
            )}
          />
        </div>
      </div>

      <div
        className="cyber-card"
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid rgba(0, 255, 255, 0.15)',
          color: 'var(--neon-cyan)',
          fontFamily: "'Orbitron', monospace",
          fontSize: 14,
        }}>
          {selectedConv ? selectedConv.title : '请选择会话'}
        </div>

        {!selectedConv ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Empty description="请从左侧选择会话或创建新会话" />
          </div>
        ) : (
          <>
            <div style={{ flex: 1, overflow: 'auto', padding: '24px' }}>
              {msgLoading ? (
                <div style={{ textAlign: 'center', padding: 40 }}>
                  <Spin />
                </div>
              ) : messages.length === 0 ? (
                <Empty description="暂无消息，发送第一条消息吧" style={{ marginTop: 80 }} />
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    style={{
                      display: 'flex',
                      justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      marginBottom: 24,
                    }}
                  >
                    {msg.role === 'assistant' && (
                      <Avatar
                        icon={<RobotOutlined />}
                        style={{
                          background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-magenta))',
                          marginRight: 12,
                          border: '2px solid rgba(0, 255, 255, 0.3)',
                        }}
                      />
                    )}
                    <div
                      style={{
                        maxWidth: '70%',
                        padding: '16px 20px',
                        borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                        background: msg.role === 'user'
                          ? 'linear-gradient(135deg, rgba(0, 255, 255, 0.2), rgba(255, 0, 255, 0.2))'
                          : 'rgba(15, 15, 25, 0.8)',
                        border: msg.role === 'user'
                          ? '1px solid rgba(0, 255, 255, 0.3)'
                          : '1px solid rgba(0, 255, 255, 0.1)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {msg.role === 'user' ? (
                        <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                      ) : (
                        <MarkdownRenderer content={msg.content} />
                      )}
                      {msg.role === 'assistant' && renderReferences(msg.references || [])}
                    </div>
                    {msg.role === 'user' && (
                      <Avatar
                        icon={<UserOutlined />}
                        style={{
                          background: 'linear-gradient(135deg, var(--neon-magenta), var(--neon-yellow))',
                          marginLeft: 12,
                          border: '2px solid rgba(255, 0, 255, 0.3)',
                        }}
                      />
                    )}
                  </div>
                ))
              )}
              {sending && (
                <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 24 }}>
                  <Avatar
                    icon={<RobotOutlined />}
                    style={{
                      background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-magenta))',
                      marginRight: 12,
                      border: '2px solid rgba(0, 255, 255, 0.3)',
                    }}
                  />
                  <div
                    style={{
                      maxWidth: '70%',
                      padding: '16px 20px',
                      borderRadius: '16px 16px 16px 4px',
                      background: 'rgba(15, 15, 25, 0.8)',
                      border: '1px solid rgba(0, 255, 255, 0.1)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {streamingContent ? (
                      <>
                        <MarkdownRenderer content={streamingContent} />
                        <span style={{ color: 'var(--neon-cyan)', fontWeight: 'bold' }}>▌</span>
                      </>
                    ) : (
                      <LoadingOutlined style={{ fontSize: 16, color: 'var(--neon-cyan)' }} />
                    )}
                    {renderReferences(streamingRefs)}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div style={{
              display: 'flex',
              gap: 12,
              borderTop: '1px solid rgba(0, 255, 255, 0.15)',
              padding: '24px',
            }}>
              <Input.TextArea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="输入消息..."
                autoSize={{ minRows: 1, maxRows: 4 }}
                className="cyber-input"
                onPressEnter={(e) => {
                  if (!e.shiftKey) {
                    e.preventDefault()
                    handleSend()
                  }
                }}
                disabled={sending}
                style={{ flex: 1 }}
              />
              <Button
                type="primary"
                danger={sending}
                icon={sending ? <LoadingOutlined /> : <SendOutlined />}
                onClick={sending ? handleStopStream : handleSend}
                disabled={sending ? false : !inputValue.trim()}
                className="cyber-button"
                style={{ minWidth: 100 }}
              >
                {sending ? '停止' : '发送'}
              </Button>
            </div>
          </>
        )}
      </div>

      <Modal
        title="新建会话"
        open={createConvVisible}
        onCancel={() => {
          setCreateConvVisible(false)
          setNewConvTitle('')
        }}
        onOk={handleCreateConv}
      >
        <Input
          placeholder="请输入会话标题"
          value={newConvTitle}
          onChange={(e) => setNewConvTitle(e.target.value)}
          onPressEnter={handleCreateConv}
        />
      </Modal>
    </div>
  )
}
