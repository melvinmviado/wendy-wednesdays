import { isSupabaseConfigured } from '@/lib/supabase'
import type { PairApi } from '@/types/pairs'
import { createDemoPairApi } from './pairNightsDemo'
import { supabasePairApi } from './pairNights'

/** The pairing backend for this run: Supabase when configured, otherwise the localStorage demo. */
export const pairApi: PairApi = isSupabaseConfigured ? supabasePairApi : createDemoPairApi()
