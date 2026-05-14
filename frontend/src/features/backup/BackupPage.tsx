'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { apiFetch } from '@/lib/api'
import { Database, Download, Trash2, RotateCcw, Plus } from 'lucide-react'

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

export function BackupPage() {
  const [backups, setBackups] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [description, setDescription] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  useEffect(() => {
    fetchBackups()
  }, [])

  const fetchBackups = async () => {
    setLoading(true)
    try {
      const data = await apiFetch<{ backups: any[] }>('/backup')
      setBackups(data.backups || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const handleCreateBackup = async () => {
    setCreating(true)
    try {
      await apiFetch('/backup', {
        method: 'POST',
        body: JSON.stringify({ description }),
        headers: { 'Content-Type': 'application/json' },
      })
      setShowCreate(false)
      setDescription('')
      await fetchBackups()
      alert('备份创建成功')
    } catch (e: any) {
      alert(e.message || '备份失败')
    } finally {
      setCreating(false)
    }
  }

  const handleRestore = async (id: string) => {
    try {
      await apiFetch(`/backup/${id}/restore`, { method: 'POST' })
      setConfirmRestore(null)
      alert('数据恢复成功，请刷新页面')
    } catch (e: any) {
      alert(e.message || '恢复失败')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/backup/${id}`, { method: 'DELETE' })
      setConfirmDelete(null)
      await fetchBackups()
    } catch (e: any) {
      alert(e.message || '删除失败')
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>数据库备份与恢复</CardTitle>
              <CardDescription>一键备份PostgreSQL数据库，支持恢复和删除</CardDescription>
            </div>
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-2" />
              创建备份
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {backups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Database className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>暂无备份记录</p>
              <p className="text-sm mt-1">点击「创建备份」开始</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-2">备份文件</th>
                    <th className="text-left p-2">大小</th>
                    <th className="text-left p-2">类型</th>
                    <th className="text-left p-2">说明</th>
                    <th className="text-left p-2">创建时间</th>
                    <th className="text-left p-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map(b => (
                    <tr key={b.id} className="border-b hover:bg-muted/30">
                      <td className="p-2 font-mono text-xs">{b.fileName}</td>
                      <td className="p-2">{formatFileSize(b.fileSize)}</td>
                      <td className="p-2"><Badge variant="info">{b.backupType}</Badge></td>
                      <td className="p-2 text-xs">{b.description || '-'}</td>
                      <td className="p-2 text-xs">{new Date(b.createdAt).toLocaleString('zh-CN')}</td>
                      <td className="p-2">
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => setConfirmRestore(b.id)} title="恢复">
                            <RotateCcw className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setConfirmDelete(b.id)} title="删除" className="text-red-600 hover:text-red-800">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 创建备份弹窗 */}
      <Dialog open={showCreate} onOpenChange={v => { if (!v) setShowCreate(false) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>创建数据库备份</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-3">
            将对PostgreSQL数据库执行完整备份（pg_dump），备份文件保存在服务器端
          </p>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">备份说明（可选）</label>
              <Input
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="例如：月度常规备份"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>取消</Button>
              <Button onClick={handleCreateBackup} disabled={creating}>
                {creating ? '备份中...' : '确认备份'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 恢复确认弹窗 */}
      <Dialog open={!!confirmRestore} onOpenChange={v => { if (!v) setConfirmRestore(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认恢复数据</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-red-600 font-medium">
            警告：恢复操作将覆盖当前数据库的所有数据，此操作不可逆！
          </p>
          <p className="text-sm mt-2">建议先创建一份当前数据库的备份，再执行恢复操作。</p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setConfirmRestore(null)}>取消</Button>
            <Button variant="destructive" onClick={() => confirmRestore && handleRestore(confirmRestore)}>
              确认恢复
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 删除确认弹窗 */}
      <Dialog open={!!confirmDelete} onOpenChange={v => { if (!v) setConfirmDelete(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除备份</DialogTitle>
          </DialogHeader>
          <p className="text-sm">确定要删除此备份文件吗？此操作不可逆。</p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>取消</Button>
            <Button variant="destructive" onClick={() => confirmDelete && handleDelete(confirmDelete)}>
              确认删除
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
