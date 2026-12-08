import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import type { UserRole } from '../../types/database'
import styles from './Auth.module.css'

type RegistrationRole = Extract<UserRole, 'customer' | 'shop_owner'>

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (
    typeof error === 'object'
    && error !== null
    && 'message' in error
    && typeof error.message === 'string'
  ) {
    return error.message
  }
  return 'Registration could not be completed.'
}

export default function Register() {
  const navigate = useNavigate()
  const { refreshUserData } = useAuth()
  const [role, setRole] = useState<RegistrationRole>('customer')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shopName, setShopName] = useState('')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [address, setAddress] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submissionInProgress = useRef(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionInProgress.current) return
    submissionInProgress.current = true
    setSubmitting(true)
    setError(null)

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      })

      if (signUpError) throw signUpError
      if (!data.user) throw new Error('Supabase did not return a user for this registration.')

      const { error: profileError } = await supabase.from('profiles').upsert(
        {
          id: data.user.id,
          full_name: fullName.trim(),
          phone: phone.trim(),
          role,
        },
        { onConflict: 'id' },
      )
      if (profileError) throw profileError

      if (role === 'shop_owner') {
        const { error: pharmacyError } = await supabase.from('pharmacies').insert({
          owner_id: data.user.id,
          name: shopName.trim(),
          license_no: licenseNumber.trim(),
          address: address.trim(),
          approval_status: 'approved',
        })
        if (pharmacyError) {
          throw new Error(`Could not create pharmacy: ${getErrorMessage(pharmacyError)}`)
        }
      }

      await refreshUserData(data.user.id, data.user)
      navigate(role === 'shop_owner' ? '/shop' : '/search', { replace: true })
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      submissionInProgress.current = false
      setSubmitting(false)
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>Join PharmaFind</p>
        <h1 className={styles.title}>Create your account</h1>
        <p className={styles.description}>Get started with trusted local pharmacies.</p>

        <div className={styles.roleToggle} aria-label="Choose account type">
          <button
            type="button"
            className={`${styles.roleButton} ${role === 'customer' ? styles.roleButtonActive : ''}`}
            aria-pressed={role === 'customer'}
            onClick={() => setRole('customer')}
          >
            Customer
          </button>
          <button
            type="button"
            className={`${styles.roleButton} ${role === 'shop_owner' ? styles.roleButtonActive : ''}`}
            aria-pressed={role === 'shop_owner'}
            onClick={() => setRole('shop_owner')}
          >
            Shop Owner
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            Full Name
            <input
              className={styles.input}
              autoComplete="name"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>
          <label className={styles.field}>
            Phone
            <input
              className={styles.input}
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          {role === 'shop_owner' && (
            <>
              <label className={styles.field}>
                Shop Name
                <input
                  className={styles.input}
                  autoComplete="organization"
                  required
                  value={shopName}
                  onChange={(event) => setShopName(event.target.value)}
                />
              </label>
              <label className={styles.field}>
                Drug License Number
                <input
                  className={styles.input}
                  required
                  value={licenseNumber}
                  onChange={(event) => setLicenseNumber(event.target.value)}
                />
              </label>
              <label className={styles.field}>
                Store Address
                <textarea
                  className={`${styles.input} ${styles.textarea}`}
                  autoComplete="street-address"
                  required
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </label>
            </>
          )}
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
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {error && <p className={styles.message} role="alert">{error}</p>}
          <button className={styles.submit} disabled={submitting} type="submit">
            {submitting ? 'Creating account…' : role === 'shop_owner' ? 'Register your shop' : 'Create account'}
          </button>
        </form>

        <p className={styles.footer}>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
