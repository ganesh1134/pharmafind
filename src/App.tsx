import { useState, type ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import AdminDashboard from './pages/admin/AdminDashboard'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import MedicineSearch from './pages/customer/MedicineSearch'
import ShopDashboard from './pages/shop/ShopDashboard'
import PendingApproval from './pages/shop/PendingApproval'
import styles from './App.module.css'

function HomeRedirect() {
  const { user, profile, loading } = useAuth()
  if (loading) return null
  if (!user || !profile) return <Navigate to="/login" replace />
  if (profile.role === 'customer') return <Navigate to="/search" replace />
  if (profile.role === 'admin') return <Navigate to="/admin" replace />
  return <Navigate to="/shop" replace />
}

function ProtectedRoute({
  roles,
  children,
}: {
  roles: Array<'customer' | 'shop_owner' | 'admin'>
  children: ReactNode
}) {
  const { user, profile, loading, error } = useAuth()
  if (loading) return <div className={styles.placeholder}><p>Loading your account…</p></div>
  if (!user) return <Navigate to="/login" replace />
  if (!profile) return <div className={styles.notice}>{error ?? 'We couldn’t load your profile. Please sign out and sign in again.'}</div>
  if (!roles.includes(profile.role)) return <Navigate to="/" replace />
  return children
}

function Navbar() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignOut() {
    setBusy(true)
    setError(null)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Could not sign out.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className={styles.navbar}>
        <Link className={styles.brand} to="/">
          <span className={styles.brandMark} aria-hidden="true">+</span>
          PharmaFind
        </Link>
        <nav className={styles.navLinks} aria-label="Main navigation">
          {user ? (
            <>
              {profile?.role === 'customer' && (
                <NavLink className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`} to="/search">Search</NavLink>
              )}
              {profile?.role === 'admin' && (
                <NavLink className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`} to="/admin">Admin</NavLink>
              )}
              {profile?.role === 'shop_owner' && (
                <NavLink className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`} to="/shop">Shop</NavLink>
              )}
              <button className={styles.navAction} type="button" onClick={() => void handleSignOut()} disabled={busy}>
                {busy ? 'Signing out…' : 'Logout'}
              </button>
            </>
          ) : (
            <>
              <NavLink className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`} to="/login">Log in</NavLink>
              <Link className={styles.navAction} to="/register">Create account</Link>
            </>
          )}
        </nav>
      </header>
      {error && <p className={styles.notice} role="alert">{error}</p>}
    </>
  )
}

function AppRoutes() {
  return (
    <div className={styles.shell}>
      <Navbar />
      <div className={styles.content}>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/search" element={<ProtectedRoute roles={['customer']}><MedicineSearch /></ProtectedRoute>} />
          <Route
            path="/pending-approval"
            element={
              <ProtectedRoute roles={['shop_owner']}>
                <PendingApproval />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shop"
            element={
              <ProtectedRoute roles={['shop_owner']}>
                <ShopDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <footer className={styles.footer}>PharmaFind · Find trusted care near you</footer>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
