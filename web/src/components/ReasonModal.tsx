import { FormEvent, useEffect, useState } from 'react'
import Button from './Button'
import { Textarea } from './Field'
import Modal from './Modal'

interface Props {
  open: boolean
  title: string
  hint?: string
  confirmText: string
  required?: boolean
  onClose: () => void
  onConfirm: (reason: string) => Promise<void> | void
}

/** Hộp thoại hỏi lý do trước khi thực hiện hành động (khoá tài khoản, ẩn xe...). */
export default function ReasonModal({ open, title, hint, confirmText, required = true, onClose, onConfirm }: Props) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) setReason('') }, [open])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try { await onConfirm(reason.trim()) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {hint && <p className="text-sm text-slate-500">{hint}</p>}
        <Textarea label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} required={required} autoFocus />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" loading={busy}>{confirmText}</Button>
        </div>
      </form>
    </Modal>
  )
}
