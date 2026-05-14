'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch } from '@/lib/api'
import { ABC_CLASS_BADGE_VARIANT } from '@/types'
import { BarChart3, AlertTriangle, Package, Download, TrendingDown, TrendingUp } from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts'

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']

export function ReportsPage() {
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [warningData, setWarningData] = useState<any[]>([])
  const [failureRateData, setFailureRateData] = useState<any[]>([])
  const [stagnantData, setStagnantData] = useState<any[]>([])
  const [consumptionTrend, setConsumptionTrend] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState('')
  const [products, setProducts] = useState<{ id: string; productCode: string; productName: string }[]>([])

  useEffect(() => {
    fetchProducts()
    fetchDashboard()
  }, [])

  const fetchProducts = async () => {
    try {
      const data = await apiFetch<{ items: any[] }>('/products?pageSize=100')
      setProducts(data.items?.map(p => ({ id: p.id, productCode: p.productCode, productName: p.productName })) || [])
    } catch (e) { console.error(e) }
  }

  const fetchDashboard = async () => {
    setLoading(true)
    try {
      const data = await apiFetch<any>('/reports/dashboard')
      setDashboardData(data)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const fetchWarning = async () => {
    try {
      const data = await apiFetch<any[]>('/reports/warning')
      setWarningData(data)
    } catch (e) { console.error(e) }
  }

  const fetchFailureRate = async () => {
    try {
      const params = selectedProduct ? `?productCode=${selectedProduct}` : ''
      const data = await apiFetch<any[]>(`/reports/failure-rate${params}`)
      setFailureRateData(data)
    } catch (e) { console.error(e) }
  }

  const fetchStagnant = async () => {
    try {
      const data = await apiFetch<any[]>('/reports/stagnant')
      setStagnantData(data)
    } catch (e) { console.error(e) }
  }

  const fetchConsumptionTrend = async () => {
    try {
      const params = new URLSearchParams()
      if (selectedProduct) {
        const p = products.find(x => x.productCode === selectedProduct)
        if (p) params.set('productId', p.id)
      }
      const data = await apiFetch<any[]>((`/reports/consumption-trend?${params}`))
      setConsumptionTrend(data)
    } catch (e) { console.error(e) }
  }

  const handleExport = (reportType: string) => {
    const apiBase = '/api'
    const exportMap: Record<string, string> = {
      '库存预警': `${apiBase}/reports/export/warning`,
      '呆滞物料': `${apiBase}/reports/export/stagnant`,
      '故障率': `${apiBase}/reports/export/failure-rate?productCode=${selectedProduct || ''}`,
      '综合报表': `${apiBase}/reports/export/comprehensive?productCode=${selectedProduct || ''}`,
    }
    const url = exportMap[reportType]
    if (url) {
      const link = document.createElement('a')
      link.href = url
      link.click()
    }
  }

  // 故障率物料饼图数据
  const materialPieData = failureRateData.flatMap(p =>
    (p.materials || []).map((m: any) => ({
      name: m.materialName,
      value: m.failureRate * 100,
      abcClass: m.abcClass
    }))
  ).filter(d => d.value > 0).sort((a, b) => b.value - a.value).slice(0, 10)

  return (
    <div className="space-y-6">
      {/* 产品筛选 + 核心数据总览 */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>核心数据总览</CardTitle>
              <CardDescription>支持全产品汇总 / 单产品筛选</CardDescription>
            </div>
            <div className="flex gap-2 items-center">
              <Select value={selectedProduct} onValueChange={v => setSelectedProduct(v === '__all__' ? '' : (v ?? ''))}>
                <SelectTrigger className="w-48"><SelectValue placeholder="全部产品" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">全部产品</SelectItem>
                  {products.map(p => <SelectItem key={p.productCode} value={p.productCode}>{p.productCode} - {p.productName}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" onClick={fetchDashboard}>
                <BarChart3 className="h-4 w-4 mr-1" />刷新
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {dashboardData ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="p-4 border rounded-lg text-center">
                <Package className="h-5 w-5 mx-auto mb-2 text-primary" />
                <p className="text-2xl font-bold">{dashboardData.totalProducts || 0}</p>
                <p className="text-xs text-muted-foreground">总产品数</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">{dashboardData.totalMaterials || 0}</p>
                <p className="text-xs text-muted-foreground">总物料SKU</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <AlertTriangle className="h-5 w-5 mx-auto mb-2 text-orange-500" />
                <p className="text-2xl font-bold text-orange-500">{dashboardData.warningCount || 0}</p>
                <p className="text-xs text-muted-foreground">预警物料</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <AlertTriangle className="h-5 w-5 mx-auto mb-2 text-red-500" />
                <p className="text-2xl font-bold text-red-500">{dashboardData.shortageCount || 0}</p>
                <p className="text-xs text-muted-foreground">紧急缺货</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">¥{(dashboardData.totalInventoryValue || 0).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">在库总金额</p>
              </div>
              <div className="p-4 border rounded-lg text-center">
                <p className="text-2xl font-bold">¥{(dashboardData.estimatedConsumptionValue || 0).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">预估消耗金额</p>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">暂无看板数据</div>
          )}
        </CardContent>
      </Card>

      {/* 详细报表 + 图表 */}
      <Card>
        <CardHeader>
          <CardTitle>详细报表</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="warning">
            <TabsList>
              <TabsTrigger value="warning">库存预警表</TabsTrigger>
              <TabsTrigger value="failure-rate">故障率看板</TabsTrigger>
              <TabsTrigger value="stagnant">呆滞物料预警</TabsTrigger>
              <TabsTrigger value="trend">消耗趋势</TabsTrigger>
            </TabsList>

            <TabsContent value="warning" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold">库存预警清单</h3>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={fetchWarning}>刷新</Button>
                  <Button size="sm" variant="outline" onClick={() => handleExport('库存预警')}><Download className="h-4 w-4 mr-1" />导出</Button>
                </div>
              </div>
              {warningData.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={warningData.slice(0, 15)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="materialCode" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="currentStock" fill="var(--chart-1)" name="当前库存" />
                      <Bar dataKey="warningLine" fill="var(--chart-3)" name="预警线" />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left p-2">产品</th>
                          <th className="text-left p-2">物料编码</th>
                          <th className="text-left p-2">ABC</th>
                          <th className="text-left p-2">当前库存</th>
                          <th className="text-left p-2">预警线</th>
                          <th className="text-left p-2">最低线</th>
                          <th className="text-left p-2">建议补货</th>
                          <th className="text-left p-2">状态</th>
                        </tr>
                      </thead>
                      <tbody>
                        {warningData.map((w, i) => (
                          <tr key={i} className="border-b">
                            <td className="p-2">{w.productCode}</td>
                            <td className="p-2 font-mono">{w.materialCode}</td>
                            <td className="p-2"><Badge variant={ABC_CLASS_BADGE_VARIANT[w.abcClass as keyof typeof ABC_CLASS_BADGE_VARIANT] as any}>{w.abcClass}类</Badge></td>
                            <td className="p-2">{w.currentStock?.toFixed(0)}</td>
                            <td className="p-2">{w.warningLine?.toFixed(1)}</td>
                            <td className="p-2">{w.minimumLine?.toFixed(1)}</td>
                            <td className="p-2 font-semibold">{w.suggestedReorder?.toFixed(0)}</td>
                            <td className="p-2">
                              {w.isBelowMinimumLine
                                ? <Badge variant="destructive">紧急缺货</Badge>
                                : <Badge variant="warning">低于预警</Badge>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>暂无预警数据</p>
                  <p className="text-xs mt-1">请先运行需求计划计算引擎（5.2上市后滚动补货）</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="failure-rate" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold">产品故障率看板</h3>
                <Button size="sm" variant="outline" onClick={fetchFailureRate}>刷新</Button>
              </div>
              {failureRateData.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 整机故障率 */}
                  <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm">整机累计故障率</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={failureRateData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="productCode" tick={{ fontSize: 11 }} />
                          <YAxis tickFormatter={(v) => `${v}%`} />
                          <Tooltip formatter={(v) => `${Number(v).toFixed(2)}%`} />
                          <Bar dataKey="overallFailureRate" fill="var(--chart-2)" name="故障率(%)" />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                  {/* 物料故障占比饼图 */}
                  <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm">各物料故障占比 Top10</CardTitle></CardHeader>
                    <CardContent>
                      {materialPieData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={250}>
                          <PieChart>
                            <Pie data={materialPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}>
                              {materialPieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Pie>
                            <Tooltip formatter={(v) => `${Number(v).toFixed(2)}%`} />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex items-center justify-center h-[250px] text-muted-foreground">暂无物料故障数据</div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>暂无故障率数据</p>
                  <p className="text-xs mt-1">需先导入实际出货数据和消耗数据</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="stagnant" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold">呆滞物料预警</h3>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={fetchStagnant}>刷新</Button>
                  <Button size="sm" variant="outline" onClick={() => handleExport('呆滞物料')}><Download className="h-4 w-4 mr-1" />导出</Button>
                </div>
              </div>
              {stagnantData.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={stagnantData.slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="materialCode" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={(v) => `¥${v}`} />
                      <Tooltip formatter={(v) => `¥${Number(v).toLocaleString()}`} />
                      <Bar dataKey="stagnantValue" fill="var(--chart-4)" name="呆滞金额" />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left p-2">产品</th>
                          <th className="text-left p-2">物料编码</th>
                          <th className="text-left p-2">物料名称</th>
                          <th className="text-left p-2">ABC</th>
                          <th className="text-left p-2">在库数量</th>
                          <th className="text-left p-2">呆滞金额</th>
                          <th className="text-left p-2">无消耗天数</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stagnantData.map((s, i) => (
                          <tr key={i} className="border-b">
                            <td className="p-2">{s.productCode}</td>
                            <td className="p-2 font-mono">{s.materialCode}</td>
                            <td className="p-2">{s.materialName}</td>
                            <td className="p-2"><Badge variant={ABC_CLASS_BADGE_VARIANT[s.abcClass as keyof typeof ABC_CLASS_BADGE_VARIANT] as any}>{s.abcClass}类</Badge></td>
                            <td className="p-2">{s.currentStock}</td>
                            <td className="p-2">¥{s.stagnantValue?.toLocaleString()}</td>
                            <td className="p-2">{s.daysSinceLastConsumption}天</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">暂无呆滞物料</div>
              )}
            </TabsContent>

            <TabsContent value="trend" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold">物料消耗趋势</h3>
                <Button size="sm" variant="outline" onClick={fetchConsumptionTrend}><TrendingUp className="h-4 w-4 mr-1" />加载趋势</Button>
              </div>
              {consumptionTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <LineChart data={consumptionTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="quantity" stroke="var(--chart-1)" strokeWidth={2} name="消耗量" dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-8 text-muted-foreground">选择产品后点击"加载趋势"查看消耗趋势图</div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
