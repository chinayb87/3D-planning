'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch } from '@/lib/api'
import { Search, RotateCcw } from 'lucide-react'

const ACTION_LABELS: Record<string, string> = {
  CREATE: '创建',
  UPDATE: '修改',
  DELETE: '删除',
  IMPORT: '导入',
  EXPORT: '导出',
  CALCULATE: '计算',
  ADJUST: '调整',
  MARK_ABNORMAL: '标记异常',
  UNMARK_ABNORMAL: '取消标记',
}

const ACTION_BADGE: Record<string, string> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'destructive',
  IMPORT: 'info',
  EXPORT: 'info',
  CALCULATE: 'warning',
  ADJUST: 'warning',
  MARK_ABNORMAL: 'destructive',
  UNMARK_ABNORMAL: 'neutral',
}

const ENTITY_LABELS: Record<string, string> = {
  Product: '产品',
  BOMItem: 'BOM物料',
  Consumption: '消耗记录',
  Shipment: '出货记录',
  PurchaseInbound: '入库记录',
  InventoryCheck: '盘点记录',
  DemandPlan: '需求计划',
  SystemConfig: '系统配置',
}

export function AuditLogPage() {
  const [logs, setLogs] = useState<any[]>([])
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(false)

  // 筛选条件
  const [filterAction, setFilterAction] = useState('')
  const [filterEntity, setFilterEntity] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // 元数据（操作类型和对象列表）
  const [actions, setActions] = useState<string[]>([])
  const [entities, setEntities] = useState<string[]>([])

  useEffect(() => {
    fetchMeta()
  }, [])

  useEffect(() => {
    fetchLogs()
  }, [pagination.page])

  const fetchMeta = async () => {
    try {
      const data = await apiFetch<{ actions: string[]; entities: string[] }>('/audit-logs/meta')
      setActions(data.actions)
      setEntities(data.entities)
    } catch (e) { console.error(e) }
  }

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', String(pagination.page))
      params.set('pageSize', String(pagination.pageSize))
      if (filterAction) params.set('action', filterAction)
      if (filterEntity) params.set('entity', filterEntity)
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)

      const data = await apiFetch<{ items: any[]; pagination: any }>(`/audit-logs?${params.toString()}`)
      setLogs(data.items || [])
      setPagination(data.pagination)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, page: 1 }))
    fetchLogs()
  }

  const handleReset = () => {
    setFilterAction('')
    setFilterEntity('')
    setStartDate('')
    setEndDate('')
    setPagination(prev => ({ ...prev, page: 1 }))
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>操作日志</CardTitle>
        </CardHeader>
        <CardContent>
          {/* 筛选条件 */}
          <div className="flex flex-wrap gap-3 mb-4">
            <div className="w-40">
              <Select value={filterAction} onValueChange={v => setFilterAction(v === '_all' ? '' : (v ?? ''))}>
                <SelectTrigger><SelectValue placeholder="操作类型" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">全部</SelectItem>
                  {actions.map(a => (
                    <SelectItem key={a} value={a}>{ACTION_LABELS[a] || a}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-40">
              <Select value={filterEntity} onValueChange={v => setFilterEntity(v === '_all' ? '' : (v ?? ''))}>
                <SelectTrigger><SelectValue placeholder="操作对象" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">全部</SelectItem>
                  {entities.map(e => (
                    <SelectItem key={e} value={e}>{ENTITY_LABELS[e] || e}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-36" placeholder="开始日期" />
            <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-36" placeholder="结束日期" />
            <Button size="sm" onClick={handleSearch} disabled={loading}>
              <Search className="h-3 w-3 mr-1" />查询
            </Button>
            <Button size="sm" variant="outline" onClick={handleReset}>
              <RotateCcw className="h-3 w-3 mr-1" />重置
            </Button>
          </div>

          {/* 日志列表 */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-2">时间</th>
                  <th className="text-left p-2">操作人</th>
                  <th className="text-left p-2">操作类型</th>
                  <th className="text-left p-2">操作对象</th>
                  <th className="text-left p-2">详情</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">暂无操作日志</td></tr>
                ) : logs.map(log => (
                  <tr key={log.id} className="border-b hover:bg-muted/30">
                    <td className="p-2 text-xs">{new Date(log.createdAt).toLocaleString('zh-CN')}</td>
                    <td className="p-2">{log.userId || '管理员'}</td>
                    <td className="p-2">
                      <Badge variant={ACTION_BADGE[log.action] as any}>
                        {ACTION_LABELS[log.action] || log.action}
                      </Badge>
                    </td>
                    <td className="p-2">{ENTITY_LABELS[log.entity] || log.entity}</td>
                    <td className="p-2 text-xs max-w-xs truncate" title={log.details}>{log.details || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 分页 */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-between items-center mt-4">
              <span className="text-xs text-muted-foreground">
                共 {pagination.total} 条，第 {pagination.page}/{pagination.totalPages} 页
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={pagination.page <= 1} onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}>
                  上一页
                </Button>
                <Button size="sm" variant="outline" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}>
                  下一页
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
