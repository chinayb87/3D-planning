'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { apiFetch } from '@/lib/api'
import { Save } from 'lucide-react'

interface ConfigItem {
  id: string
  configKey: string
  configValue: string
  description: string
  category: string
}

export function SystemConfigPage() {
  const [configs, setConfigs] = useState<Record<string, ConfigItem[]>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editedValues, setEditedValues] = useState<Record<string, string>>({})

  useEffect(() => {
    fetchConfigs()
  }, [])

  const fetchConfigs = async () => {
    setLoading(true)
    try {
      const data = await apiFetch<{ configs: ConfigItem[]; grouped: Record<string, ConfigItem[]> }>('/system-config')
      setConfigs(data.grouped || {})
      // 初始化编辑值
      const vals: Record<string, string> = {}
      for (const c of data.configs || []) {
        vals[c.configKey] = c.configValue
      }
      setEditedValues(vals)
    } catch (e) {
      console.error('Fetch configs error:', e)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const updates = Object.entries(editedValues).map(([key, value]) => ({ key, value }))
      await apiFetch('/system-config/batch', {
        method: 'PUT',
        body: JSON.stringify({ configs: updates }),
        headers: { 'Content-Type': 'application/json' },
      })
      alert('配置已保存')
      fetchConfigs()
    } catch (e: any) {
      alert(e.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="text-center py-8">加载中...</div>

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>系统参数配置中心</CardTitle>
            <CardDescription>所有影响物料计算的规则、系数、阈值，全部可视化配置</CardDescription>
          </div>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? '保存中...' : '保存全部'}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {Object.entries(configs).map(([category, items], idx) => (
          <div key={category}>
            {idx > 0 && <Separator className="my-6" />}
            <h3 className="text-lg font-semibold mb-4">{category}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {items.map(item => (
                <div key={item.configKey} className="space-y-1">
                  <Label>{item.description}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={editedValues[item.configKey] ?? item.configValue}
                      onChange={e => setEditedValues(v => ({ ...v, [item.configKey]: e.target.value }))}
                      className="flex-1"
                    />
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      键: {item.configKey}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
