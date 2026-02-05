'use client'

import { useState } from 'react'

interface Props {
  permissions: [string, string][]
}

export function CreateApiKeyForm({ permissions }: Props) {
  const [name, setName] = useState('')
  const [selectedPerms, setSelectedPerms] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || selectedPerms.length === 0) {
      setError('Name and at least one permission are required')
      return
    }

    setCreating(true)
    setError(null)

    try {
      const res = await fetch('/api/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, permissions: selectedPerms }),
      })

      const data = await res.json()

      if (res.ok && data.key) {
        setNewKey(data.key)
        setName('')
        setSelectedPerms([])
      } else {
        setError(data.error || 'Failed to create API key')
      }
    } catch {
      setError('Network error')
    } finally {
      setCreating(false)
    }
  }

  function togglePermission(perm: string) {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    )
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-md font-medium text-gray-900 mb-4">Create New API Key</h3>

      {newKey && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-sm text-green-800 mb-2">
            API key created successfully. Copy it now - you won&apos;t see it again!
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 bg-white border rounded text-sm font-mono break-all">
              {newKey}
            </code>
            <button
              onClick={() => navigator.clipboard.writeText(newKey)}
              className="px-3 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700"
            >
              Copy
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <form onSubmit={handleCreate} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Key Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Mobile App, Warehouse System"
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Permissions
          </label>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {permissions.map(([key, label]) => (
              <label
                key={key}
                className={`flex items-center gap-2 p-2 border rounded cursor-pointer ${
                  selectedPerms.includes(key)
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedPerms.includes(key)}
                  onChange={() => togglePermission(key)}
                  className="rounded"
                />
                <div>
                  <span className="text-sm font-medium text-gray-900">{key}</span>
                  <p className="text-xs text-gray-500">{label}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          {creating ? 'Creating...' : 'Create API Key'}
        </button>
      </form>
    </div>
  )
}
