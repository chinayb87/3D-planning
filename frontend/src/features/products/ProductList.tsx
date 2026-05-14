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
import { Product, ProductStatus, PRODUCT_STATUS_LABELS, PRODUCT_STATUS_BADGE_VARIANT } from '@/types'
import { useAppStore } from '@/store/useAppStore'
import { Plus, Upload, Download, Edit2, Archive, Trash2, Search } from 'lucide-react'

export function ProductList() {
  const { currentProductCode, setCurrentProductCode } = useAppStore()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [editProduct, setEditProduct] = useState<Product | null>(null)
  const [importResult, setImportResult] = useState<any>(null)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)

  // 创建/编辑表单
  const [form, setForm] = useState({
    productCode: '',
    productName: '',
    productModel: '',
    launchDate: '',
    estimatedTotalShipment: 0,
    estimatedDiscontinueDate: '',
    lastShipmentDate: '',
    standardWarrantyYears: 1,
    remarks: '',
  })

  useEffect(() => {
    fetchProducts()
  }, [page, search, statusFilter])

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' })
      if (search) params.set('search', search)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      const data = await apiFetch<{ items: Product[]; pagination: { totalPages: number } }>(`/products?${params}`)
      setProducts(data.items || [])
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (e) {
      console.error('Fetch products error:', e)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    try {
      await apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify(form),
        headers: { 'Content-Type': 'application/json' },
      })
      setShowCreateDialog(false)
      resetForm()
      fetchProducts()
    } catch (e: any) {
      alert(e.message || '创建失败')
    }
  }

  const handleUpdate = async () => {
    if (!editProduct) return
    try {
      await apiFetch(`/products/${editProduct.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          productName: form.productName,
          productModel: form.productModel,
          launchDate: form.launchDate,
          estimatedTotalShipment: form.estimatedTotalShipment,
          estimatedDiscontinueDate: form.estimatedDiscontinueDate,
          lastShipmentDate: form.lastShipmentDate,
          standardWarrantyYears: form.standardWarrantyYears,
          remarks: form.remarks,
        }),
        headers: { 'Content-Type': 'application/json' },
      })
      setEditProduct(null)
      resetForm()
      fetchProducts()
    } catch (e: any) {
      alert(e.message || '更新失败')
    }
  }

  const handleStatusChange = async (id: string, status: ProductStatus) => {
    try {
      await apiFetch(`/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
        headers: { 'Content-Type': 'application/json' },
      })
      fetchProducts()
    } catch (e: any) {
      alert(e.message || '状态更新失败')
    }
  }

  const handleArchive = async (id: string) => {
    if (!confirm('确认归档该产品？归档后仅可查看，不可修改。')) return
    try {
      await apiFetch(`/products/${id}/archive`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
      })
      fetchProducts()
    } catch (e: any) {
      alert(e.message || '归档失败')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除该产品？此操作不可恢复。')) return
    try {
      await apiFetch(`/products/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      })
      fetchProducts()
    } catch (e: any) {
      alert(e.message || '删除失败')
    }
  }

  const handleImportProduct = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.xlsx,.csv'
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const formData = new FormData()
        formData.append('file', file)
        const res = await fetch('/api/v1/data-import/product-initialize', {
          method: 'POST',
          body: formData,
        })
        const data = await res.json()
        setImportResult(data)
        if (data.success) fetchProducts()
      } catch (e: any) {
        alert(e.message || '导入失败')
      }
    }
    input.click()
  }

  const resetForm = () => {
    setForm({
      productCode: '', productName: '', productModel: '',
      launchDate: '', estimatedTotalShipment: 0,
      estimatedDiscontinueDate: '', lastShipmentDate: '',
      standardWarrantyYears: 1, remarks: '',
    })
  }

  const openEditDialog = (p: Product) => {
    setEditProduct(p)
    setForm({
      productCode: p.productCode,
      productName: p.productName,
      productModel: p.productModel,
      launchDate: p.launchDate?.split('T')[0] || '',
      estimatedTotalShipment: p.estimatedTotalShipment,
      estimatedDiscontinueDate: p.estimatedDiscontinueDate?.split('T')[0] || '',
      lastShipmentDate: p.lastShipmentDate?.split('T')[0] || '',
      standardWarrantyYears: p.standardWarrantyYears,
      remarks: p.remarks || '',
    })
  }

  const renderForm = (isEdit: boolean) => (
    <div className="space-y-6">
      {/* 基础信息 */}
      <div>
        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider mb-3">基础信息</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">产品代码</Label>
            <Input value={form.productCode} onChange={e => setForm(f => ({ ...f, productCode: e.target.value }))} disabled={isEdit} placeholder="字母、数字或连字符" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">产品名称</Label>
            <Input value={form.productName} onChange={e => setForm(f => ({ ...f, productName: e.target.value }))} placeholder="例：3D打印机Pro Max" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">产品型号</Label>
            <Input value={form.productModel} onChange={e => setForm(f => ({ ...f, productModel: e.target.value }))} placeholder="例：DP-Pro-2026" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">标准保修年限</Label>
            <Input type="number" value={form.standardWarrantyYears} onChange={e => setForm(f => ({ ...f, standardWarrantyYears: parseInt(e.target.value) || 1 }))} min={1} />
            <p className="text-[11px] text-muted-foreground/50">一般为 1-3 年</p>
          </div>
        </div>
      </div>
      {/* 时间参数 */}
      <div className="pt-6 border-t border-border/50">
        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider mb-3">时间参数</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">上市时间</Label>
            <Input type="date" value={form.launchDate} onChange={e => setForm(f => ({ ...f, launchDate: e.target.value }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">预计停产时间</Label>
            <Input type="date" value={form.estimatedDiscontinueDate} onChange={e => setForm(f => ({ ...f, estimatedDiscontinueDate: e.target.value }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">最后出货时间</Label>
            <Input type="date" value={form.lastShipmentDate} onChange={e => setForm(f => ({ ...f, lastShipmentDate: e.target.value }))} />
          </div>
        </div>
      </div>
      {/* 业务数据 */}
      <div className="pt-6 border-t border-border/50">
        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wider mb-3">业务数据</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <Label className="font-normal text-muted-foreground">预计总出货量</Label>
            <Input type="number" value={form.estimatedTotalShipment} onChange={e => setForm(f => ({ ...f, estimatedTotalShipment: parseInt(e.target.value) || 0 }))} />
            <p className="text-[11px] text-muted-foreground/50">整机预计出货台数</p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 mt-4">
          <Label className="font-normal text-muted-foreground">备注</Label>
          <Input value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} placeholder="可选填写额外信息" />
        </div>
      </div>
    </div>
  )

  if (loading) return <div className="text-center py-8">加载中...</div>

  // 空状态引导
  if (products.length === 0 && !search && statusFilter === 'all') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>产品管理</CardTitle>
          <CardDescription>多产品全生命周期管理 & 新品一键初始化</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">暂无产品数据</p>
            <div className="flex gap-4 justify-center">
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger render={<Button />}>
                  <Plus className="h-4 w-4 mr-2" />创建产品
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader><DialogTitle>创建产品</DialogTitle></DialogHeader>
                  {renderForm(false)}
                  <div className="flex justify-end gap-2 mt-4">
                    <Button variant="outline" onClick={() => setShowCreateDialog(false)}>取消</Button>
                    <Button onClick={handleCreate}>创建</Button>
                  </div>
                </DialogContent>
              </Dialog>
              <Button variant="outline" onClick={handleImportProduct}><Upload className="h-4 w-4 mr-2" />导入新品</Button>
            </div>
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
            <CardTitle>产品管理</CardTitle>
            <CardDescription>多产品全生命周期管理</CardDescription>
          </div>
          <div className="flex gap-2">
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger render={<Button size="sm" />}>
                <Plus className="h-4 w-4 mr-1" />创建产品
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader><DialogTitle>创建产品</DialogTitle></DialogHeader>
                {renderForm(false)}
                <div className="flex justify-end gap-2 mt-4">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>取消</Button>
                  <Button onClick={handleCreate}>创建</Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button size="sm" variant="outline" onClick={handleImportProduct}><Upload className="h-4 w-4 mr-1" />导入新品</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* 筛选栏 */}
        <div className="flex gap-4 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="搜索产品代码或名称..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              {Object.entries(PRODUCT_STATUS_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 产品表格 */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3">产品代码</th>
                <th className="text-left p-3">产品名称</th>
                <th className="text-left p-3">产品型号</th>
                <th className="text-left p-3">上市时间</th>
                <th className="text-left p-3">预计出货量</th>
                <th className="text-left p-3">保修年限</th>
                <th className="text-left p-3">状态</th>
                <th className="text-left p-3">BOM数</th>
                <th className="text-left p-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id} className="border-b hover:bg-muted/30">
                  <td className="p-3 font-mono">{p.productCode}</td>
                  <td className="p-3">{p.productName}</td>
                  <td className="p-3">{p.productModel}</td>
                  <td className="p-3">{p.launchDate?.split('T')[0]}</td>
                  <td className="p-3">{p.estimatedTotalShipment?.toLocaleString()}</td>
                  <td className="p-3">{p.standardWarrantyYears}年</td>
                  <td className="p-3">
                    <Badge variant={PRODUCT_STATUS_BADGE_VARIANT[p.status] as any}>
                      {PRODUCT_STATUS_LABELS[p.status]}
                    </Badge>
                  </td>
                  <td className="p-3">{(p as any).bomCount || 0}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEditDialog(p)}>
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      {(p.status === 'OUT_OF_WARRANTY' || p.status === 'CLOSED') && !p.isArchived && (
                        <Button variant="ghost" size="sm" onClick={() => handleArchive(p.id)} title="归档">
                          <Archive className="h-3 w-3" />
                        </Button>
                      )}
                      <Select value={p.status} onValueChange={v => handleStatusChange(p.id, v as ProductStatus)}>
                        <SelectTrigger className="h-7 w-7 p-0 border-0"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(PRODUCT_STATUS_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
            <span className="py-1 px-3 text-sm">第 {page} / {totalPages} 页</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>下一页</Button>
          </div>
        )}

        {/* 导入结果 */}
        {importResult && (
          <div className="p-3 border rounded-lg bg-muted/50">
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
      </CardContent>

      {/* 编辑对话框 */}
      <Dialog open={!!editProduct} onOpenChange={() => { setEditProduct(null); resetForm() }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>编辑产品</DialogTitle></DialogHeader>
          {renderForm(true)}
          <div className="flex justify-between mt-4">
            <Button variant="destructive" size="sm" onClick={() => { if (editProduct) handleDelete(editProduct.id) }}>
              <Trash2 className="h-4 w-4 mr-1" />删除
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setEditProduct(null); resetForm() }}>取消</Button>
              <Button onClick={handleUpdate}>保存</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
