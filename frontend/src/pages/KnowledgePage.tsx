import { useState, useEffect, useCallback } from 'react'
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Input,
  Modal,
  Form,
  Upload,
  message,
  Typography,
  Progress,
  Tabs,
} from 'antd'
import {
  PlusOutlined,
  UploadOutlined,
  DeleteOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FilePptOutlined,
} from '@ant-design/icons'
import { knowledgeBaseApi, documentApi } from '@/api'
import type { KnowledgeBase, Document } from '@/types'
import type { UploadProps } from 'antd'

const { Title } = Typography

const fileTypeIcon: Record<string, React.ReactNode> = {
  pdf: <FilePdfOutlined style={{ color: '#ff4d4f' }} />,
  docx: <FileWordOutlined style={{ color: '#1677ff' }} />,
  xlsx: <FileExcelOutlined style={{ color: '#52c41a' }} />,
  txt: <FilePdfOutlined style={{ color: '#666' }} />,
  md: <FilePdfOutlined style={{ color: '#666' }} />,
  png: <FileImageOutlined style={{ color: '#722ed1' }} />,
  jpg: <FileImageOutlined style={{ color: '#722ed1' }} />,
  jpeg: <FileImageOutlined style={{ color: '#722ed1' }} />,
  gif: <FileImageOutlined style={{ color: '#722ed1' }} />,
  webp: <FileImageOutlined style={{ color: '#722ed1' }} />,
  bmp: <FileImageOutlined style={{ color: '#722ed1' }} />,
}

