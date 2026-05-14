'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { apiFetch } from '@/lib/api'
import { ABC_CLASS_BADGE_VARIANT } from '@/types'
import { Calculator, AlertTriangle, Download, Edit2 } from 'lucide-react'

interface ProductOption {
  id: string
  productCode: string
  productName: string
}

export function DemandPlanPage() {
  const [products, setProducts] = useState<ProductOption[]>([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('before-launch')

  // 5.0 基础数据
  const [baseData, setBaseData] = useState<any>(null)

  // 计算结果
  const [beforeLaunchResult, setBeforeLaunchResult] = useState<any[]>([])
  const [afterLaunchResult, setAfterLaunchResult] = useState<any[]>([])
  const [ltbResult, setLtbResult] = useState<any[]>([])

  // LTB弹窗 - 严格按需求V3.0：两步确认流程
  const [showLTBStep1, setShowLTBStep1] = useState(false) // 第一步：确认是否有计划未出货
  const [showLTBStep2, setShowLTBStep2] = useState(false) // 第二步：填写参数
  const [hasUnshippedPlan, setHasUnshippedPlan] = useState(false) // 用户选择：是否有计划未出货
  const [ltbEndDate, setLtbEndDate] = useState('')
  const [plannedUnshipped, setPlannedUnshipped] = useState(0)

  // 人工调整弹窗（模块8）
  const [adjustDialog, setAdjustDialog] = useState<{ resultIndex: number; tab: string; materialCode: string; currentQty: number; newQty: string; reason: string; planId: string } | null>(null)

  useEffect(() => {
    fetchProducts()
  }, [])

  useEffect(() => {
    if (selectedProductId) fetchBaseData()
  }, [selectedProductId])

  const fetchProducts = async () => {
    try {
      const data = await apiFetch<{ items: any[] }>('/products?pageSize=100')
      setProducts(data.items?.map(p => ({ id: p.id, productCode: p.productCode, productName: p.productName })) || [])
    } catch (e) { console.error(e) }
  }

  const fetchBaseData = async () => {
    try {
      const data = await apiFetch<any>(`/demand-plan/base-data?productId=${selectedProductId}`)
      setBaseData(data)
    } catch (e) { console.error(e) }
  }

  const handleBeforeLaunch = async () => {
    if (!selectedProductId) { alert('请选择产品'); return }
    setLoading(true)
    try {
      const data = await apiFetch<any[]>('/demand-plan/before-launch', {
        method: 'POST',
        body: JSON.stringify({ productId: selectedProductId }),
        headers: { 'Content-Type': 'application/json' },
      })
      setBeforeLaunchResult(data)
    } catch (e: any) { alert(e.message || '计算失败') }
    finally { setLoading(false) }
  }

  const handleAfterLaunch = async () => {
    if (!selectedProductId) { alert('请选择产品'); return }
    setLoading(true)
    try {
      const data = await apiFetch<any[]>('/demand-plan/after-launch', {
        method: 'POST',
        body: JSON.stringify({ productId: selectedProductId }),
        headers: { 'Content-Type': 'application/json' },
      })
      setAfterLaunchResult(data)
    } catch (e: any) { alert(e.message || '计算失败') }
    finally { setLoading(false) }
  }

  const handleLTB = async () => {
    if (!selectedProductId || !ltbEndDate) { alert('请选择产品并填写LTB截止日期'); return }
    setLoading(true)
    try {
      const data = await apiFetch<any[]>('/demand-plan/ltb', {
        method: 'POST',
        body: JSON.stringify({
          productId: selectedProductId,
          ltbEndDate,
          plannedUnshippedQuantity: plannedUnshipped
        }),
        headers: { 'Content-Type': 'application/json' },
      })
      setLtbResult(data)
    } catch (e: any) { alert(e.message || '计算失败') }
    finally { setLoading(false); setShowLTBStep2(false) }
  }

  const renderResultTable = (results: any[], columns: { key: string; label: string; format?: (v: any) => string }[], tab: string, showAdjust?: boolean) => {
    if (results.length === 0) return <p className="text-muted-foreground text-sm">暂无计算结果</p>
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              {columns.map(c => <th key={c.key} className="text-left p-2">{c.label}</th>)}
              {showAdjust && <th className="text-left p-2">操作</th>}
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i} className="border-b hover:bg-muted/30">
                {columns.map(c => (
                  <td key={c.key} className="p-2">
                    {c.format ? c.format(r[c.key]) : r[c.key]}
                  </td>
                ))}
                {showAdjust && (
                  <td className="p-2">
                    <Button variant="ghost" size="sm" onClick={() => {
                      const qtyField = tab === 'after-launch' ? 'finalReorderQuantity' : 'finalSuggested'
                      const currentQty = r[qtyField] ?? r.finalSuggestedQuantity ?? 0
                      setAdjustDialog({ resultIndex: i, tab, materialCode: r.materialCode, currentQty, newQty: String(Math.round(currentQty)), reason: '', planId: r.planId })
                    }}>
                      <Edit2 className="h-3 w-3 mr-1" />调整
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 产品选择 & 基础数据 */}
      <Card>
        <CardHeader>
          <CardTitle>智能需求计划</CardTitle>
          <CardDescription>核心物料计划计算引擎</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label>选择产品</Label>
              <Select value={selectedProductId} onValueChange={v => setSelectedProductId(v ?? '')}>
                <SelectTrigger>
                  <SelectValue placeholder="请选择产品">
                    {(() => {
                      const p = products.find(x => x.id === selectedProductId)
                      return p ? `${p.productCode} - ${p.productName}` : undefined
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {products.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.productCode} - {p.productName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {baseData && (
            <div className="grid grid-cols-3 gap-4 mt-4">
              <div className="p-3 border rounded-lg">
                <p className="text-sm text-muted-foreground">累计实际出货量</p>
                <p className="text-xl font-semibold">{baseData.cumulativeShipment?.toLocaleString() || 0}</p>
              </div>
              <div className="p-3 border rounded-lg">
                <p className="text-sm text-muted-foreground">剩余在保量</p>
                <p className="text-xl font-semibold">{baseData.remainingWarrantyQuantity?.toLocaleString() || 0}</p>
              </div>
              <div className="p-3 border rounded-lg">
                <p className="text-sm text-muted-foreground">整机实际故障率</p>
                <p className="text-xl font-semibold">{baseData.hasActualData ? `${(baseData.actualFailureRate * 100).toFixed(2)}%` : '数据不足'}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 计算Tab */}
      <Card>
        <CardContent className="pt-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="before-launch">5.1 上市前首批备货</TabsTrigger>
              <TabsTrigger value="after-launch">5.2 上市后滚动补货</TabsTrigger>
              <TabsTrigger value="ltb">5.3 LTB最终备货</TabsTrigger>
            </TabsList>

            <TabsContent value="before-launch" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">上市前首批备货测算</h3>
                <Button onClick={handleBeforeLaunch} disabled={loading || !selectedProductId}>
                  <Calculator className="h-4 w-4 mr-2" />
                  {loading ? '计算中...' : '开始测算'}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                基础需求量 = 预计出货量 × 单台用量 × 预估故障率<br/>
                安全库存量 = 日均消耗 × 采购天数 × 安全库存系数 × ABC倍率
              </p>
              {renderResultTable(beforeLaunchResult, [
                { key: 'materialCode', label: '物料编码' },
                { key: 'materialName', label: '物料名称' },
                { key: 'abcClass', label: 'ABC', format: (v) => { const cls = v as string; return <Badge variant={ABC_CLASS_BADGE_VARIANT[cls as keyof typeof ABC_CLASS_BADGE_VARIANT] as any}>{cls}类</Badge> } },
                { key: 'failureRate', label: '预估故障率', format: (v) => `${(v * 100).toFixed(1)}%` },
                { key: 'baseDemand', label: '基础需求', format: (v) => v?.toFixed(1) },
                { key: 'safetyStock', label: '安全库存', format: (v) => v?.toFixed(1) },
                { key: 'finalSuggested', label: '建议备货量', format: (v) => <span className="font-semibold">{Math.round(v)}</span> },
                { key: 'moq', label: 'MOQ' },
                { key: 'unitPrice', label: '单价', format: (v) => `¥${v}` },
                { key: 'estimatedTotalCost', label: '预估金额', format: (v) => `¥${v?.toFixed(0)}` },
              ], 'before-launch', true)}
            </TabsContent>

            <TabsContent value="after-launch" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">上市后滚动补货建议</h3>
                <Button onClick={handleAfterLaunch} disabled={loading || !selectedProductId}>
                  <Calculator className="h-4 w-4 mr-2" />
                  {loading ? '计算中...' : '开始测算'}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                使用最近N个月实际消耗数据拟合，库存低于预警线时触发补货建议
              </p>
              {renderResultTable(afterLaunchResult, [
                { key: 'materialCode', label: '物料编码' },
                { key: 'materialName', label: '物料名称' },
                { key: 'abcClass', label: 'ABC', format: (v) => { const cls = v as string; return <Badge variant={ABC_CLASS_BADGE_VARIANT[cls as keyof typeof ABC_CLASS_BADGE_VARIANT] as any}>{cls}类</Badge> } },
                { key: 'currentAvailableStock', label: '在库库存', format: (v) => v?.toFixed(0) },
                { key: 'safetyStockLevel', label: '安全库存', format: (v) => v?.toFixed(1) },
                { key: 'warningLine', label: '预警线', format: (v) => v?.toFixed(1) },
                { key: 'isBelowWarningLine', label: '状态', format: (v) => v ? <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1 inline" />低于预警</Badge> : <Badge variant="success">正常</Badge> },
                { key: 'finalReorderQuantity', label: '建议补货量', format: (v) => <span className="font-semibold">{Math.round(v)}</span> },
                { key: 'note', label: '备注' },
              ], 'after-launch', true)}
            </TabsContent>

            <TabsContent value="ltb" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">LTB最终备货测算</h3>
                <Button onClick={() => { setHasUnshippedPlan(false); setPlannedUnshipped(0); setShowLTBStep1(true) }} disabled={!selectedProductId}>
                  <Calculator className="h-4 w-4 mr-2" />
                  开始测算
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                基于真实消耗数据，计算最优备货量使「缺货风险成本 + 呆滞成本」之和最小
              </p>
              {renderResultTable(ltbResult, [
                { key: 'materialCode', label: '物料编码' },
                { key: 'materialName', label: '物料名称' },
                { key: 'actualFailureRate', label: '实际故障率', format: (v) => `${(v * 100).toFixed(2)}%` },
                { key: 'estimatedTotalConsumption', label: '预估总消耗', format: (v) => v?.toFixed(1) },
                { key: 'currentAvailableStock', label: '当前库存', format: (v) => v?.toFixed(0) },
                { key: 'shortageRiskCost', label: '缺货风险成本', format: (v) => `¥${v?.toFixed(0)}` },
                { key: 'holdingCost', label: '呆滞成本', format: (v) => `¥${v?.toFixed(0)}` },
                { key: 'finalSuggestedQuantity', label: '建议备货量', format: (v) => <span className="font-semibold">{Math.round(v)}</span> },
                { key: 'note', label: '备注' },
              ], 'ltb', true)}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* LTB第一步：确认是否有计划未出货数量（需求V3.0硬性要求，不可跳过） */}
      <Dialog open={showLTBStep1} onOpenChange={v => { if (!v) setShowLTBStep1(false) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>LTB测算 - 确认出货数据</DialogTitle>
          </DialogHeader>
          <p className="text-sm mb-4 font-medium">请确认是否还有计划出货但实际尚未出货的数量？</p>
          <div className="space-y-3">
            <Button
              className="w-full justify-start h-auto py-3"
              variant="outline"
              onClick={() => {
                setHasUnshippedPlan(true)
                setShowLTBStep1(false)
                setShowLTBStep2(true)
              }}
            >
              <div className="text-left">
                <p className="font-medium">有，上传计划未出货数据</p>
                <p className="text-xs text-muted-foreground mt-1">LTB基础出货量 = 累计实际出货量 + 计划未出货量</p>
              </div>
            </Button>
            <Button
              className="w-full justify-start h-auto py-3"
              variant="outline"
              onClick={() => {
                setHasUnshippedPlan(false)
                setPlannedUnshipped(0)
                setShowLTBStep1(false)
                setShowLTBStep2(true)
              }}
            >
              <div className="text-left">
                <p className="font-medium">无，直接测算</p>
                <p className="text-xs text-muted-foreground mt-1">LTB基础出货量 = 累计实际出货量</p>
              </div>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* LTB第二步：填写参数 */}
      <Dialog open={showLTBStep2} onOpenChange={v => { if (!v) setShowLTBStep2(false) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>LTB测算参数配置</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>LTB窗口期截止时间</Label>
              <Input type="date" value={ltbEndDate} onChange={e => setLtbEndDate(e.target.value)} />
            </div>
            {hasUnshippedPlan && (
              <div>
                <Label>计划未出货数量</Label>
                <Input type="number" min={0} value={plannedUnshipped} onChange={e => setPlannedUnshipped(parseInt(e.target.value) || 0)} />
                <p className="text-xs text-muted-foreground mt-1">该数量将加入LTB基础出货量进行测算</p>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowLTBStep2(false)}>取消</Button>
            <Button onClick={handleLTB} disabled={loading || !ltbEndDate}>
              {loading ? '计算中...' : '确认并开始测算'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 人工调整弹窗 */}
      <Dialog open={!!adjustDialog} onOpenChange={v => { if (!v) setAdjustDialog(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>人工调整备货建议</DialogTitle>
          </DialogHeader>
          {adjustDialog && (
            <div className="space-y-4">
              <div className="p-3 border rounded-lg bg-muted/50">
                <p className="text-sm">物料：<span className="font-mono font-semibold">{adjustDialog.materialCode}</span></p>
                <p className="text-sm">系统建议量：<span className="font-semibold">{Math.round(adjustDialog.currentQty)}</span></p>
              </div>
              <div>
                <Label>调整后数量</Label>
                <Input type="number" value={adjustDialog.newQty} onChange={e => setAdjustDialog({ ...adjustDialog, newQty: e.target.value })} />
              </div>
              <div>
                <Label>调整原因（必填）</Label>
                <Input value={adjustDialog.reason} onChange={e => setAdjustDialog({ ...adjustDialog, reason: e.target.value })} placeholder="请输入调整原因" />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAdjustDialog(null)}>取消</Button>
                <Button disabled={!adjustDialog.reason.trim() || !adjustDialog.planId} onClick={async () => {
                  try {
                    await apiFetch(`/demand-plan/${adjustDialog.planId}/adjust`, {
                      method: 'PUT',
                      body: JSON.stringify({
                        adjustedQuantity: parseInt(adjustDialog.newQty) || 0,
                        reason: adjustDialog.reason
                      }),
                      headers: { 'Content-Type': 'application/json' },
                    })
                    // 更新本地结果
                    const target = adjustDialog.tab
                    if (target === 'before-launch') {
                      setBeforeLaunchResult(prev => prev.map((r, i) =>
                        i === adjustDialog.resultIndex ? { ...r, finalSuggested: parseInt(adjustDialog.newQty) || 0 } : r
                      ))
                    } else if (target === 'after-launch') {
                      setAfterLaunchResult(prev => prev.map((r, i) =>
                        i === adjustDialog.resultIndex ? { ...r, finalReorderQuantity: parseInt(adjustDialog.newQty) || 0 } : r
                      ))
                    } else {
                      setLtbResult(prev => prev.map((r, i) =>
                        i === adjustDialog.resultIndex ? { ...r, finalSuggestedQuantity: parseInt(adjustDialog.newQty) || 0 } : r
                      ))
                    }
                    setAdjustDialog(null)
                  } catch (e: any) {
                    alert(e.message || '调整失败')
                  }
                }}>
                  确认调整
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
