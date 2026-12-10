import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, DEFAULT_PAYMENT_METHODS, DEFAULT_SETTINGS, createDemoTransactions } from '../data/defaults';
import { DATA_VERSION, STORAGE_KEYS, initializeStorageVersion, readJSON, writeJSON } from '../utils/storage';
import { currentMonthKey } from '../utils/finance';
import { supabase, supabaseConfigError, transactionFromRow, transactionToRow } from '../lib/supabase';

const AppContext = createContext(null);

const defaultCategories = {
  expense: DEFAULT_EXPENSE_CATEGORIES,
  income: DEFAULT_INCOME_CATEGORIES,
};
const defaultBudgets = { overall: {}, categories: {} };

const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function AppProvider({ children }) {
  const [transactions, setTransactionsState] = useState([]);
  const transactionsRef = useRef([]);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [transactionError, setTransactionError] = useState(supabaseConfigError);
  const [categories, setCategories] = useState(() => readJSON(STORAGE_KEYS.categories, defaultCategories));
  const [budgets, setBudgets] = useState(() => readJSON(STORAGE_KEYS.budgets, defaultBudgets));
  const [recurring, setRecurring] = useState(() => readJSON(STORAGE_KEYS.recurring, []));
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...readJSON(STORAGE_KEYS.settings, {}) }));
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());
  const [transactionModal, setTransactionModal] = useState({ open: false, initialType: 'expense', editing: null });
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    initializeStorageVersion();
  }, []);
  const updateTransactions = useCallback((next) => {
    transactionsRef.current = next;
    setTransactionsState(next);
  }, []);
  const setTransactions = useCallback((value) => {
    const requested = typeof value === 'function' ? value(transactionsRef.current) : value;
    const next = requested.map((tx) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tx.id) ? tx : { ...tx, id: crypto.randomUUID() });
    if (!user || !supabase) { updateTransactions(next); return Promise.resolve(); }
    const previous = transactionsRef.current;
    setTransactionError('');
    return (async () => {
      try {
        const nextIds = new Set(next.map((tx) => tx.id));
        const removed = previous.filter((tx) => !nextIds.has(tx.id));
        if (removed.length) {
          const { error } = await supabase.from('transactions').delete().in('id', removed.map((tx) => tx.id)).eq('user_id', user.id);
          if (error) throw error;
        }
        if (next.length) {
          const { error } = await supabase.from('transactions').upsert(next.map((tx) => transactionToRow(tx, user.id)), { onConflict: 'id' });
          if (error) throw error;
        }
        updateTransactions(next);
      } catch (error) { setTransactionError(error.message || 'Could not save transactions.'); throw error; }
    })();
  }, [user, updateTransactions]);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return undefined; }
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setTransactionError(error.message);
      setUser(data?.session?.user || null);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      setAuthLoading(false);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!user || !supabase) { updateTransactions([]); return; }
    let alive = true;
    setTransactionLoading(true);
    setTransactionError('');
    supabase.from('transactions').select('*').eq('user_id', user.id).order('transaction_date', { ascending: false }).then(({ data, error }) => {
      if (!alive) return;
      if (error) setTransactionError(error.message);
      else updateTransactions((data || []).map(transactionFromRow));
      setTransactionLoading(false);
    });
    return () => { alive = false; };
  }, [user, updateTransactions]);
  useEffect(() => {
    writeJSON(STORAGE_KEYS.categories, categories);
  }, [categories]);
  useEffect(() => {
    writeJSON(STORAGE_KEYS.budgets, budgets);
  }, [budgets]);
  useEffect(() => {
    writeJSON(STORAGE_KEYS.recurring, recurring);
  }, [recurring]);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.theme, settings.theme); } catch {}
    document.documentElement.dataset.theme = settings.theme;
  }, [settings]);

  const notify = useCallback((message, tone = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  }, []);

  const budgetAlertKeys = useRef(new Set());
  useEffect(() => {
    const month = currentMonthKey();
    const monthExpenses = transactions.filter((tx) => tx.type === 'expense' && String(tx.date || '').startsWith(month));
    const overall = Number(budgets.overall?.[month] || 0);
    const overallSpent = monthExpenses.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
    if (overall > 0) {
      const pct = (overallSpent / overall) * 100;
      const level = pct >= 100 ? 'over' : pct >= 85 ? 'approaching' : null;
      const key = `overall-${month}-${level}`;
      if (level && !budgetAlertKeys.current.has(key)) {
        budgetAlertKeys.current.add(key);
        notify(level === 'over' ? 'You have exceeded this month’s overall budget.' : `Monthly budget is ${Math.round(pct)}% used.`, 'warning');
      }
    }
    const categoryLimits = budgets.categories?.[month] || {};
    Object.entries(categoryLimits).forEach(([category, limitValue]) => {
      const limit = Number(limitValue || 0);
      if (limit <= 0) return;
      const catSpent = monthExpenses.filter((tx) => tx.category === category).reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
      const pct = (catSpent / limit) * 100;
      const level = pct >= 100 ? 'over' : pct >= 85 ? 'approaching' : null;
      const key = `${category}-${month}-${level}`;
      if (level && !budgetAlertKeys.current.has(key)) {
        budgetAlertKeys.current.add(key);
        notify(level === 'over' ? `You have exceeded your ${category} budget.` : `${category} budget is ${Math.round(pct)}% used.`, 'warning');
      }
    });
  }, [transactions, budgets, notify]);

  const confirm = useCallback((options) => new Promise((resolve) => {
    setConfirmState({ ...options, resolve });
  }), []);

  const closeConfirm = useCallback((result) => {
    setConfirmState((current) => {
      current?.resolve?.(result);
      return null;
    });
  }, []);

  const openTransaction = useCallback((type = 'expense', editing = null) => {
    setTransactionModal({ open: true, initialType: editing?.type || type, editing });
  }, []);
  const closeTransaction = useCallback(() => setTransactionModal((s) => ({ ...s, open: false, editing: null })), []);

  const saveTransaction = useCallback(async (input) => {
    const now = new Date().toISOString();
    const transaction = { ...input, id: input.id || crypto.randomUUID(), amount: Number(input.amount), createdAt: input.createdAt || now, updatedAt: now };
    await setTransactions((prev) => input.id ? prev.map((tx) => tx.id === input.id ? transaction : tx) : [transaction, ...prev]);
    notify(input.id ? 'Transaction updated' : 'Transaction added');
    closeTransaction();
  }, [closeTransaction, notify, setTransactions]);

  const deleteTransaction = useCallback(async (id) => {
    const ok = await confirm({ title: 'Delete this transaction?', message: 'This action cannot be undone.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    try { await setTransactions((prev) => prev.filter((tx) => tx.id !== id)); notify('Transaction deleted'); }
    catch { notify('Could not delete transaction.', 'warning'); }
  }, [confirm, notify, setTransactions]);

  const setOverallBudget = useCallback((month, amount) => {
    setBudgets((prev) => ({ ...prev, overall: { ...prev.overall, [month]: Number(amount) || 0 } }));
    notify('Monthly budget saved');
  }, [notify]);

  const setCategoryBudget = useCallback((month, category, amount) => {
    setBudgets((prev) => ({
      ...prev,
      categories: {
        ...prev.categories,
        [month]: { ...(prev.categories?.[month] || {}), [category]: Number(amount) || 0 },
      },
    }));
    notify('Category budget saved');
  }, [notify]);

  const addCategory = useCallback((type, name) => {
    const clean = String(name || '').trim();
    if (!clean) return false;
    if (categories[type].some((x) => x.toLowerCase() === clean.toLowerCase())) return false;
    setCategories((prev) => ({ ...prev, [type]: [...prev[type], clean] }));
    notify('Category created');
    return true;
  }, [categories, notify]);

  const renameCategory = useCallback((type, oldName, newName) => {
    const clean = String(newName || '').trim();
    if (!clean) return false;
    setCategories((prev) => ({ ...prev, [type]: prev[type].map((c) => c === oldName ? clean : c) }));
    setTransactions((prev) => prev.map((tx) => tx.type === type && tx.category === oldName ? { ...tx, category: clean, updatedAt: new Date().toISOString() } : tx));
    notify('Category renamed');
    return true;
  }, [notify]);

  const deleteCategory = useCallback(async (type, name) => {
    if (name === 'Other') { notify('The Other category cannot be deleted.', 'warning'); return; }
    const used = transactions.some((tx) => tx.type === type && tx.category === name);
    const ok = await confirm({
      title: `Delete ${name}?`,
      message: used ? 'Existing transactions in this category will be moved to Other.' : 'This category will be permanently removed.',
      confirmText: 'Delete category', danger: true,
    });
    if (!ok) return;
    if (used) setTransactions((prev) => prev.map((tx) => tx.type === type && tx.category === name ? { ...tx, category: 'Other' } : tx));
    setCategories((prev) => ({ ...prev, [type]: prev[type].filter((c) => c !== name) }));
    notify('Category deleted');
  }, [confirm, notify, transactions]);

  const addRecurring = useCallback((item) => {
    setRecurring((prev) => [...prev, { ...item, id: uid('rec'), amount: Number(item.amount) }]);
    notify('Recurring template created');
  }, [notify]);

  const deleteRecurring = useCallback(async (id) => {
    const ok = await confirm({ title: 'Delete recurring template?', message: 'The template will be removed. Existing transactions are unchanged.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    setRecurring((prev) => prev.filter((r) => r.id !== id));
    notify('Recurring template deleted');
  }, [confirm, notify]);

  const advanceRecurring = useCallback((item) => {
    const date = new Date(`${item.nextDueDate}T12:00:00`);
    if (item.frequency === 'weekly') date.setDate(date.getDate() + 7);
    else if (item.frequency === 'yearly') date.setFullYear(date.getFullYear() + 1);
    else date.setMonth(date.getMonth() + 1);
    const nextDueDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    setRecurring((prev) => prev.map((r) => r.id === item.id ? { ...r, nextDueDate } : r));
  }, []);

  const addRecurringAsTransaction = useCallback((item) => {
    const now = new Date().toISOString();
    setTransactions((prev) => [{
      id: uid('tx'), type: item.type, amount: Number(item.amount), category: item.category,
      title: item.title, note: 'Added from recurring template', date: item.nextDueDate,
      paymentMethod: item.paymentMethod || '', createdAt: now, updatedAt: now,
    }, ...prev]);
    advanceRecurring(item);
    notify('Recurring transaction added');
  }, [advanceRecurring, notify]);

  const skipRecurring = useCallback((item) => { advanceRecurring(item); notify('Due occurrence skipped', 'info'); }, [advanceRecurring, notify]);

  const loadDemoData = useCallback(async () => {
    const ok = transactions.length === 0 || await confirm({ title: 'Load demo data?', message: 'Demo transactions will be added without deleting your existing data.', confirmText: 'Load demo data' });
    if (!ok) return;
    const demo = createDemoTransactions();
    setTransactions((prev) => [...demo, ...prev]);
    const month = currentMonthKey();
    setBudgets((prev) => ({
      ...prev,
      overall: { ...prev.overall, [month]: prev.overall?.[month] || 35000 },
      categories: { ...prev.categories, [month]: { Food: 8500, Transport: 4000, Entertainment: 3000, ...(prev.categories?.[month] || {}) } },
    }));
    notify('Demo data loaded');
  }, [confirm, notify, transactions.length]);

  const resetAllData = useCallback(async () => {
    const ok = await confirm({ title: 'Reset all data?', message: 'This permanently removes local transactions, budgets, categories, recurring templates, and preferences from this browser.', confirmText: 'Reset All Data', danger: true });
    if (!ok) return;
    setTransactions([]);
    setCategories(defaultCategories);
    setBudgets(defaultBudgets);
    setRecurring([]);
    setSettings(DEFAULT_SETTINGS);
    Object.values(STORAGE_KEYS).forEach((key) => { try { window.localStorage.removeItem(key); } catch {} });
    try { window.localStorage.setItem(STORAGE_KEYS.dataVersion, String(DATA_VERSION)); } catch {}
    notify('All data reset', 'info');
  }, [confirm, notify]);

  const restoreData = useCallback((payload) => {
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.transactions)) throw new Error('Invalid backup schema.');
    if (payload.transactions.some((tx) => !tx.id || !['income', 'expense'].includes(tx.type) || !Number.isFinite(Number(tx.amount)))) throw new Error('Backup contains invalid transactions.');
    setTransactions(payload.transactions);
    setCategories(payload.categories || defaultCategories);
    setBudgets(payload.budgets || defaultBudgets);
    setRecurring(Array.isArray(payload.recurring) ? payload.recurring : []);
    setSettings({ ...DEFAULT_SETTINGS, ...(payload.settings || {}) });
    notify('Backup restored');
  }, [notify]);

  const backupPayload = useMemo(() => ({
    dataVersion: DATA_VERSION,
    exportedAt: new Date().toISOString(),
    transactions, categories, budgets, recurring, settings,
  }), [transactions, categories, budgets, recurring, settings]);

  const signOut = useCallback(() => supabase?.auth.signOut(), []);
  const value = useMemo(() => ({
    user, authLoading, transactionLoading, transactionError, signOut,
    transactions, setTransactions, categories, budgets, recurring, settings, setSettings,
    selectedMonth, setSelectedMonth, transactionModal, openTransaction, closeTransaction,
    saveTransaction, deleteTransaction, setOverallBudget, setCategoryBudget,
    addCategory, renameCategory, deleteCategory,
    addRecurring, deleteRecurring, addRecurringAsTransaction, skipRecurring,
    loadDemoData, resetAllData, restoreData, backupPayload,
    paymentMethods: DEFAULT_PAYMENT_METHODS,
    toasts, setToasts, notify, confirm, confirmState, closeConfirm,
  }), [transactions, categories, budgets, recurring, settings, selectedMonth, transactionModal, openTransaction, closeTransaction, saveTransaction, deleteTransaction, setOverallBudget, setCategoryBudget, addCategory, renameCategory, deleteCategory, addRecurring, deleteRecurring, addRecurringAsTransaction, skipRecurring, loadDemoData, resetAllData, restoreData, backupPayload, toasts, notify, confirm, confirmState, closeConfirm, user, authLoading, transactionLoading, transactionError, signOut]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};
