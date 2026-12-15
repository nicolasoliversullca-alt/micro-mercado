import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config';

const URL_ = ((import.meta as any).env?.VITE_SUPABASE_URL as string) || SUPABASE_URL;
const KEY_ = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string) || SUPABASE_ANON_KEY;
export const configured = /^https?:\/\//.test(URL_) && KEY_.length > 20 && !KEY_.startsWith('PEGA_');
export const supabase = createClient(configured ? URL_ : 'https://placeholder.supabase.co', configured ? KEY_ : 'placeholder-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
