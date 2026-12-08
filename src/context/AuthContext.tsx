import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Pharmacy, Profile } from '../types/database'

interface UserData {
  profile: Profile
  pharmacy: Pharmacy | null
}

interface AuthContextValue {
  user: User | null
  profile: Profile | null
  pharmacy: Pharmacy | null
  loading: boolean
  error: string | null
  refreshUserData: (userId: string, authUser?: User) => Promise<UserData>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const activeUserId = useRef<string | null>(null)

  const refreshUserData = useCallback(async (userId: string, authUser?: User): Promise<UserData> => {
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (profileError) throw profileError

    let resolvedProfile = profileData
    if (!resolvedProfile) {
      const metadata = authUser?.user_metadata ?? {}
      const { data: insertedProfile, error: insertError } = await supabase
        .from('profiles')
        .insert({
          id: userId,
          full_name: typeof metadata.full_name === 'string' ? metadata.full_name.trim() : '',
          phone: typeof metadata.phone === 'string' ? metadata.phone.trim() : '',
          role: 'customer',
        })
        .select('*')
        .maybeSingle()

      if (insertError?.code === '23505') {
        const { data: existingProfile, error: retryError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle()

        if (retryError) throw retryError
        resolvedProfile = existingProfile
      } else {
        if (insertError) throw insertError
        resolvedProfile = insertedProfile
      }

      if (!resolvedProfile) throw new Error('Your profile could not be created.')
    }

    const nextProfile = resolvedProfile as Profile
    let nextPharmacy: Pharmacy | null = null

    if (nextProfile.role === 'shop_owner') {
      const { data: pharmacyData, error: pharmacyError } = await supabase
        .from('pharmacies')
        .select('*')
        .eq('owner_id', userId)
        .maybeSingle()

      if (pharmacyError) throw pharmacyError
      nextPharmacy = pharmacyData as Pharmacy | null
    }

    if (activeUserId.current === userId) {
      setProfile(nextProfile)
      setPharmacy(nextPharmacy)
      setError(null)
    }
    return { profile: nextProfile, pharmacy: nextPharmacy }
  }, [])

  useEffect(() => {
    let active = true
    let authEventHandled = false
    const applyUser = async (nextUser: User | null) => {
      if (!active) return
      activeUserId.current = nextUser?.id ?? null
      setUser(nextUser)

      if (!nextUser) {
        setProfile(null)
        setPharmacy(null)
        setError(null)
        setLoading(false)
        return
      }

      try {
        await refreshUserData(nextUser.id, nextUser)
      } catch (loadError) {
        if (active && activeUserId.current === nextUser.id) {
          setProfile(null)
          setPharmacy(null)
          setError(messageFromError(loadError))
        }
      } finally {
        if (active && activeUserId.current === nextUser.id) setLoading(false)
      }
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventHandled = true
      const nextUser = session?.user ?? null
      activeUserId.current = nextUser?.id ?? null
      queueMicrotask(() => void applyUser(nextUser))
    })

    void (async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (!active || authEventHandled) return
        if (sessionError) throw sessionError
        await applyUser(data.session?.user ?? null)
      } catch (sessionError: unknown) {
        if (active && !authEventHandled) setError(messageFromError(sessionError))
      } finally {
        if (active && !authEventHandled) setLoading(false)
      }
    })()

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [refreshUserData])

  const signOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) throw signOutError
  }

  return (
    <AuthContext.Provider
      value={{ user, profile, pharmacy, loading, error, refreshUserData, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
