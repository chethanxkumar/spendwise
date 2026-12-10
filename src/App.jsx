import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Modal from './components/Modal';
import TransactionForm from './components/TransactionForm';
import { ConfirmDialog, ToastStack } from './components/Feedback';
import { useApp } from './context/AppContext';
import DashboardPage from './pages/DashboardPage';
import TransactionsPage from './pages/TransactionsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import BudgetPage from './pages/BudgetPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import AuthPage from './components/AuthPage';

export default function App() {
  const { transactionModal, closeTransaction, user, authLoading, transactionLoading, transactionError } = useApp();
  if (authLoading) return <main className="auth-page"><p>Checking your session…</p></main>;
  if (!user) return <AuthPage />;
  return <>
    {transactionLoading && <div className="data-status" role="status">Loading transactions…</div>}
    {transactionError && <div className="data-error" role="alert">{transactionError}</div>}
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/budget" element={<BudgetPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
    <Modal open={transactionModal.open} title={transactionModal.editing ? 'Edit Transaction' : 'Add Transaction'} onClose={closeTransaction}><TransactionForm /></Modal>
    <ConfirmDialog />
    <ToastStack />
  </>;
}
