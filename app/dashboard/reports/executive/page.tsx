'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'

interface SellThroughMetric {
  locationId: string
  locationName: string
  category: string
  totalItems: number
  soldItems: number
  sellThroughRate: number
}

interface DaysToSellMetric {
  category: string
  avgDays: number
  minDays: number
  maxDays: number
  itemCount: number
}

interface MarginMetric {
  category: string
  totalRevenue: number
  totalCost: number
  totalMargin: number
  avgMarginPercent: number
  itemCount: number
}

interface ShrinkIndicator {
  type: string
  count: number
  estimatedLoss: number
  details: Array<{
    itemId: string
    sku: string
    amount: number
    date: string
    reason?: string
  }>
}

interface DoubleSellPrevented {
  count: number
  savedRevenue: number
  events: Array<{
    itemId: string
    sku: string
    price: number
    date: string
    channel?: string
  }>
}

interface ExecutiveAnalytics {
  sellThrough: SellThroughMetric[]
  daysToSell: DaysToSellMetric[]
  margins: MarginMetric[]
  shrinkIndicators: ShrinkIndicator[]
  doubleSellPrevented: DoubleSellPrevented
  summary: {
    totalItems: number
    totalSold: number
    totalRevenue: number
    totalMargin: number
    avgSellThrough: number
    avgDaysToSell: number
  }
}

interface Location {
  id: string
  name: string
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value)
}

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(dateStr))
}

