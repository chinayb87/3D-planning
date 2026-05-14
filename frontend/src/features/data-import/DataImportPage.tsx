'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Upload, Download, FileSpreadsheet, Package, ShoppingCart, ClipboardList, Truck } from 'lucide-react'

const templates = [
  { type: 'product-initialize', label: '新品初始化模板', desc: '含2个工作表：产品基础信息 + BOM清单', icon: Package, color: 'bg-primary/10 text-primary' },
  { type: 'consumption', label: '物料消耗数据模板', desc: '日期、产品代码、物料编码、消耗数量、消耗原因', icon: ShoppingCart, color: 'bg-[var(--badge-warning-bg)] text-[var(--badge-warning-fg)]' },
  { type: 'purchase-inbound', label: '采购入库数据模板', desc: '日期、产品代码、物料编码、入库数量、采购订单号', icon: FileSpreadsheet, color: 'bg-[var(--badge-success-bg)] text-[var(--badge-success-fg)]' },
  { type: 'inventory-check', label: '库存盘点数据模板', desc: '日期、产品代码、物料编码、在库数量、在途数量', icon: ClipboardList, color: 'bg-[var(--badge-info-bg)] text-[var(--badge-info-fg)]' },
  { type: 'shipment', label: '实际出货数据模板', desc: '出货日期、产品代码、本批次出货数量', icon: Truck, color: 'bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-fg)]' },
]

// 不需要重复检测的类型
const noDuplicateCheck = ['product-initialize']

export function DataImportPage() {
  const [uploading, setUploading] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)
  const [duplicateDialog, setDuplicateDialog] = useState<{
    type: string
    file: File
    duplicates: any[]
  } | null>(null)

  const handleDownloadTemplate = (type: string) => {
    window.open(`/api/v1/data-import/templates/${type}`, '_blank')
  }

  const handleUpload = async (type: string, overwrite = false) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.xlsx,.csv'
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0]
      if (!file) return

      setUploading(type)
      try {
        const formData = new FormData()
        formData.append('file', file)
        const overwriteParam = overwrite ? '?overwrite=true' : ''
        const res = await fetch(`/api/v1/data-import/${type}${overwriteParam}`, {
          method: 'POST',
          body: formData,
        })
        const data = await res.json()

        // 检测到重复数据且非覆盖模式，弹窗让用户选择
        if (data.data?.hasDuplicates && !overwrite) {
          setDuplicateDialog({
            type,
            file,
            duplicates: data.data.result.duplicates || []
          })
        }

        setResult(data)
      } catch (e: any) {
        alert(e.message || '导入失败')
      } finally {
        setUploading(null)
      }
    }
    input.click()
  }

  const handleOverwriteConfirm = async () => {
    if (!duplicateDialog) return
    const { type, file } = duplicateDialog
    setDuplicateDialog(null)
    setUploading(type)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(`/api/v1/data-import/${type}?overwrite=true`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      setResult(data)
    } catch (e: any) {
      alert(e.message || '导入失败')
    } finally {
      setUploading(null)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>数据导入与同步管理</CardTitle>
          <CardDescription>下载标准模板，批量导入业务数据，智能校验</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map(t => {
              const Icon = t.icon
              return (
                <Card key={t.type} className="border-dashed">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${t.color}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-base">{t.label}</CardTitle>
                    </div>
                    <CardDescription className="text-xs">{t.desc}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleDownloadTemplate(t.type)}>
                        <Download className="h-3 w-3 mr-1" />下载模板
                      </Button>
                      <Button size="sm" onClick={() => handleUpload(t.type)} disabled={!!uploading}>
                        <Upload className="h-3 w-3 mr-1" />
                        {uploading === t.type ? '导入中...' : '导入数据'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* 导入结果 */}
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">导入结果</CardTitle>
          </CardHeader>
          <CardContent>
            {result.data?.message && (
              <div className="mb-3">
                <Badge variant={result.success ? 'success' : 'destructive'}>
                  {result.data.message}
                </Badge>
              </div>
            )}
            {result.data?.result?.errors?.length > 0 && (
              <div className="mb-3">
                <p className="text-sm font-medium mb-1">错误详情：</p>
                <div className="max-h-40 overflow-auto">
                  {result.data.result.errors.map((err: any, i: number) => (
                    <p key={i} className="text-xs text-red-600">
                      第{err.row}行：{err.error}
                    </p>
                  ))}
                </div>
              </div>
            )}
            {result.data?.result?.success > 0 && result.data?.result?.errors?.length === 0 && (
              <p className="text-sm text-green-700">全部数据导入成功，已自动触发需求计划重新计算</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* 重复数据弹窗：让用户选择覆盖或跳过 */}
      <Dialog open={!!duplicateDialog} onOpenChange={v => { if (!v) setDuplicateDialog(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>发现重复数据</DialogTitle>
          </DialogHeader>
          <p className="text-sm mb-3">
            检测到 <span className="font-semibold text-orange-600">{duplicateDialog?.duplicates.length}</span> 条重复数据
            （同一日期、同一产品、同一物料的记录已存在）
          </p>
          <div className="max-h-40 overflow-auto mb-4 border rounded-lg p-2">
            {duplicateDialog?.duplicates.map((d: any, i: number) => (
              <p key={i} className="text-xs py-1 border-b last:border-b-0">
                第{d.row}行：{d.key}
              </p>
            ))}
          </div>
          <p className="text-sm text-muted-foreground mb-4">请选择处理方式：</p>
          <div className="flex gap-3">
            <Button
              className="flex-1"
              variant="outline"
              onClick={() => setDuplicateDialog(null)}
            >
              跳过重复数据
            </Button>
            <Button
              className="flex-1"
              onClick={handleOverwriteConfirm}
            >
              覆盖重复数据
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 数据优先级说明 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">库存数据优先级规则</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>1. 系统库存以用户最新上传的【库存盘点数据】为准</li>
            <li>2. 推算值 = 最近一次盘点数据 + 之后入库 - 之后消耗</li>
            <li>3. 两者不一致时，以手动上传的盘点数据为最终值</li>
            <li>4. 每次导入新数据后，自动触发对应产品的物料计划引擎重新计算</li>
            <li>5. 重复数据（同一日期/同一产品/同一物料）可选择覆盖或跳过</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
