import React from 'react';
import { Area, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/finance';
import EmptyState from './EmptyState';

function ChartTooltip({ active, payload, label }) {
  const { settings } = useApp();
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><strong>{label || payload[0]?.payload?.category}</strong>{payload.map((p) => <span key={p.dataKey || p.name}>{p.name}: {formatCurrency(p.value, settings.currency)}</span>)}</div>;
}

export function IncomeExpenseChart({ data }) {
  const { settings } = useApp();
  const cursorFill = settings.theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  if (!data.length) return <EmptyState title="No chart data" message="Add transactions across one or more months to visualize income and expenses." />;
  return <div className="chart-wrap" style={{ background: 'transparent' }}><ResponsiveContainer width="100%" height={280}><BarChart data={data} style={{ background: 'transparent' }}><CartesianGrid stroke="var(--chart-grid)" fill="transparent" vertical={false} /><XAxis dataKey="month" tickFormatter={(v) => v.slice(5)} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} /><Tooltip content={<ChartTooltip />} cursor={{ fill: cursorFill }} /><Bar dataKey="income" name="Income" fill="var(--positive)" radius={[6,6,0,0]} /><Bar dataKey="expense" name="Expense" fill="var(--negative)" radius={[6,6,0,0]} /></BarChart></ResponsiveContainer></div>;
}

export function CategoryChart({ data }) {
  if (!data.length) return <EmptyState title="No expense data" message="Add expenses in the selected period to see category distribution." />;
  const fills = ['var(--accent)', 'var(--positive)', 'var(--warning)', 'var(--negative)', 'var(--purple)', 'var(--blue)', 'var(--teal)'];
  return <div className="chart-wrap" style={{ background: 'transparent' }}><ResponsiveContainer width="100%" height={280}><PieChart style={{ background: 'transparent' }}><Pie data={data.slice(0, 7)} dataKey="value" nameKey="category" innerRadius={65} outerRadius={100} paddingAngle={2}>{data.slice(0, 7).map((entry, index) => <Cell key={entry.category} fill={fills[index % fills.length]} />)}</Pie><Tooltip content={<ChartTooltip />} cursor={false} /></PieChart></ResponsiveContainer></div>;
}

export function TrendChart({ data }) {
  const { settings } = useApp();
  const cursorFill = settings.theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  if (!data.length) return <EmptyState title="No trend data" message="Monthly trends will appear after you add dated transactions." />;
  return <div className="chart-wrap" style={{ background: 'transparent' }}><ResponsiveContainer width="100%" height={280}><LineChart data={data} style={{ background: 'transparent' }}><defs><linearGradient id="expense-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#8b7cf6" /><stop offset="100%" stopColor="#FF6B6B" /></linearGradient><linearGradient id="income-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#2DD4A7" /><stop offset="100%" stopColor="#7C5CFF" /></linearGradient><linearGradient id="expense-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF6B6B" stopOpacity=".22" /><stop offset="100%" stopColor="#FF6B6B" stopOpacity="0" /></linearGradient><linearGradient id="income-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2DD4A7" stopOpacity=".2" /><stop offset="100%" stopColor="#2DD4A7" stopOpacity="0" /></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" fill="transparent" vertical={false} /><XAxis dataKey="month" tickFormatter={(v) => v.slice(5)} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} /><Tooltip content={<ChartTooltip />} cursor={{ fill: cursorFill }} /><Area type="monotone" dataKey="expense" stroke="none" fill="url(#expense-area)" animationDuration={600} animationEasing="ease-out" /><Area type="monotone" dataKey="income" stroke="none" fill="url(#income-area)" animationDuration={600} animationEasing="ease-out" /><Line type="monotone" dataKey="expense" name="Expense" stroke="url(#expense-line)" strokeWidth={3} dot={{ r: 3, fill: '#FF6B6B', stroke: 'none' }} animationDuration={600} animationEasing="ease-out" /><Line type="monotone" dataKey="income" name="Income" stroke="url(#income-line)" strokeWidth={2.5} dot={false} animationDuration={600} animationEasing="ease-out" /></LineChart></ResponsiveContainer></div>;
}
