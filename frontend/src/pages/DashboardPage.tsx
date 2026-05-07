import { useState, useEffect } from 'react'
import { Col, Row, Statistic, Typography, Spin } from 'antd'
import {
  FileTextOutlined,
  MessageOutlined,
  UserOutlined,
  BlockOutlined,
  LikeOutlined,
  DislikeOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons'
import ReactECharts from 'echarts-for-react'
import { dashboardApi } from '@/api'
import type { DashboardStats } from '@/types'

const { Title } = Typography

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    dashboardApi.getStats().then((res) => {
      if (res.code === 200 && res.data) {
        setStats(res.data)
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    )
  }

  if (!stats) return null

  const conversationChartOption = {
    tooltip: { trigger: 'axis' as const },
    xAxis: {
      type: 'category' as const,
      data: stats.daily_conversations.map((d) => d.date),
      axisLine: { lineStyle: { color: 'rgba(0, 255, 255, 0.3)' } },
      axisLabel: { color: 'var(--text-secondary)' },
    },
    yAxis: {
      type: 'value' as const,
      axisLine: { lineStyle: { color: 'rgba(0, 255, 255, 0.3)' } },
      splitLine: { lineStyle: { color: 'rgba(0, 255, 255, 0.1)' } },
    },
    series: [
      {
        data: stats.daily_conversations.map((d) => d.count),
        type: 'line' as const,
        smooth: true,
        areaStyle: {
          opacity: 0.3,
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0, 255, 255, 0.5)' },
              { offset: 1, color: 'rgba(0, 255, 255, 0)' },
            ],
          },
        },
        itemStyle: { color: '#00ffff' },
      },
    ],
  }

  const tokenChartOption = {
    tooltip: { trigger: 'axis' as const },
    xAxis: {
      type: 'category' as const,
      data: stats.token_usage.map((d) => d.date),
      axisLine: { lineStyle: { color: 'rgba(0, 255, 255, 0.3)' } },
      axisLabel: { color: 'var(--text-secondary)' },
    },
    yAxis: {
      type: 'value' as const,
      axisLine: { lineStyle: { color: 'rgba(0, 255, 255, 0.3)' } },
      splitLine: { lineStyle: { color: 'rgba(0, 255, 255, 0.1)' } },
    },
    series: [
      {
        data: stats.token_usage.map((d) => d.count),
        type: 'bar' as const,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#ff00ff' },
              { offset: 1, color: '#00ffff' },
            ],
          },
          borderRadius: [4, 4, 0, 0],
        },
      },
    ],
  }

  return (
    <div className="grid-bg" style={{ minHeight: '100%', padding: '0 8px' }}>
      <div style={{ marginBottom: 32 }}>
        <div style={{
          fontSize: 12,
          color: 'var(--neon-cyan)',
          letterSpacing: 3,
          marginBottom: 8,
          fontFamily: "'Courier New', monospace",
        }}>
          {'>'} DASHBOARD_MODULE
        </div>
        <Title level={4} style={{
          color: 'var(--text-primary)',
          fontFamily: "'Orbitron', 'Courier New', monospace",
          margin: 0,
        }}>
          数据看板
        </Title>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>文档总数</span>}
              value={stats.total_documents}
              prefix={<FileTextOutlined style={{ color: '#00ffff' }} />}
              valueStyle={{ color: '#00ffff', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>文档块数</span>}
              value={stats.total_chunks}
              prefix={<BlockOutlined style={{ color: '#00ff80' }} />}
              valueStyle={{ color: '#00ff80', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>对话次数</span>}
              value={stats.total_conversations}
              prefix={<MessageOutlined style={{ color: '#ff00ff' }} />}
              valueStyle={{ color: '#ff00ff', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>用户数</span>}
              value={stats.total_users}
              prefix={<UserOutlined style={{ color: '#ffff00' }} />}
              valueStyle={{ color: '#ffff00', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>平均响应时间</span>}
              value={stats.avg_response_time}
              suffix="秒"
              prefix={<ClockCircleOutlined style={{ color: '#ffff00' }} />}
              valueStyle={{
                color: stats.avg_response_time < 3 ? '#00ff80' : '#ff00ff',
                fontFamily: "'Orbitron', monospace",
              }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>解析成功率</span>}
              value={stats.parse_success_rate}
              suffix="%"
              prefix={<CheckCircleOutlined style={{ color: '#00ff80' }} />}
              valueStyle={{ color: '#00ff80', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>好评数</span>}
              value={stats.feedback_distribution.positive}
              prefix={<LikeOutlined style={{ color: '#00ff80' }} />}
              valueStyle={{ color: '#00ff80', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <Statistic
              title={<span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>差评数</span>}
              value={stats.feedback_distribution.negative}
              prefix={<DislikeOutlined style={{ color: '#ff00ff' }} />}
              valueStyle={{ color: '#ff00ff', fontFamily: "'Orbitron', monospace" }}
            />
          </div>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <div style={{
              marginBottom: 16,
              color: 'var(--neon-cyan)',
              fontSize: 14,
              fontWeight: 600,
              fontFamily: "'Orbitron', monospace",
            }}>
              每日对话量趋势
            </div>
            <ReactECharts option={conversationChartOption} style={{ height: 300 }} />
          </div>
        </Col>
        <Col xs={24} lg={12}>
          <div className="cyber-card" style={{ padding: '24px' }}>
            <div style={{
              marginBottom: 16,
              color: 'var(--neon-magenta)',
              fontSize: 14,
              fontWeight: 600,
              fontFamily: "'Orbitron', monospace",
            }}>
              Token消耗趋势
            </div>
            <ReactECharts option={tokenChartOption} style={{ height: 300 }} />
          </div>
        </Col>
      </Row>
    </div>
  )
}
