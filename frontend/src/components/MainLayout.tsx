import { useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu, Avatar, Dropdown } from 'antd'
import {
  DashboardOutlined,
  DatabaseOutlined,
  MessageOutlined,
  FileTextOutlined,
  TeamOutlined,
  SettingOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores/authStore'
import type { MenuProps } from 'antd'

const { Header, Sider, Content } = Layout

const menuItems: MenuProps['items'] = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '数据看板' },
  { key: '/knowledge', icon: <DatabaseOutlined />, label: '知识库管理' },
  { key: '/chat', icon: <MessageOutlined />, label: 'RAG问答' },
  { key: '/prompts', icon: <FileTextOutlined />, label: 'Prompt管理' },
  { key: '/rbac', icon: <TeamOutlined />, label: '权限管理' },
  { key: '/config', icon: <SettingOutlined />, label: '系统配置' },
]

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()

  const userMenuItems: MenuProps['items'] = [
    { key: 'profile', icon: <UserOutlined />, label: '个人信息' },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: () => {
        logout()
        navigate('/login')
      },
    },
  ]

  const getSelectedKey = () => {
    const path = location.pathname
    if (path === '/') return '/dashboard'
    return path
  }

  return (
    <Layout style={{ minHeight: '100vh', background: 'var(--bg-dark)' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        style={{
          background: 'rgba(10, 10, 20, 0.95)',
          borderRight: '1px solid rgba(0, 255, 255, 0.1)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--neon-cyan)',
            fontSize: collapsed ? 14 : 16,
            fontWeight: 700,
            fontFamily: "'Orbitron', 'Courier New', monospace",
            letterSpacing: 2,
            borderBottom: '1px solid rgba(0, 255, 255, 0.15)',
            textShadow: '0 0 10px rgba(0, 255, 255, 0.5)',
            position: 'relative',
          }}
        >
          <div style={{
            position: 'absolute',
            bottom: -1,
            left: 0,
            right: 0,
            height: 2,
            background: 'linear-gradient(90deg, transparent, var(--neon-cyan), transparent)',
          }} />
          {collapsed ? 'RAG' : 'AI知识问答系统'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[getSelectedKey()]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{
            borderRight: 0,
            background: 'transparent',
          }}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            background: 'rgba(10, 10, 20, 0.95)',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(0, 255, 255, 0.15)',
            position: 'relative',
          }}
        >
          <div
            onClick={() => setCollapsed(!collapsed)}
            style={{
              fontSize: 18,
              cursor: 'pointer',
              color: 'var(--neon-cyan)',
              transition: 'all 0.3s',
            }}
          >
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{
              color: 'var(--text-secondary)',
              fontSize: 12,
              fontFamily: "'Courier New', monospace",
            }}>
              {'>'} SYSTEM ONLINE
            </div>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                <Avatar style={{
                  background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-magenta))',
                  border: '2px solid rgba(0, 255, 255, 0.3)',
                }}>
                  {user?.username?.[0]?.toUpperCase() || 'U'}
                </Avatar>
                <span style={{ color: 'var(--text-primary)' }}>{user?.username || '管理员'}</span>
              </div>
            </Dropdown>
          </div>
        </Header>

        <Content
          style={{
            margin: 24,
            overflow: 'auto',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
