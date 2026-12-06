import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'NEXT_PUBLIC_SUPABASE_URL=https://eqgecsrbswsdjtdwmsdc.supabase.co' // өзіңнің URL-ің
const supabaseAnonKey = 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_pmqEbAo5XvZ3vjaoATyqdw_I_I51SxU' // өзіңнің anon key-ің

export const supabase = createClient(supabaseUrl, supabaseAnonKey)