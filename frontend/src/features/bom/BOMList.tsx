'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch } from '@/lib/api'
import { BOMItem, ABCClass, ABC_CLASS_BADGE_VARIANT } from '@/types'
import { Plus, Search, Upload, Download } from 'lucide-react'

export function BOMList() {
  const [bomItems, setBOMItems] = useState<BOMItem[]>([])
  const [loading, setLoading] = useState(true)
  const [productCode, setProductCode] = useState('')
  const [abcFilter, setAbcFilter] = useState<string>('all')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [editItem, setEditItem] = useState<BOMItem | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [products, setProducts] = useState<{ id: string; productCode: string; productName: string }[]>([])

  const [form, setForm] = useState({
    productId: '',
    materialCode: '',
    materialName: '',
    specification: '',
    usagePerUnit: 1,
    leadTimeDays: 30,
    moq: 50,
    unitPrice: 0,
    initialFailureRate: 0,
    abcClass: 'B' as ABCClass,
    substituteCode: '',
    remarks: '',
  })

  useEffect(() => {
    fetchProducts()
    fetchBOMItems()
  }, [page, productCode, abcFilter])

  const fetchProducts = async () => {
    try {
      const data = await apiFetch<{ items: any[] }>('/products?pageSize=100')
      setProducts(data.items?.map(p => ({ id: p.id, productCode: p.productCode, productName: p.productName })) || [])
    } catch (e) { console.error(e) }
  }

  const fetchBOMItems = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' })
      if (productCode) params.set('productCode', productCode)
      if (abcFilter !== 'all') params.set('abcClass', abcFilter)
      const data = await apiFetch<{ items: BOMItem[]; pagination: { totalPages: number } }>(`/bom?${params}`)
      setBOMItems(data.items || [])
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (e) {
      console.error('Fetch BOM error:', e)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    try {
      await apiFetch('/bom', {
        method: 'POST',
        body: JSON.stringify(form),
        headers: { 'Content-Type': 'application/json' },
      })
      setShowCreateDialog(false)
      resetForm()
      fetchBOMItems()
    } catch (e: any) {
      alert(e.message || '创建失败')
    }
  }

  const handleUpdate = async () => {
    if (!editItem) return
    try {
      await apiFetch(`/bom/${editItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          materialName: form.materialName,
          specification: form.specification,
          usagePerUnit: form.usagePerUnit,
          leadTimeDays: form.leadTimeDays,
          moq: form.moq,
          unitPrice: form.unitPrice,
          initialFailureRate: form.initialFailureRate,
          abcClass: form.abcClass,
          substituteCode: form.substituteCode,
          remarks: form.remarks,
        }),
        headers: { 'Content-Type': 'application/json' },
      })
      setEditItem(null)
      resetForm()
      fetchBOMItems()
    } catch (e: any) {
      alert(e.message || '更新失败')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除该BOM项？')) return
    try {
      await apiFetch(`/bom/${id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' } })
      fetchBOMItems()
    } catch (e: any) {
      alert(e.message || '删除失败')
    }
  }

  const resetForm = () => {
    setForm({
      productId: '', materialCode: '', materialName: '', specification: '',
      usagePerUnit: 1, leadTimeDays: 30, moq: 50, unitPrice: 0,
      initialFailureRate: 0, abcClass: 'B', substituteCode: '', remarks: '',
    })
  }

  const [importResult, setImportResult] = useState<any>(null)

  const handleExportBOM = () => {
    const params = productCode ? `?productCode=${productCode}` : ''
    window.open(`/api/v1/bom/export${params}`, '_blank')
  }

  const handleImportBOM = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.xlsx,.csv'
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const formData = new FormData()
        formData.append('file', file)
        const res = await fetch(`/api/v1/bom/import`, {
          method: 'POST',
          body: formData,
        })
        const data = await res.json()
        setImportResult(data)
        if (data.success) fetchBOMItems()
      } catch (e: any) {
        alert(e.message || '导入失败')
      }
    }
    input.click()
  }

  const openEditDialog = (item: BOMItem) => {
    setEditItem(item)
    setForm({
      productId: item.productId,
      materialCode: item.materialCode,
      materialName: item.materialName,
      specification: item.specification || '',
      usagePerUnit: item.usagePerUnit,
      leadTimeDays: item.leadTimeDays,
      moq: item.moq,
      unitPrice: item.unitPrice,
      initialFailureRate: item.initialFailureRate,
      abcClass: item.abcClass,
      substituteCode: item.substituteCode || '',
      remarks: item.remarks || '',
    })
  }

  const renderForm = (isEdit: boolean) => (
    <div className="space-y-6">
      {/* 基础信息 */}
      <div>
        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider mb-3">基础信息</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">所属产品</Label>
            <Select value={form.productId} onValueChange={v => setForm(f => ({ ...f, productId: v ?? '' }))} disabled={isEdit}>
              <SelectTrigger>
                <SelectValue placeholder="选择产品">
                  {(() => {
                    const p = products.find(x => x.id === form.productId)
                    return p ? `${p.productCode} - ${p.productName}` : undefined
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {products.map(p => <SelectItem key={p.id} value={p.id}>{p.productCode} - {p.productName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">物料编码</Label>
            <Input value={form.materialCode} onChange={e => setForm(f => ({ ...f, materialCode: e.target.value }))} disabled={isEdit} placeholder="唯一物料编码" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">物料名称</Label>
            <Input value={form.materialName} onChange={e => setForm(f => ({ ...f, materialName: e.target.value }))} placeholder="物料名称" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">规格型号</Label>
            <Input value={form.specification} onChange={e => setForm(f => ({ ...f, specification: e.target.value }))} placeholder="规格型号" />
          </div>
        </div>
      </div>
      {/* 供应参数 */}
      <div className="pt-6 border-t border-border/50">
        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider mb-3">供应参数</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">单台用量</Label>
            <Input type="number" value={form.usagePerUnit} onChange={e => setForm(f => ({ ...f, usagePerUnit: parseFloat(e.target.value) || 1 }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">采购周期（天）</Label>
            <Input type="number" value={form.leadTimeDays} onChange={e => setForm(f => ({ ...f, leadTimeDays: parseInt(e.target.value) || 30 }))} />
            <p className="text-[11px] text-muted-foreground/50">从下单到到货的天数</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">最小起订量（MOQ）</Label>
            <Input type="number" value={form.moq} onChange={e => setForm(f => ({ ...f, moq: parseInt(e.target.value) || 50 }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">物料单价（元）</Label>
            <Input type="number" step="0.01" value={form.unitPrice} onChange={e => setForm(f => ({ ...f, unitPrice: parseFloat(e.target.value) || 0 }))} />
          </div>
        </div>
      </div>
      {/* 分类与配置 */}
      <div className="pt-6 border-t border-border/50">
        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider mb-3">分类与配置</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">ABC分类</Label>
            <Select value={form.abcClass} onValueChange={v => setForm(f => ({ ...f, abcClass: v as ABCClass }))}>
              <SelectTrigger><SelectValue placeholder="选择分类" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="A">A类-高价值</SelectItem>
                <SelectItem value="B">B类-中价值</SelectItem>
                <SelectItem value="C">C类-低价值</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground/50">A类需重点管控</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">初始预估故障率</Label>
            <Input type="number" step="0.001" value={form.initialFailureRate} onChange={e => setForm(f => ({ ...f, initialFailureRate: parseFloat(e.target.value) || 0 }))} />
            <p className="text-[11px] text-muted-foreground/50">0-1之间的小数</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">替代物料编码</Label>
            <Input value={form.substituteCode} onChange={e => setForm(f => ({ ...f, substituteCode: e.target.value }))} placeholder="无可替代则留空" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">备注</Label>
            <Input value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} placeholder="可选" />
          </div>
        </div>
      </div>
    </div>
  )

  if (loading) return <div className="text-center py-8">加载中...</div>

  // 空状态引导
  if (bomItems.length === 0 && !productCode && abcFilter === 'all') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>BOM管理</CardTitle>
          <CardDescription>BOM清单精细化管理（含A/B/C分类）</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">暂无BOM数据，请先创建产品并添加BOM物料</p>
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger render={<Button />}>
                <Plus className="h-4 w-4 mr-2" />添加BOM项
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader><DialogTitle>创建BOM项</DialogTitle></DialogHeader>
                {renderForm(false)}
                <div className="flex justify-end gap-2 mt-4">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>取消</Button>
                  <Button onClick={handleCreate}>创建</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>BOM管理</CardTitle>
            <CardDescription>BOM清单精细化管理（含A/B/C分类）</CardDescription>
          </div>
          <div className="flex gap-2">
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger render={<Button size="sm" />}>
                <Plus className="h-4 w-4 mr-1" />添加BOM项
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader><DialogTitle>创建BOM项</DialogTitle></DialogHeader>
                {renderForm(false)}
                <div className="flex justify-end gap-2 mt-4">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>取消</Button>
                  <Button onClick={handleCreate}>创建</Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button size="sm" variant="outline" onClick={handleImportBOM}><Upload className="h-4 w-4 mr-1" />导入BOM</Button>
            <Button size="sm" variant="outline" onClick={handleExportBOM}><Download className="h-4 w-4 mr-1" />导出BOM</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* 筛选栏 */}
        <div className="flex gap-4 mb-4">
          <Select value={productCode} onValueChange={v => setProductCode(v === '__all__' ? '' : (v ?? ''))}>
            <SelectTrigger className="w-48"><SelectValue placeholder="按产品筛选" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">全部产品</SelectItem>
              {products.map(p => <SelectItem key={p.productCode} value={p.productCode}>{p.productCode} - {p.productName}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={abcFilter} onValueChange={v => setAbcFilter(v ?? 'all')}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部分类</SelectItem>
              <SelectItem value="A">A类</SelectItem>
              <SelectItem value="B">B类</SelectItem>
              <SelectItem value="C">C类</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3">产品代码</th>
                <th className="text-left p-3">物料编码</th>
                <th className="text-left p-3">物料名称</th>
                <th className="text-left p-3">规格</th>
                <th className="text-left p-3">单台用量</th>
                <th className="text-left p-3">采购周期</th>
                <th className="text-left p-3">MOQ</th>
                <th className="text-left p-3">单价</th>
                <th className="text-left p-3">预估故障率</th>
                <th className="text-left p-3">ABC</th>
                <th className="text-left p-3">替代物料</th>
                <th className="text-left p-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {bomItems.map(item => (
                <tr key={item.id} className="border-b hover:bg-muted/30">
                  <td className="p-3 font-mono">{(item as any).productCode || item.productCode}</td>
                  <td className="p-3 font-mono">{item.materialCode}</td>
                  <td className="p-3">{item.materialName}</td>
                  <td className="p-3">{item.specification || '-'}</td>
                  <td className="p-3">{item.usagePerUnit}</td>
                  <td className="p-3">{item.leadTimeDays}天</td>
                  <td className="p-3">{item.moq}</td>
                  <td className="p-3">¥{item.unitPrice}</td>
                  <td className="p-3">{(item.initialFailureRate * 100).toFixed(1)}%</td>
                  <td className="p-3">
                    <Badge variant={ABC_CLASS_BADGE_VARIANT[item.abcClass] as any}>{item.abcClass}类</Badge>
                  </td>
                  <td className="p-3">{item.substituteCode || '-'}</td>
                  <td className="p-3">
                    <Button variant="ghost" size="sm" onClick={() => openEditDialog(item)}>编辑</Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => handleDelete(item.id)}>删除</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      {/* 导入结果 */}
      {importResult && (
        <div className="mt-4 p-3 border rounded-lg bg-muted/50">
          <p className="text-sm font-medium">{importResult.data?.message}</p>
          {importResult.data?.result?.errors?.length > 0 && (
            <div className="mt-2 max-h-32 overflow-auto">
              {importResult.data.result.errors.map((err: any, i: number) => (
                <p key={i} className="text-xs text-red-600">第{err.row}行：{err.error}</p>
              ))}
            </div>
          )}
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setImportResult(null)}>关闭</Button>
        </div>
      )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <span className="py-1 px-3 text-sm">第 {page} / {totalPages} 页</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        )}
      </CardContent>

      {/* 编辑对话框 */}
      <Dialog open={!!editItem} onOpenChange={() => { setEditItem(null); resetForm() }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>编辑BOM项</DialogTitle></DialogHeader>
          {renderForm(true)}
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => { setEditItem(null); resetForm() }}>取消</Button>
            <Button onClick={handleUpdate}>保存</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
