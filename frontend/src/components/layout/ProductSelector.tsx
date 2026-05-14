'use client'

import { useAppStore } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { Product } from '@/types'
import { useEffect, useState } from 'react'

export function ProductSelector() {
  const { currentProductCode, setCurrentProductCode } = useAppStore()
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    apiFetch<{ items: Product[] }>('/products?pageSize=100')
      .then((data) => setProducts(data.items || []))
      .catch(() => {})
  }, [])

  return (
    <select
      value={currentProductCode || ''}
      onChange={(e) => setCurrentProductCode(e.target.value || null)}
      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
    >
      <option value="">全部产品</option>
      {products.map((p) => (
        <option key={p.productCode} value={p.productCode}>
          {p.productCode} - {p.productName}
        </option>
      ))}
    </select>
  )
}
