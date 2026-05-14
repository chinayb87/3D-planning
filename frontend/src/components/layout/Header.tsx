'use client'

import { usePathname } from 'next/navigation'
import { ProductSelector } from './ProductSelector'

const pageTitles: Record<string, string> = {
  '/': '首页',
  '/products': '产品管理',
  '/bom': 'BOM管理',
  '/data-import': '数据导入',
  '/demand-plan': '需求计划',
  '/reports': '报表分析',
  '/audit-logs': '操作日志',
  '/backup': '备份恢复',
  '/system-config': '系统配置',
}

export function Header() {
  const pathname = usePathname()
  const title = pageTitles[pathname] || ''

  return (
    <header className="h-14 border-b bg-background px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">工作台</span>
        {title && (
          <>
            <span className="text-xs text-muted-foreground/50">/</span>
            <span className="text-sm font-semibold">{title}</span>
          </>
        )}
      </div>
      <div className="flex items-center gap-4">
        <ProductSelector />
        <span className="text-sm text-muted-foreground">管理员</span>
      </div>
    </header>
  )
}
