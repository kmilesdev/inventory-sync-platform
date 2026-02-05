'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface DriftItem {
  id: string
  itemId: string | null
  externalId: string | null
  issueType: string
  description: string
  localStatus: string | null
  externalQty: number | null
  suggestedFix: string | null
  status: string
  resolvedAt: string | null
  item: {
    sku: string
    title: string
    status: string
  } | null
  resolver: {
    name: string | null
    email: string
  } | null
}

interface DriftReport {
  id: string
  source: string
  status: string
  matched: number
  mismatched: number
  missingLocal: number
  missingExternal: number
  createdAt: string
  resolvedAt: string | null
  items: DriftItem[]
  resolver: {
    name: string | null
    email: string
  } | null
}

export default function DriftReportsPage() {
  const [reports, setReports] = useState<DriftReport[]>([])
  const [selectedReport, setSelectedReport] = useState<DriftReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('')

  const fetchReports = async () => {
    try {
      const url = statusFilter 
        ? `/api/reconcile?status=${statusFilter}` 
        : '/api/reconcile'
      const res = await fetch(url)
      const data = await res.json()
      if (data.reports) {
        setReports(data.reports)
      }
    } catch (err) {
      setError('Failed to fetch reports')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [statusFilter])

  const runReconciliation = async () => {
    setRunning(true)
    setError(null)
    try {
      const res = await fetch('/api/reconcile', { method: 'POST' })
      const data = await res.json()
      if (data.error) {
        setError(data.error)
      } else {
        await fetchReports()
        if (data.reportId) {
          const report = reports.find(r => r.id === data.reportId)
          if (report) setSelectedReport(report)
        }
      }
    } catch (err) {
      setError('Failed to run reconciliation')
    } finally {
      setRunning(false)
    }
  }

  const handleFix = async (reportId: string, driftItemId: string, action: 'APPROVE' | 'REJECT') => {
    try {
      const res = await fetch(`/api/reconcile/${reportId}/fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driftItemId, action }),
      })
      const data = await res.json()
      if (data.error) {
        setError(data.error)
      } else {
        await fetchReports()
        if (selectedReport) {
          const updatedReport = reports.find(r => r.id === selectedReport.id)
          if (updatedReport) setSelectedReport(updatedReport)
        }
      }
    } catch (err) {
      setError('Failed to apply fix')
    }
  }

  const ignoreReport = async (reportId: string) => {
    try {
      const res = await fetch(`/api/reconcile/${reportId}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.error) {
        setError(data.error)
      } else {
        await fetchReports()
        setSelectedReport(null)
      }
    } catch (err) {
      setError('Failed to ignore report')
    }
  }

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      PENDING: 'bg-yellow-100 text-yellow-800',
      PARTIAL: 'bg-blue-100 text-blue-800',
      RESOLVED: 'bg-green-100 text-green-800',
      IGNORED: 'bg-gray-100 text-gray-800',
      APPROVED: 'bg-green-100 text-green-800',
      REJECTED: 'bg-red-100 text-red-800',
      FIXED: 'bg-green-100 text-green-800',
    }
    return (
      <span className={`px-2 py-1 text-xs rounded-full ${colors[status] || 'bg-gray-100'}`}>
        {status}
      </span>
    )
  }

  const getIssueTypeBadge = (type: string) => {
    const colors: Record<string, string> = {
      QUANTITY_MISMATCH: 'bg-orange-100 text-orange-800',
      MISSING_LOCAL: 'bg-purple-100 text-purple-800',
      MISSING_EXTERNAL: 'bg-red-100 text-red-800',
      STATUS_MISMATCH: 'bg-yellow-100 text-yellow-800',
    }
    return (
      <span className={`px-2 py-1 text-xs rounded-full ${colors[type] || 'bg-gray-100'}`}>
        {type.replace(/_/g, ' ')}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">Loading...</div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Drift Reports</h1>
          <p className="text-gray-600 mt-1">
            Compare inventory between your system and external sources
          </p>
        </div>
        <button
          onClick={runReconciliation}
          disabled={running}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
        >
          {running ? 'Running...' : 'Run Reconciliation'}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      <div className="mb-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg"
        >
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="PARTIAL">Partial</option>
          <option value="RESOLVED">Resolved</option>
          <option value="IGNORED">Ignored</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">Reports</h2>
          </div>
          <div className="divide-y max-h-96 overflow-y-auto">
            {reports.length === 0 ? (
              <div className="p-4 text-gray-500">
                No reports yet. Run a reconciliation to compare inventory.
              </div>
            ) : (
              reports.map((report) => (
                <div
                  key={report.id}
                  onClick={() => setSelectedReport(report)}
                  className={`p-4 cursor-pointer hover:bg-gray-50 ${
                    selectedReport?.id === report.id ? 'bg-indigo-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium capitalize">{report.source}</span>
                      {getStatusBadge(report.status)}
                    </div>
                    <span className="text-sm text-gray-500">
                      {new Date(report.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-2 text-sm text-gray-600 grid grid-cols-4 gap-2">
                    <div>
                      <span className="text-green-600 font-medium">{report.matched}</span> matched
                    </div>
                    <div>
                      <span className="text-orange-600 font-medium">{report.mismatched}</span> mismatched
                    </div>
                    <div>
                      <span className="text-purple-600 font-medium">{report.missingLocal}</span> missing local
                    </div>
                    <div>
                      <span className="text-red-600 font-medium">{report.missingExternal}</span> missing external
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {selectedReport ? 'Report Details' : 'Select a Report'}
            </h2>
            {selectedReport && selectedReport.status !== 'IGNORED' && selectedReport.status !== 'RESOLVED' && (
              <button
                onClick={() => ignoreReport(selectedReport.id)}
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Ignore Report
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {!selectedReport ? (
              <div className="p-4 text-gray-500">
                Select a report to view details and approve fixes
              </div>
            ) : selectedReport.items.length === 0 ? (
              <div className="p-4 text-green-600">
                No discrepancies found in this report.
              </div>
            ) : (
              <div className="divide-y">
                {selectedReport.items.map((item) => (
                  <div key={item.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          {getIssueTypeBadge(item.issueType)}
                          {getStatusBadge(item.status)}
                        </div>
                        {item.item && (
                          <Link
                            href={`/dashboard/items/${item.itemId}`}
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            {item.item.sku} - {item.item.title}
                          </Link>
                        )}
                        {!item.item && item.externalId && (
                          <span className="text-gray-600">
                            External ID: {item.externalId}
                          </span>
                        )}
                        <p className="text-sm text-gray-600 mt-1">{item.description}</p>
                        {item.suggestedFix && (
                          <p className="text-sm text-indigo-600 mt-1">
                            Suggested fix: {item.suggestedFix}
                          </p>
                        )}
                        {item.resolver && (
                          <p className="text-xs text-gray-500 mt-1">
                            Resolved by {item.resolver.name || item.resolver.email} at{' '}
                            {new Date(item.resolvedAt!).toLocaleString()}
                          </p>
                        )}
                      </div>
                      {item.status === 'PENDING' && (
                        <div className="flex gap-2 ml-4">
                          <button
                            onClick={() => handleFix(selectedReport.id, item.id, 'APPROVE')}
                            className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleFix(selectedReport.id, item.id, 'REJECT')}
                            className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
