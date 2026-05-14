import { Card, CardContent } from '@/components/ui/card'
import Link from 'next/link'
import { Package, FileText, Calculator, BarChart3, Upload, Settings, AlertTriangle, Box, DollarSign } from 'lucide-react'

const kpiData = [
  { label: '产品总数', value: '7', trend: '+12.5%', trendUp: true, icon: Package, color: 'blue' },
  { label: 'BOM物料', value: '35', trend: '+5.2%', trendUp: true, icon: Box, color: 'teal' },
  { label: '库存预警', value: '3', trend: '+2', trendUp: false, icon: AlertTriangle, color: 'amber' },
  { label: '缺货物料', value: '1', trend: '+1', trendUp: false, icon: AlertTriangle, color: 'red' },
  { label: '本月消耗', value: '438', trend: '-3.1%', trendUp: true, icon: BarChart3, color: 'green' },
  { label: '库存金额', value: '¥1.2M', trend: '+8.3%', trendUp: true, icon: DollarSign, color: 'blue' },
]

const quickLinks = [
  { href: '/products', label: '产品管理', desc: '产品全生命周期管理、批量导入、状态控制', icon: Package },
  { href: '/bom', label: 'BOM管理', desc: 'BOM明细管理、ABC分类自动计算', icon: FileText },
  { href: '/data-import', label: '数据导入', desc: '消耗/入库/盘点/出货数据批量导入', icon: Upload },
  { href: '/demand-plan', label: '需求计划', desc: '智能需求预测、库存预警、采购建议', icon: Calculator },
  { href: '/reports', label: '报表分析', desc: '综合报表、趋势图表、数据可视化', icon: BarChart3 },
  { href: '/system-config', label: '系统配置', desc: '计算参数、ABC阈值、备货倍率配置', icon: Settings },
]

const colorVariants: Record<string, string> = {
  blue: 'bg-primary/10 text-primary',
  teal: 'bg-[var(--badge-info-bg)] text-[var(--badge-info-fg)]',
  amber: 'bg-[var(--badge-warning-bg)] text-[var(--badge-warning-fg)]',
  red: 'bg-[var(--badge-destructive-bg)] text-[var(--badge-destructive-fg)]',
  green: 'bg-[var(--badge-success-bg)] text-[var(--badge-success-fg)]',
}

export default function HomePage() {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiData.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="bg-card border border-border rounded-xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className={`size-9 rounded-lg flex items-center justify-center ${colorVariants[kpi.color]}`}>
                  <Icon className="size-4" />
                </div>
                <span className={`text-xs font-medium ${kpi.trendUp ? 'text-[var(--badge-success-fg)]' : 'text-[var(--badge-destructive-fg)]'}`}>
                  {kpi.trend}
                </span>
              </div>
              <span className="text-2xl font-semibold tracking-tight">{kpi.value}</span>
              <span className="text-xs text-muted-foreground">{kpi.label}</span>
            </div>
          )
        })}
      </div>

      {/* Quick Links */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-medium text-foreground mb-4">快捷入口</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {quickLinks.map((item) => {
              const Icon = item.icon
              return (
                <Link key={item.href} href={item.href}>
                  <div className="p-4 border border-border rounded-lg hover:border-primary/40 transition-colors cursor-pointer h-full">
                    <Icon className="size-5 text-primary mb-2" />
                    <h4 className="text-sm font-medium mb-1">{item.label}</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
