'use client'

import { useState } from 'react'

interface Props {
  ips: string[]
}

export function IPAllowlist({ ips: initialIps }: Props) {
  const [ips, setIps] = useState<string[]>(initialIps)
  const [newIp, setNewIp] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function addIP() {
    if (!newIp.trim()) return
    
    const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/
    if (!ipv4Pattern.test(newIp.trim())) {
      setError('Invalid IP address format')
      return
    }

    setIps([...ips, newIp.trim()])
    setNewIp('')
    setError(null)
  }

  function removeIP(ip: string) {
    setIps(ips.filter(i => i !== ip))
  }

  async function handleSave() {
    setSaving(true)
    try {
      const res = await fetch('/api/security/ip-allowlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ips }),
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || 'Failed to save')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="font-medium text-gray-900 mb-2">IP Allowlist</h3>
      <p className="text-sm text-gray-500 mb-4">
        Restrict access to specific IP addresses. Leave empty to allow all IPs.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-2 mb-4">
        {ips.map((ip) => (
          <div key={ip} className="flex items-center justify-between p-2 bg-gray-50 rounded">
            <code className="text-sm text-gray-900">{ip}</code>
            <button
              onClick={() => removeIP(ip)}
              className="text-red-600 hover:text-red-800 text-sm"
            >
              Remove
            </button>
          </div>
        ))}
        {ips.length === 0 && (
          <p className="text-sm text-gray-400">No IP restrictions configured</p>
        )}
      </div>

      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newIp}
          onChange={(e) => setNewIp(e.target.value)}
          placeholder="e.g., 192.168.1.0/24"
          className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
        />
        <button
          onClick={addIP}
          className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-md hover:bg-gray-200"
        >
          Add
        </button>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save Allowlist'}
      </button>
    </div>
  )
}
