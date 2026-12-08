import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  const message = 'Supabase URL and publishable key must be configured with VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
  console.error(message)
  throw new Error(message)
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey)
