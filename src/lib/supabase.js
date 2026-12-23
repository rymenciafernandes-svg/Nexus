import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);
// Capture the implicit callback before supabase-js removes its fragment.
// A recovery session must never reuse or replace a regular dashboard session.
const fragment = new URLSearchParams(typeof window==='undefined'?'':window.location.hash.slice(1));
export const recoveryMode = fragment.has('error')?'invalid':fragment.get('type')==='recovery'?'reset':'';
const options = recoveryMode?{auth:{storageKey:'hydra-recovery',persistSession:false,autoRefreshToken:false}}:{};
export const supabase = configured ? createClient(url,key,options) : null;

