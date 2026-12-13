import { useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, DatabaseBackup, Download, Upload } from 'lucide-react'
import { db } from '../db/db'
import {
  exportBackup,
  importBackup,
  wipeAll,
  type BackupFile,
} from '../db/repo'
import { todayISO } from '../lib/format'
import { saveFile } from '../lib/saveFile'

export default function Backup() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const counts = useLiveQuery(async () => {
    const [funds, members, auctions, payments] = await Promise.all([
      db.funds.count(),
      db.members.count(),
      db.auctions.count(),
      db.payments.count(),
    ])
    return { funds, members, auctions, payments }
  }, [])

  async function onExport() {
    setError('')
    try {
      const data = await exportBackup()
      await saveFile(
        `chitbook-backup-${todayISO()}.json`,
        JSON.stringify(data, null, 2),
        'application/json',
      )
      setMessage(
        Capacitor.isNativePlatform()
          ? 'Backup created. Save it to Drive, WhatsApp or Files.'
          : 'Backup downloaded. Keep a copy in Google Drive or WhatsApp to yourself.',
      )
    } catch {
      setError('Could not create the backup.')
    }
  }

  async function onImport(file: File) {
    setError('')
    setMessage('')
    try {
      const text = await file.text()
      const data = JSON.parse(text) as BackupFile
      if (
        !window.confirm(
          'Importing will REPLACE all current data on this device with the backup. Continue?',
        )
      )
        return
      await importBackup(data)
      setMessage('Backup restored successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid backup file.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function onWipe() {
    if (!window.confirm('Delete ALL funds, members, auctions and payments?')) return
    if (!window.confirm('This cannot be undone. Are you absolutely sure?')) return
    await wipeAll()
    setMessage('All data deleted.')
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900">
          Backup &amp; restore
        </h1>
        <p className="text-sm text-slate-500">
          Your data lives only on this device. Export a backup regularly.
        </p>
      </div>

      <div className="card grid grid-cols-2 gap-2 p-4">
        <Count label="Funds" value={counts?.funds} />
        <Count label="Members" value={counts?.members} />
        <Count label="Auctions" value={counts?.auctions} />
        <Count label="Payments" value={counts?.payments} />
      </div>

      <button type="button" onClick={onExport} className="btn-primary w-full">
        <Download size={18} /> Export backup (.json)
      </button>

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="btn-secondary w-full"
      >
        <Upload size={18} /> Restore from backup
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void onImport(file)
        }}
      />

      {message ? (
        <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-medium text-brand-800">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <div className="card flex gap-3 p-4">
        <DatabaseBackup className="shrink-0 text-brand-700" size={20} />
        <p className="text-xs leading-relaxed text-slate-500">
          Backups include every fund, member, auction and payment. Restoring on a
          new phone brings everything back. Clearing your browser data without a
          backup will erase the records permanently.
        </p>
      </div>

      <button type="button" onClick={onWipe} className="btn-danger w-full">
        <AlertTriangle size={16} /> Delete all data
      </button>

      <p className="text-center text-[11px] text-slate-400">
        ChitBook v0.1 · works offline · no account needed
      </p>
    </div>
  )
}

function Count({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2.5 text-center">
      <p className="text-lg font-bold text-slate-900">{value ?? '—'}</p>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
    </div>
  )
}
