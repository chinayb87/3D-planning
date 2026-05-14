'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import { useTheme } from 'next-themes'
import { useState, useEffect } from 'react'
import {
  Package,
  FileText,
  Calculator,
  BarChart3,
  Settings,
  Upload,
  LayoutDashboard,
  ScrollText,
  Database,
  Sun,
  Moon,
} from 'lucide-react'

const navItems = [
  { href: '/', label: '首页', icon: LayoutDashboard },
  { href: '/products', label: '产品管理', icon: Package },
  { href: '/bom', label: 'BOM管理', icon: FileText },
  { href: '/data-import', label: '数据导入', icon: Upload },
  { href: '/demand-plan', label: '需求计划', icon: Calculator },
  { href: '/reports', label: '报表分析', icon: BarChart3 },
  { href: '/audit-logs', label: '操作日志', icon: ScrollText },
  { href: '/backup', label: '备份恢复', icon: Database },
  { href: '/system-config', label: '系统配置', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const { isAdmin } = useAppStore()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  return (
    <aside className="w-60 border-r bg-sidebar text-sidebar-foreground h-screen sticky top-0 flex flex-col">
      {/* Brand */}
      <div className="h-14 border-b border-sidebar-border px-5 flex flex-col justify-center shrink-0">
        <h1 className="text-base font-semibold leading-tight tracking-tight">3D售后备件</h1>
        <p className="text-xs text-muted-foreground leading-tight mt-0.5">需求计划管理系统</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
          if (item.href === '/system-config' && !isAdmin) return null
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 h-9 px-3 rounded-md text-sm transition-all duration-150',
                isActive
                  ? 'bg-primary/[0.08] text-primary font-medium border-l-[3px] border-l-primary pl-[9px]'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
              )}
            >
              <Icon className="size-4 shrink-0 opacity-70" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-sidebar-border p-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-semibold shrink-0">
            管
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">管理员</div>
            <div className="text-xs text-muted-foreground truncate">admin@3d-planning.com</div>
          </div>
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors shrink-0"
            aria-label="切换主题"
          >
            {mounted && theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </button>
        </div>
      </div>
    </aside>
  )
}
