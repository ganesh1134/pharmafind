import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import styles from './PendingApproval.module.css'

export default function PendingApproval() {
  const { pharmacy } = useAuth()
  if (pharmacy?.approval_status === 'approved') return <Navigate to="/shop" replace />
  const rejected = pharmacy?.approval_status === 'rejected'

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.icon} aria-hidden="true">{rejected ? '!' : '✓'}</div>
        <p className={styles.eyebrow}>Shop owner verification</p>
        <h1>{rejected ? 'Registration needs attention' : 'Your shop is under review'}</h1>
        <p>
          {rejected
            ? 'Your registration was not approved. Please contact PharmaFind support for next steps.'
            : 'Thanks for registering your pharmacy. An Admin is verifying your shop details and drug license. You will be able to access shop features once your registration is approved.'}
        </p>
        {pharmacy && (
          <div className={styles.details}>
            <span>Shop</span>
            <strong>{pharmacy.name}</strong>
            <span>Status</span>
            <strong className={styles.status}>{pharmacy.approval_status}</strong>
          </div>
        )}
        <Link className={styles.link} to="/">Return to home</Link>
      </section>
    </main>
  )
}