export default function ExecutiveDashboardPage() {
  const [analytics, setAnalytics] = useState<ExecutiveAnalytics | null>(null)
  const [locations, setLocations] = useState<Location[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    locationId: '',
    category: '',
  })

  const fetchAnalytics = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.startDate) params.set('startDate', filters.startDate)
      if (filters.endDate) params.set('endDate', filters.endDate)
      if (filters.locationId) params.set('locationId', filters.locationId)
      if (filters.category) params.set('category', filters.category)

      const res = await fetch(`/api/analytics?${params.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setAnalytics(data)
      }
    } catch (error) {
      console.error('Failed to fetch analytics:', error)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    async function fetchFiltersData() {
      const [locRes, catRes] = await Promise.all([
        fetch('/api/locations'),
        fetch('/api/categories'),
      ])
      if (locRes.ok) {
        const locs = await locRes.json()
        setLocations(locs)
      }
      if (catRes.ok) {
        const cats = await catRes.json()
        setCategories(cats)
      }
    }
    fetchFiltersData()
  }, [])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  async function handleExport() {
    setExporting(true)
    try {
      const params = new URLSearchParams()
      if (filters.startDate) params.set('startDate', filters.startDate)
      if (filters.endDate) params.set('endDate', filters.endDate)
      if (filters.locationId) params.set('locationId', filters.locationId)
      if (filters.category) params.set('category', filters.category)

      const res = await fetch(`/api/analytics/export?${params.toString()}`)
      if (res.ok) {
        const blob = await res.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `analytics-${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        a.remove()
      }
    } catch (error) {
      console.error('Export failed:', error)
    } finally {
      setExporting(false)
    }
  }

  function getShrinkTypeLabel(type: string): string {
    switch (type) {
      case 'adjustment': return 'Inventory Adjustments'
      case 'missing_transfer': return 'Missing Transfers (>7 days)'
      case 'unusual_refund': return 'Unusual Refunds'
      default: return type
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Executive Analytics</h2>
          <p className="text-sm text-gray-500 mt-1">Comprehensive performance metrics and insights</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/dashboard/reports"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            &larr; Back to Reports
          </Link>
          <button
            onClick={handleExport}
            disabled={exporting || loading}
            className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Location</label>
            <select
              value={filters.locationId}
              onChange={(e) => setFilters({ ...filters, locationId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="">All Locations</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Category</label>
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : analytics ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">Total Items</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{analytics.summary.totalItems}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">Total Sold</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{analytics.summary.totalSold}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">Revenue</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(analytics.summary.totalRevenue)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">Margin</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(analytics.summary.totalMargin)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">Sell-Through</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{analytics.summary.avgSellThrough}%</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">Avg Days to Sell</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{analytics.summary.avgDaysToSell}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-md font-semibold text-gray-900 mb-4">Sell-Through by Location & Category</h3>
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Location</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Category</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {analytics.sellThrough.slice(0, 10).map((row, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 text-gray-900">{row.locationName}</td>
                        <td className="px-3 py-2 text-gray-600">{row.category}</td>
                        <td className="px-3 py-2 text-right">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                            row.sellThroughRate >= 50 ? 'bg-green-100 text-green-800' :
                            row.sellThroughRate >= 25 ? 'bg-amber-100 text-amber-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {row.sellThroughRate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-md font-semibold text-gray-900 mb-4">Days to Sell by Category</h3>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {analytics.daysToSell.map((row, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div>
                      <span className="text-sm font-medium text-gray-900">{row.category}</span>
                      <span className="text-xs text-gray-500 ml-2">({row.itemCount} items)</span>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-semibold ${
                        row.avgDays <= 14 ? 'text-green-600' :
                        row.avgDays <= 30 ? 'text-amber-600' :
                        'text-red-600'
                      }`}>
                        {row.avgDays} days
                      </span>
                      <span className="text-xs text-gray-400 ml-2">
                        ({row.minDays}-{row.maxDays})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-md font-semibold text-gray-900 mb-4">Margin Analysis by Category</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Category</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Revenue</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Cost/Payout</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Margin</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Margin %</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">Items</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {analytics.margins.map((row, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3 text-gray-900 font-medium">{row.category}</td>
                      <td className="px-4 py-3 text-right text-gray-900">{formatCurrency(row.totalRevenue)}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(row.totalCost)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-green-600">{formatCurrency(row.totalMargin)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          row.avgMarginPercent >= 40 ? 'bg-green-100 text-green-800' :
                          row.avgMarginPercent >= 20 ? 'bg-amber-100 text-amber-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {row.avgMarginPercent}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">{row.itemCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-md font-semibold text-gray-900 mb-4">Shrink Indicators</h3>
              <div className="space-y-4">
                {analytics.shrinkIndicators.map((indicator, i) => (
                  <div key={i} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-gray-900">{getShrinkTypeLabel(indicator.type)}</span>
                      <div className="text-right">
                        <span className="text-lg font-bold text-gray-900">{indicator.count}</span>
                        {indicator.estimatedLoss > 0 && (
                          <span className="text-sm text-red-600 ml-2">
                            -{formatCurrency(indicator.estimatedLoss)}
                          </span>
                        )}
                      </div>
                    </div>
                    {indicator.details.length > 0 && (
                      <div className="mt-2 space-y-1 max-h-24 overflow-y-auto">
                        {indicator.details.slice(0, 3).map((detail, j) => (
                          <div key={j} className="text-xs text-gray-500 flex justify-between">
                            <span className="font-mono">{detail.sku}</span>
                            <span>{detail.reason}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-md font-semibold text-gray-900 mb-4">Double-Sell Prevention</h3>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-800">Conflicts Prevented</p>
                    <p className="text-3xl font-bold text-green-700">{analytics.doubleSellPrevented.count}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-green-800">Saved Revenue</p>
                    <p className="text-2xl font-bold text-green-700">
                      {formatCurrency(analytics.doubleSellPrevented.savedRevenue)}
                    </p>
                  </div>
                </div>
              </div>
              {analytics.doubleSellPrevented.events.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2">Recent Events</p>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {analytics.doubleSellPrevented.events.slice(0, 5).map((event, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-gray-100">
                        <span className="font-mono text-gray-900">{event.sku}</span>
                        <div className="text-right">
                          <span className="text-green-600 font-medium">{formatCurrency(event.price)}</span>
                          <span className="text-gray-400 ml-2">{formatDate(event.date)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="text-center py-12 text-gray-500">
          No analytics data available
        </div>
      )}
    </div>
  )
}