const statusMap: Record<string, { color: string; text: string }> = {
  completed: { color: 'success', text: '已完成' },
  processing: { color: 'processing', text: '处理中' },
  parsing: { color: 'processing', text: '解析中' },
  embedding: { color: 'processing', text: '向量化中' },
  pending: { color: 'default', text: '待处理' },
  failed: { color: 'error', text: '失败' },
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function KnowledgePage() {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([])
  const [selectedKB, setSelectedKB] = useState<KnowledgeBase | null>(null)
  const [documents, setDocuments] = useState<Document[]>([])
  const [kbLoading, setKbLoading] = useState(true)
  const [docLoading, setDocLoading] = useState(false)
  const [createKBVisible, setCreateKBVisible] = useState(false)
  const [uploadVisible, setUploadVisible] = useState(false)
  const [form] = Form.useForm()
  const [uploadFiles, setUploadFiles] = useState<File[]>([])

  const loadKnowledgeBases = useCallback(async () => {
    setKbLoading(true)
    try {
      const res = await knowledgeBaseApi.list()
      if (res.code === 200) {
        setKnowledgeBases(res.data)
        if (res.data.length > 0 && !selectedKB) {
          setSelectedKB(res.data[0])
        }
      }
    } catch {
      message.error('加载知识库列表失败')
    } finally {
      setKbLoading(false)
    }
  }, [selectedKB])

  const loadDocuments = useCallback(async (kbId: number) => {
    setDocLoading(true)
    try {
      const res = await documentApi.list(kbId)
      if (res.code === 200) {
        setDocuments(res.data)
      }
    } catch {
      message.error('加载文档列表失败')
    } finally {
      setDocLoading(false)
    }
  }, [])

  useEffect(() => {
    loadKnowledgeBases()
  }, [])

  useEffect(() => {
    if (selectedKB) {
      loadDocuments(selectedKB.id)
    }
  }, [selectedKB, loadDocuments])

  const handleCreateKB = async () => {
    try {
      const values = await form.validateFields()
      const res = await knowledgeBaseApi.create(values)
      if (res.code === 200) {
        message.success('知识库创建成功')
        setCreateKBVisible(false)
        form.resetFields()
        loadKnowledgeBases()
      }
    } catch {
      message.error('创建失败')
    }
  }

  const handleDeleteKB = async (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '删除知识库将同时删除其下所有文档，确定要删除吗？',
      onOk: async () => {
        const res = await knowledgeBaseApi.delete(id)
        if (res.code === 200) {
          message.success('删除成功')
          if (selectedKB?.id === id) {
            setSelectedKB(null)
            setDocuments([])
          }
          loadKnowledgeBases()
        }
      },
    })
  }

  const handleUpload = async () => {
    if (!selectedKB || uploadFiles.length === 0) return
    let successCount = 0
    for (const file of uploadFiles) {
      try {
        const res = await documentApi.upload(selectedKB.id, file)
        if (res.code === 200) successCount++
      } catch (err: unknown) {
        const error = err as { response?: { data?: { detail?: string } } }
        message.error(`${file.name} 上传失败: ${error.response?.data?.detail || '服务器错误'}`)
      }
    }
    if (successCount > 0) {
      message.success(`成功上传 ${successCount}/${uploadFiles.length} 个文件`)
    }
    setUploadVisible(false)
    setUploadFiles([])
    if (selectedKB) loadDocuments(selectedKB.id)
  }

  const handleDeleteDoc = async (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除该文档吗？',
      onOk: async () => {
        const res = await documentApi.delete(id)
        if (res.code === 200) {
          message.success('删除成功')
          if (selectedKB) loadDocuments(selectedKB.id)
        }
      },
    })
  }

  const kbColumns = [
    {
      title: '知识库名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: KnowledgeBase) => (
        <a onClick={() => setSelectedKB(record)}>{name}</a>
      ),
    },
    {
      title: '文档数',
      dataIndex: 'document_count',
      key: 'document_count',
      width: 80,
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 180,
      render: (t: string) => t ? new Date(t).toLocaleString('zh-CN') : '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (_: unknown, record: KnowledgeBase) => (
        <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteKB(record.id)}>
          删除
        </Button>
      ),
    },
  ]

  const docColumns = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      render: (filename: string, record: Document) => (
        <Space>
          {fileTypeIcon[record.file_type] || <FilePdfOutlined />}
          {filename}
        </Space>
      ),
    },
    {
      title: '大小',
      dataIndex: 'file_size',
      key: 'file_size',
      width: 100,
      render: (size: number) => size ? formatFileSize(size) : '-',
    },
    {
      title: '分块数',
      dataIndex: 'chunk_count',
      key: 'chunk_count',
      width: 80,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string, record: Document) => {
        const s = statusMap[status]
        if (status === 'processing' || status === 'parsing' || status === 'embedding') {
          return <Progress percent={Math.round(record.progress * 100)} size="small" />
        }
        return <Tag color={s?.color}>{s?.text || status}</Tag>
      },
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 180,
      render: (t: string) => t ? new Date(t).toLocaleString('zh-CN') : '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_: unknown, record: Document) => (
        <Space>
          <Button type="link" size="small" icon={<EyeOutlined />}>
            查看
          </Button>
          <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteDoc(record.id)}>
            删除
          </Button>
        </Space>
      ),
    },
  ]

  const uploadProps: UploadProps = {
    multiple: true,
    accept: '.pdf,.docx,.xlsx,.txt,.md,.png,.jpg,.jpeg,.gif,.webp,.bmp',
    beforeUpload: (_file, fileList) => {
      setUploadFiles(fileList.map((f) => f as unknown as File))
      return false
    },
    onRemove: (file) => {
      setUploadFiles((prev) => prev.filter((f) => f.name !== file.name))
    },
  }

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>
        知识库管理
      </Title>

      <Tabs
        defaultActiveKey="documents"
        items={[
          {
            key: 'documents',
            label: '文档管理',
            children: (
              <div>
                <Card style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                    <Space>
                      <span style={{ fontWeight: 600 }}>
                        当前知识库：{selectedKB?.name || '请选择'}
                      </span>
                    </Space>
                    <Space>
                      <Button
                        type="primary"
                        icon={<UploadOutlined />}
                        onClick={() => setUploadVisible(true)}
                        disabled={!selectedKB}
                      >
                        上传文档
                      </Button>
                    </Space>
                  </div>

                  <Table
                    columns={docColumns}
                    dataSource={documents}
                    rowKey="id"
                    loading={docLoading}
                    pagination={{ pageSize: 10 }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'bases',
            label: '知识库列表',
            children: (
              <Card>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setCreateKBVisible(true)}
                  >
                    新建知识库
                  </Button>
                </div>
                <Table
                  columns={kbColumns}
                  dataSource={knowledgeBases}
                  rowKey="id"
                  loading={kbLoading}
                  pagination={false}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title="新建知识库"
        open={createKBVisible}
        onCancel={() => setCreateKBVisible(false)}
        onOk={handleCreateKB}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="知识库名称"
            rules={[{ required: true, message: '请输入知识库名称' }]}
          >
            <Input placeholder="请输入知识库名称" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} placeholder="请输入知识库描述" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="上传文档"
        open={uploadVisible}
        onCancel={() => {
          setUploadVisible(false)
          setUploadFiles([])
        }}
        onOk={handleUpload}
        okButtonProps={{ disabled: uploadFiles.length === 0 }}
        width={600}
        styles={{
          body: { maxHeight: '60vh', overflowY: 'auto' },
          footer: { borderTop: '1px solid rgba(0,255,255,0.15)', paddingTop: 16 },
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => { setUploadVisible(false); setUploadFiles([]); }}
            style={{
              color: '#e0e0ff',
              borderColor: 'rgba(0,255,255,0.3)',
              background: 'rgba(0,255,255,0.05)',
            }}
          >
            取消
          </Button>,
          <Button
            key="submit"
            type="primary"
            disabled={uploadFiles.length === 0}
            onClick={handleUpload}
            style={{
              background: 'linear-gradient(90deg, rgba(0,255,255,0.3), rgba(255,0,255,0.3))',
              borderColor: '#00ffff',
              color: '#00ffff',
              fontWeight: 600,
            }}
          >
            确定
          </Button>,
        ]}
      >
        <Upload.Dragger {...uploadProps} style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 48, color: '#1677ff', marginBottom: 8 }}>
            <UploadOutlined />
          </p>
          <p>点击或拖拽文件到此区域上传</p>
          <p style={{ color: '#999' }}>
            支持 PDF、Word、Excel、图片格式
          </p>
        </Upload.Dragger>
      </Modal>
    </div>
  )
}
