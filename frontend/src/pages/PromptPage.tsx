import { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  Select,
  message,
  Typography,
  Popconfirm,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, SendOutlined } from '@ant-design/icons'
import { promptApi } from '@/api'
import type { PromptTemplate } from '@/types'

const { Title } = Typography

export default function PromptPage() {
  const [prompts, setPrompts] = useState<PromptTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [testVisible, setTestVisible] = useState(false)
  const [testResult, setTestResult] = useState('')
  const [testLoading, setTestLoading] = useState(false)
  const [editingPrompt, setEditingPrompt] = useState<PromptTemplate | null>(null)
  const [form] = Form.useForm()
  const [testForm] = Form.useForm()

  const loadPrompts = async () => {
    setLoading(true)
    try {
      const res = await promptApi.list()
      if (res.code === 200) {
        setPrompts(res.data)
      }
    } catch {
      message.error('加载模板列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPrompts()
  }, [])

  const handleCreate = () => {
    setEditingPrompt(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (record: PromptTemplate) => {
    setEditingPrompt(record)
    form.setFieldsValue(record)
    setModalVisible(true)
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      if (values.variables && typeof values.variables === 'string') {
        values.variables = values.variables.split(',').map((v: string) => v.trim()).filter(Boolean)
      }
      if (editingPrompt) {
        await promptApi.update(editingPrompt.id, values)
        message.success('更新成功')
      } else {
        await promptApi.create(values)
        message.success('创建成功')
      }
      setModalVisible(false)
      loadPrompts()
    } catch {
      message.error('保存失败')
    }
  }

  const handleDelete = async (id: number) => {
    const res = await promptApi.delete(id)
    if (res.code === 200) {
      message.success('删除成功')
      loadPrompts()
    }
  }

  const handleSetDefault = async (id: number) => {
    const res = await promptApi.setDefault(id)
    if (res.code === 200) {
      message.success('设置成功')
      loadPrompts()
    }
  }

  const handleTest = async () => {
    setTestLoading(true)
    setTestResult('')
    try {
      const values = await testForm.validateFields()
      const res = await promptApi.test(values.content, values.variables || {})
      if (res.code === 200 && res.data) {
        setTestResult(res.data.result)
      }
    } catch {
      message.error('测试失败')
    } finally {
      setTestLoading(false)
    }
  }

  const columns = [
    {
      title: '模板名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '变量',
      dataIndex: 'variables',
      key: 'variables',
      render: (variables: string[]) => (
        <Space wrap>
          {variables?.map((v) => (
            <Tag key={v} color="blue">
              {v}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '状态',
      key: 'status',
      render: (_: unknown, record: PromptTemplate) => (
        <Tag color={record.is_default ? 'green' : 'default'}>
          {record.is_default ? '默认' : '普通'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: PromptTemplate) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          {!record.is_default && (
            <Button type="link" size="small" onClick={() => handleSetDefault(record.id)}>
              设为默认
            </Button>
          )}
          <Popconfirm title="确认删除此模板？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>
        提示词模板管理
      </Title>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <span />
          <Space>
            <Button icon={<SendOutlined />} onClick={() => setTestVisible(true)}>
              测试模板
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              新建模板
            </Button>
          </Space>
        </div>

        <Table columns={columns} dataSource={prompts} rowKey="id" loading={loading} />
      </Card>

      <Modal
        title={editingPrompt ? '编辑模板' : '新建模板'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={handleSave}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="模板名称" rules={[{ required: true, message: '请输入模板名称' }]}>
            <Input placeholder="请输入模板名称" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="请输入模板描述" />
          </Form.Item>
          <Form.Item name="content" label="模板内容" rules={[{ required: true, message: '请输入模板内容' }]}>
            <Input.TextArea rows={6} placeholder="输入模板内容，使用 {{变量名}} 定义变量" />
          </Form.Item>
          <Form.Item name="variables" label="变量列表">
            <Select
              mode="tags"
              placeholder="输入变量名后回车"
              tokenSeparators={[',']}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="测试模板"
        open={testVisible}
        onCancel={() => {
          setTestVisible(false)
          setTestResult('')
        }}
        footer={null}
        width={600}
      >
        <Form form={testForm} layout="vertical">
          <Form.Item name="content" label="模板内容" rules={[{ required: true, message: '请输入模板内容' }]}>
            <Input.TextArea rows={4} placeholder="输入模板内容" />
          </Form.Item>
          <Form.Item name="variables" label="变量值 (JSON格式)">
            <Input.TextArea rows={2} placeholder='{"variable1": "value1"}' />
          </Form.Item>
          <Button type="primary" onClick={handleTest} loading={testLoading}>
            测试
          </Button>
        </Form>
        {testResult && (
          <Card title="测试结果" style={{ marginTop: 16 }}>
            <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{testResult}</pre>
          </Card>
        )}
      </Modal>
    </div>
  )
}
