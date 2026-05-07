import { useState, useEffect } from 'react'
import { Card, Tabs, Form, Input, Select, Switch, Slider, Button, message, Typography, Spin } from 'antd'
import { SaveOutlined } from '@ant-design/icons'
import { configApi } from '@/api'

const { Title } = Typography

export default function ConfigPage() {
  const [modelForm] = Form.useForm()
  const [retrievalForm] = Form.useForm()
  const [agentForm] = Form.useForm()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const loadConfigs = async () => {
      try {
        const [modelRes, retrievalRes, agentRes] = await Promise.all([
          configApi.getModel(),
          configApi.getRetrieval(),
          configApi.getAgent(),
        ])
        if (modelRes.code === 200 && modelRes.data) {
          modelForm.setFieldsValue(modelRes.data)
        }
        if (retrievalRes.code === 200 && retrievalRes.data) {
          retrievalForm.setFieldsValue(retrievalRes.data)
        }
        if (agentRes.code === 200 && agentRes.data) {
          agentForm.setFieldsValue(agentRes.data)
        }
      } catch {
        message.error('加载配置失败')
      } finally {
        setLoading(false)
      }
    }
    loadConfigs()
  }, [])

  const handleSaveModel = async () => {
    setSaving(true)
    try {
      const values = await modelForm.validateFields()
      const res = await configApi.saveModel(values)
      if (res.code === 200) {
        message.success('模型配置保存成功')
      }
    } catch {
      message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveRetrieval = async () => {
    setSaving(true)
    try {
      const values = await retrievalForm.validateFields()
      const res = await configApi.saveRetrieval(values)
      if (res.code === 200) {
        message.success('检索配置保存成功')
      }
    } catch {
      message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAgent = async () => {
    setSaving(true)
    try {
      const values = await agentForm.validateFields()
      const res = await configApi.saveAgent(values)
      if (res.code === 200) {
        message.success('Agent配置保存成功')
      }
    } catch {
      message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    )
  }

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>
        系统配置
      </Title>

      <Tabs
        defaultActiveKey="model"
        items={[
          {
            key: 'model',
            label: '模型配置',
            children: (
              <Card>
                <Form form={modelForm} layout="vertical" style={{ maxWidth: 600 }}>
                  <Form.Item name="provider" label="模型提供商" rules={[{ required: true }]}>
                    <Select
                      options={[
                        { label: 'OpenAI', value: 'openai' },
                        { label: 'Azure OpenAI', value: 'azure' },
                        { label: 'Ollama', value: 'ollama' },
                        { label: '通义千问', value: 'qwen' },
                        { label: '百度文心', value: 'baidu' },
                        { label: '智谱AI', value: 'zhipu' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="model_name" label="模型名称" rules={[{ required: true }]}>
                    <Input placeholder="如 gpt-4o, qwen-plus" />
                  </Form.Item>
                  <Form.Item name="api_key" label="API Key" rules={[{ required: true }]}>
                    <Input.Password placeholder="输入 API Key" />
                  </Form.Item>
                  <Form.Item name="base_url" label="API Base URL">
                    <Input placeholder="留空使用默认地址，或输入自定义地址" />
                  </Form.Item>
                  <Form.Item name="temperature" label="温度">
                    <Slider min={0} max={2} step={0.1} marks={{ 0: '0', 1: '1', 2: '2' }} />
                  </Form.Item>
                  <Form.Item name="max_tokens" label="最大Token数">
                    <Slider min={256} max={8192} step={256} marks={{ 256: '256', 4096: '4K', 8192: '8K' }} />
                  </Form.Item>
                  <Form.Item name="top_p" label="Top P">
                    <Slider min={0} max={1} step={0.05} marks={{ 0: '0', 0.5: '0.5', 1: '1' }} />
                  </Form.Item>
                  <Button type="primary" icon={<SaveOutlined />} onClick={handleSaveModel} loading={saving}>
                    保存模型配置
                  </Button>
                </Form>
              </Card>
            ),
          },
          {
            key: 'retrieval',
            label: '检索配置',
            children: (
              <Card>
                <Form form={retrievalForm} layout="vertical" style={{ maxWidth: 600 }}>
                  <Form.Item name="top_k" label="Top K">
                    <Slider min={1} max={20} step={1} marks={{ 1: '1', 5: '5', 10: '10', 20: '20' }} />
                  </Form.Item>
                  <Form.Item name="similarity_threshold" label="相似度阈值">
                    <Slider min={0} max={1} step={0.05} marks={{ 0: '0', 0.5: '0.5', 1: '1' }} />
                  </Form.Item>
                  <Form.Item name="mode" label="检索模式">
                    <Select
                      options={[
                        { label: '向量检索', value: 'vector' },
                        { label: '混合检索', value: 'hybrid' },
                        { label: '关键词检索', value: 'keyword' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="chunk_size" label="分块大小">
                    <Slider min={128} max={2048} step={128} marks={{ 128: '128', 512: '512', 1024: '1024', 2048: '2048' }} />
                  </Form.Item>
                  <Form.Item name="reranker_model" label="Reranker模型">
                    <Select
                      allowClear
                      options={[
                        { label: 'bge-reranker-v2-m3', value: 'bge-reranker-v2-m3' },
                        { label: 'bge-reranker-large', value: 'bge-reranker-large' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="reranker_top_n" label="Reranker Top N">
                    <Slider min={1} max={10} step={1} />
                  </Form.Item>
                  <Form.Item name="enable_reranker" label="启用Reranker" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Button type="primary" icon={<SaveOutlined />} onClick={handleSaveRetrieval} loading={saving}>
                    保存检索配置
                  </Button>
                </Form>
              </Card>
            ),
          },
          {
            key: 'agent',
            label: 'Agent配置',
            children: (
              <Card>
                <Form form={agentForm} layout="vertical" style={{ maxWidth: 600 }}>
                  <Form.Item name="routing_strategy" label="路由策略">
                    <Select
                      options={[
                        { label: '自动路由', value: 'auto' },
                        { label: '仅RAG', value: 'rag_only' },
                        { label: '仅LLM', value: 'llm_only' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="max_rounds" label="最大轮次">
                    <Slider min={1} max={10} step={1} marks={{ 1: '1', 3: '3', 5: '5', 10: '10' }} />
                  </Form.Item>
                  <Form.Item name="enable_audit" label="启用审计" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Form.Item name="enable_sensitive_filter" label="敏感词过滤" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Form.Item name="enable_desensitization" label="数据脱敏" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Form.Item name="timeout_seconds" label="超时时间(秒)">
                    <Slider min={10} max={300} step={10} marks={{ 10: '10s', 60: '60s', 120: '120s', 300: '300s' }} />
                  </Form.Item>
                  <Button type="primary" icon={<SaveOutlined />} onClick={handleSaveAgent} loading={saving}>
                    保存Agent配置
                  </Button>
                </Form>
              </Card>
            ),
          },
        ]}
      />
    </div>
  )
}
