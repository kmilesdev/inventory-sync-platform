'use client'

import { useState } from 'react'

interface Props {
  byRole: Record<string, Record<string, boolean>>
  allPermissions: string[]
  allRoles: string[]
}

export function PermissionEditor({ byRole, allPermissions, allRoles }: Props) {
  const [permissions, setPermissions] = useState(byRole)
  const [saving, setSaving] = useState(false)
  const [selectedRole, setSelectedRole] = useState(allRoles[0])

  function togglePermission(role: string, permission: string) {
    setPermissions(prev => ({
      ...prev,
      [role]: {
        ...prev[role],
        [permission]: !prev[role]?.[permission],
      },
    }))
  }

  async function handleSave() {
    setSaving(true)
    try {
      const rolePerms = permissions[selectedRole] || {}
      const updates = allPermissions.map(p => ({
        permission: p,
        granted: rolePerms[p] ?? false,
      }))

      await fetch('/api/security/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selectedRole, permissions: updates }),
      })
    } finally {
      setSaving(false)
    }
  }

  const rolePerms = permissions[selectedRole] || {}

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="font-medium text-gray-900 mb-2">Granular Permissions</h3>
      <p className="text-sm text-gray-500 mb-4">
        Customize permissions for each role in your organization
      </p>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
        <select
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-md"
        >
          {allRoles.map(role => (
            <option key={role} value={role}>{role}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
        {allPermissions.map((perm) => (
          <label
            key={perm}
            className={`flex items-center gap-2 p-2 border rounded cursor-pointer ${
              rolePerms[perm] ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
            }`}
          >
            <input
              type="checkbox"
              checked={rolePerms[perm] ?? false}
              onChange={() => togglePermission(selectedRole, perm)}
              className="rounded"
            />
            <span className="text-sm text-gray-900">{perm}</span>
          </label>
        ))}
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save Permissions'}
      </button>
    </div>
  )
}
