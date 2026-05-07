import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, message, Typography } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { useAuthStore } from '@/stores/authStore'
import { authApi } from '@/api'
import type { LoginParams } from '@/types'
import ParticleBackground from '@/components/ParticleBackground'

const { Title, Text } = Typography

export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const onFinish = async (values: LoginParams) => {
    setLoading(true)
    try {
      const res = await authApi.login(values)
      if (res.code === 200 && res.data) {
        login(res.data.user, res.data.token)
        message.success('登录成功')
        navigate('/')
      } else {
        message.error(res.message || '登录失败')
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } }
      message.error(error.response?.data?.detail || '用户名或密码错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="scanlines grid-bg" style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 50%, #0a0a0f 100%)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <ParticleBackground />
      
      <div style={{
        position: 'relative',
        zIndex: 10,
        width: '100%',
        maxWidth: 480,
        padding: '0 24px',
      }}>
        <div style={{
          textAlign: 'center',
          marginBottom: 48,
        }}>
          <div style={{
            fontSize: 14,
            color: 'var(--neon-cyan)',
            marginBottom: 8,
            letterSpacing: 4,
            textTransform: 'uppercase',
            textShadow: '0 0 10px rgba(0, 255, 255, 0.5)',
          }}>
            {'< RAG SYSTEM v2.0 >'}
          </div>
          <Title level={2} style={{
            color: 'var(--text-primary)',
            fontFamily: "'Orbitron', 'Courier New', monospace",
            fontWeight: 700,
            letterSpacing: 2,
            margin: 0,
          }}>
            <span className="neon-text">AI智能问答</span>
          </Title>
          <Text style={{
            color: 'var(--text-secondary)',
            fontSize: 16,
            display: 'block',
            marginTop: 8,
          }}>
            企业级知识库智能问答平台
          </Text>
        </div>

        <div className="cyber-card" style={{
          padding: '48px 40px',
          position: 'relative',
        }}>
          <div style={{
            position: 'absolute',
            top: -1,
            left: 0,
            right: 0,
            height: 2,
            background: 'linear-gradient(90deg, transparent, var(--neon-cyan), var(--neon-magenta), transparent)',
          }} />
          
          <Form layout="vertical" onFinish={onFinish} autoComplete="off">
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input
                prefix={<UserOutlined style={{ color: 'var(--neon-cyan)' }} />}
                placeholder="用户名"
                size="large"
                className="cyber-input"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: 'var(--neon-cyan)' }} />}
                placeholder="密码"
                size="large"
                className="cyber-input"
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 16, marginTop: 32 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                block
                size="large"
                className="cyber-button"
                style={{
                  height: 48,
                  fontSize: 16,
                }}
              >
                {loading ? '正在连接...' : '进入系统'}
              </Button>
            </Form.Item>
          </Form>

          <div style={{
            textAlign: 'center',
            marginTop: 24,
            padding: '16px 0 0',
            borderTop: '1px solid rgba(0, 255, 255, 0.1)',
          }}>
            <Text style={{
              color: 'var(--text-secondary)',
              fontSize: 12,
              fontFamily: "'Courier New', monospace",
            }}>
              {'>'} 演示账号: admin / admin123 {'<'}
            </Text>
          </div>
        </div>

        <div style={{
          textAlign: 'center',
          marginTop: 32,
          color: 'var(--text-secondary)',
          fontSize: 11,
          opacity: 0.6,
          letterSpacing: 2,
        }}>
          POWERED BY QUANTUM NEURAL NETWORKS
        </div>
      </div>
    </div>
  )
}
