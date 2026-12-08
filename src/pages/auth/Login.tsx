import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { UserRole } from '../../types/database'
import styles from './Auth.module.css'

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Sign in could not be completed.'
}

function destinationFor(role: UserRole): string {
  if (role === 'customer') return '/search'
  if (role === 'admin') return '/admin'
  return '/shop'
}

export default function Login() {
  const navigate = useNavigate()
  const { refreshUserData } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (signInError) throw signInError
      if (!data.user) throw new Error('Supabase did not return a user for this sign in.')

      let { profile, pharmacy } = await refreshUserData(data.user.id, data.user)

      if (profile.role === 'shop_owner' && !pharmacy) {
        const metadata = data.user.user_metadata
        const name = typeof metadata.shop_name === 'string' ? metadata.shop_name.trim() : ''
        const licenseNumber = typeof metadata.license_number === 'string' ? metadata.license_number.trim() : ''
        const address = typeof metadata.address === 'string' ? metadata.address.trim() : ''

        if (!name || !licenseNumber || !address) {
          throw new Error('Your pharmacy registration details are missing. Please contact support.')
        }

        const { error: pharmacyError } = await supabase.from('pharmacies').insert({
          owner_id: data.user.id,
          name,
          license_no: licenseNumber,
          address,
          approval_status: 'approved',
        })
        if (pharmacyError) throw pharmacyError
        const refreshedData = await refreshUserData(data.user.id, data.user)
        profile = refreshedData.profile
        pharmacy = refreshedData.pharmacy
      }

      navigate(destinationFor(profile.role), { replace: true })
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>Welcome back</p>
        <h1 className={styles.title}>Sign in</h1>
        <p className={styles.description}>Access your PharmaFind account.</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            Email
            <input
              className={styles.input}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className={styles.field}>
            Password
            <input
              className={styles.input}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <p className={styles.message} role="alert">{error}</p>}
          <button className={styles.submit} disabled={busy} type="submit">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className={styles.footer}>
          New to PharmaFind? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  )
}
