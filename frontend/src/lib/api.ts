const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'

interface FetchOptions extends RequestInit {
  token?: string | null
}

export async function apiFetch<T = any>(path: string, options: FetchOptions = {}): Promise<T> {
  const { token, ...fetchOptions } = options
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...fetchOptions,
    headers,
  })
  const data = await res.json()
  if (!data.success) {
    throw new Error(data.error?.message || '请求失败')
  }
  return data.data as T
}

export function getFileUrl(path: string): string {
  return `${API_BASE}${path}`
}
