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
  Tabs,
  Popconfirm,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { rbacApi } from '@/api'
import type { Role, User } from '@/types'

const { Title } = Typography

const allPermissions = [
  'kb:create', 'kb:read', 'kb:update', 'kb:delete',
  'doc:upload', 'doc:read', 'doc:delete',
  'chat:read', 'chat:message',
  'prompt:read', 'prompt:create', 'prompt:update', 'prompt:delete',
  'user:read', 'user:create', 'user:update', 'user:delete',
  'role:read', 'role:create', 'role:update', 'role:delete',
  'config:read', 'config:update',
]

export default function RBACPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [roleLoading, setRoleLoading] = useState(true)
  const [userLoading, setUserLoading] = useState(true)
  const [roleModalVisible, setRoleModalVisible] = useState(false)
  const [userModalVisible, setUserModalVisible] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [roleForm] = Form.useForm()
  const [userForm] = Form.useForm()

  const loadRoles = async () => {
    setRoleLoading(true)
    try {
      const res = await rbacApi.getRoles()
      if (res.code === 200) setRoles(res.data)
    } catch {
      message.error('加载角色列表失败')
    } finally {
      setRoleLoading(false)
    }
  }

  const loadUsers = async () => {
    setUserLoading(true)
    try {
      const res = await rbacApi.getUsers()
      if (res.code === 200) setUsers(res.data)
    } catch {
      message.error('加载用户列表失败')
    } finally {
      setUserLoading(false)
    }
  }

  useEffect(() => {
    loadRoles()
    loadUsers()
  }, [])

  const handleCreateRole = () => {
    setEditingRole(null)
    roleForm.resetFields()
    setRoleModalVisible(true)
  }

  const handleEditRole = (record: Role) => {
    setEditingRole(record)
    roleForm.setFieldsValue(record)
    setRoleModalVisible(true)
  }

  const handleSaveRole = async () => {
    try {
      const values = await roleForm.validateFields()
      if (editingRole) {
        await rbacApi.updateRole(editingRole.id, values)
        message.success('更新成功')
      } else {
        await rbacApi.createRole(values)
        message.success('创建成功')
      }
      setRoleModalVisible(false)
      loadRoles()
    } catch {
      message.error('保存失败')
    }
  }

  const handleDeleteRole = async (id: number) => {
    const res = await rbacApi.deleteRole(id)
    if (res.code === 200) {
      message.success('删除成功')
      loadRoles()
    }
  }

  const handleCreateUser = () => {
    setEditingUser(null)
    userForm.resetFields()
    setUserModalVisible(true)
  }

  const handleSaveUser = async () => {
    try {
      const values = await userForm.validateFields()
      if (editingUser) {
        await rbacApi.updateUser(editingUser.id, values)
        message.success('更新成功')
      } else {
        await rbacApi.createUser(values)
        message.success('创建成功')
      }
      setUserModalVisible(false)
      loadUsers()
    } catch {
      message.error('保存失败')
    }
  }

  const handleDeleteUser = async (id: number) => {
    const res = await rbacApi.deleteUser(id)
    if (res.code === 200) {
      message.success('删除成功')
      loadUsers()
    }
  }

  const roleColumns = [
    {
      title: '角色名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <Tag color="blue">{name}</Tag>,
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: '权限数',
      key: 'permCount',
      render: (_: unknown, record: Role) => record.permissions?.length || 0,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: Role) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEditRole(record)}>
            编辑
          </Button>
          <Popconfirm title="确认删除此角色？" onConfirm={() => handleDeleteRole(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const userColumns = [
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => <Tag color="green">{role}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active: boolean) => (
        <Tag color={active !== false ? 'success' : 'default'}>
          {active !== false ? '正常' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: User) => (
        <Space>
          <Popconfirm title="确认删除此用户？" onConfirm={() => handleDeleteUser(record.id)}>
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
        权限管理
      </Title>

      <Tabs
        defaultActiveKey="roles"
        items={[
          {
            key: 'roles',
            label: '角色管理',
            children: (
              <Card>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateRole}>
                    新建角色
                  </Button>
                </div>
                <Table columns={roleColumns} dataSource={roles} rowKey="id" loading={roleLoading} />
              </Card>
            ),
          },
          {
            key: 'users',
            label: '用户管理',
            children: (
              <Card>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateUser}>
                    新建用户
                  </Button>
                </div>
                <Table columns={userColumns} dataSource={users} rowKey="id" loading={userLoading} />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={editingRole ? '编辑角色' : '新建角色'}
        open={roleModalVisible}
        onCancel={() => setRoleModalVisible(false)}
        onOk={handleSaveRole}
        width={600}
      >
        <Form form={roleForm} layout="vertical">
          <Form.Item name="name" label="角色名称" rules={[{ required: true, message: '请输入角色名称' }]}>
            <Input placeholder="请输入角色名称" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="请输入角色描述" />
          </Form.Item>
          <Form.Item name="permissions" label="权限">
            <Select
              mode="multiple"
              placeholder="选择权限"
              options={allPermissions.map((p) => ({ label: p, value: p }))}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="新建用户"
        open={userModalVisible}
        onCancel={() => setUserModalVisible(false)}
        onOk={handleSaveUser}
      >
        <Form form={userForm} layout="vertical">
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, type: 'email', message: '请输入有效邮箱' }]}>
            <Input placeholder="请输入邮箱" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: !editingUser, message: '请输入密码' }]}>
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true, message: '请选择角色' }]}>
            <Select
              placeholder="选择角色"
              options={roles.map((r) => ({ label: r.name, value: r.name }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
