import { useCallback, useEffect, useState } from 'react'
import type { Pharmacy, ApprovalStatus } from '../../types/database'
import { supabase } from '../../lib/supabase'
import styles from './AdminDashboard.module.css'

export default function AdminDashboard() {
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadPharmacies = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data, error: queryError } = await supabase
        .from('pharmacies')
        .select('*')
        .eq('approval_status', 'pending')
        .order('created_at', { ascending: true })

      if (queryError) throw queryError
      setPharmacies((data ?? []) as Pharmacy[])
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load pharmacy applications.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPharmacies()
  }, [loadPharmacies])

  async function updateApproval(pharmacyId: string, approvalStatus: ApprovalStatus) {
    setUpdatingId(pharmacyId)
    setError(null)
    try {
      const { data, error: updateError } = await supabase
        .from('pharmacies')
        .update({ approval_status: approvalStatus })
        .eq('id', pharmacyId)
        .eq('approval_status', 'pending')
        .select('id')
        .maybeSingle()

      if (updateError) throw updateError
      if (!data) throw new Error('This application is no longer pending. Refresh to see its current status.')
      setPharmacies((current) => current.filter((pharmacy) => pharmacy.id !== pharmacyId))
    } catch (updateFailure) {
      setError(updateFailure instanceof Error ? updateFailure.message : 'Could not update this application.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Administration</p>
          <h1>Shop verification</h1>
          <p>Review pharmacy registrations and verify their drug licenses.</p>
        </div>
        <button className={styles.refresh} type="button" onClick={() => void loadPharmacies()} disabled={loading || updatingId !== null}>
          Refresh
        </button>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}

      <section className={styles.panel} aria-label="Pending pharmacy applications">
        <div className={styles.panelHeader}>
          <h2>Pending applications</h2>
          <span>{pharmacies.length}</span>
        </div>

        {loading ? (
          <p className={styles.empty}>Loading applications…</p>
        ) : pharmacies.length === 0 ? (
          <p className={styles.empty}>You’re all caught up. No pending pharmacy applications.</p>
        ) : (
          <div className={styles.list}>
            {pharmacies.map((pharmacy) => (
              <article className={styles.application} key={pharmacy.id}>
                <div className={styles.details}>
                  <h3>{pharmacy.name}</h3>
                  <p><span>Drug license</span>{pharmacy.license_no}</p>
                  <p><span>Address</span>{pharmacy.address}</p>
                </div>
                <div className={styles.actions}>
                  <button
                    className={styles.reject}
                    type="button"
                    disabled={updatingId !== null}
                    onClick={() => void updateApproval(pharmacy.id, 'rejected')}
                  >
                    Reject
                  </button>
                  <button
                    className={styles.approve}
                    type="button"
                    disabled={updatingId !== null}
                    onClick={() => void updateApproval(pharmacy.id, 'approved')}
                  >
                    {updatingId === pharmacy.id ? 'Saving…' : 'Approve'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
