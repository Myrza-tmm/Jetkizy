import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://eqgecsrbswsdjtdwmsdc.supabase.co' // өзіңнің URL-ің
const supabaseAnonKey = 'sb_publishable_pmqEbAo5XvZ3vjaoATyqdw_I_I51SxU' // өзіңнің anon key-ің

export const supabase = createClient(supabaseUrl, supabaseAnonKey)