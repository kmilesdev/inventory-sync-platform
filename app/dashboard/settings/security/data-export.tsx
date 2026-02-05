'use client'

import { useState } from 'react'

interface Export {
  id: string
  type: string
  status: string
  fileSize: number | null
  createdAt: string
  completedAt: string | null
}

interface Props {
  exports: Export[]
}

function formatSize(bytes: number | null): string {
  if (!bytes) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export function DataExportPanel({ exports: initialExports }: Props) {
  const [exports, setExports] = useState(initialExports)
  const [exporting, setExporting] = useState(false)
  const [exportType, setExportType] = useState('full')

  async function requestExport() {
    setExporting(true)
    try {
      const res = await fetch('/api/security/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: exportType }),
      })
      if (res.ok) {
        const data = await res.json()
        setExports([data.export, ...exports])
      }
    } finally {
      setExporting(false)
    }
  }

  async function downloadExport(id: string) {
    const res = await fetch(`/api/security/export?id=${id}`)
    if (res.ok) {
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `export-${id}.json`
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="font-medium text-gray-900 mb-2">Data Export</h3>
      <p className="text-sm text-gray-500 mb-4">
        Export your organization data for backup or compliance purposes
      </p>

      <div className="flex gap-2 mb-6">
        <select
          value={exportType}
          onChange={(e) => setExportType(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
        >
          <option value="full">Full Export</option>
          <option value="items">Items Only</option>
          <option value="events">Audit Events</option>
          <option value="users">Users Only</option>
        </select>
        <button
          onClick={requestExport}
          disabled={exporting}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          {exporting ? 'Requesting...' : 'Request Export'}
        </button>
      </div>

      {exports.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-2">Recent Exports</h4>
          <div className="space-y-2">
            {exports.map((exp) => (
              <div key={exp.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                <div>
                  <span className="font-medium text-gray-900">{exp.type}</span>
                  <span className={`ml-2 px-1.5 py-0.5 text-xs rounded ${
                    exp.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                    exp.status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' :
                    exp.status === 'FAILED' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {exp.status}
                  </span>
                  <span className="ml-2 text-sm text-gray-500">{formatSize(exp.fileSize)}</span>
                  <span className="ml-2 text-sm text-gray-400">{formatDate(exp.createdAt)}</span>
                </div>
                {exp.status === 'COMPLETED' && (
                  <button
                    onClick={() => downloadExport(exp.id)}
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    Download
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
