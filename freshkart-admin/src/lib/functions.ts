import { FunctionsHttpError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/browser';

/** Every admin write goes through here: an Edge Function that checks the role again on the server. */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await createClient().functions.invoke<T>(name, { body });
  if (error) {
    let message = 'Something went wrong. Try again.';
    if (error instanceof FunctionsHttpError) {
      const e = await error.context.json().catch(() => null);
      if (e?.message) message = e.message;
    }
    throw new Error(message);
  }
  return data as T;
}
