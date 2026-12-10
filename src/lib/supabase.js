import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigError = url && anonKey ? '' : 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable sign in.';
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

// Keep database naming differences in one place: app `date` <-> `transaction_date`.
export const transactionFromRow = (row) => ({
  id: row.id,
  userId: row.user_id,
  title: row.title,
  amount: Number(row.amount),
  type: row.type,
  category: row.category,
  date: row.transaction_date,
  createdAt: row.created_at,
});

export const transactionToRow = (transaction, userId) => ({
  ...(transaction.id ? { id: transaction.id } : {}),
  user_id: userId,
  title: transaction.title,
  amount: Number(transaction.amount),
  type: transaction.type,
  category: transaction.category,
  transaction_date: transaction.date,
});
