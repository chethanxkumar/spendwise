import React from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { shiftMonth } from '../utils/finance';

export default function MonthSelect() {
  const { selectedMonth, setSelectedMonth } = useApp();
  return <div className="month-select">
    <CalendarDays size={17} />
    <button type="button" className="month-step" aria-label="Previous month" onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}><ChevronLeft size={17} /></button>
    <label><span className="sr-only">Selected month</span><input type="month" value={selectedMonth} onChange={(event) => event.target.value && setSelectedMonth(event.target.value)} /></label>
    <button type="button" className="month-step" aria-label="Next month" onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}><ChevronRight size={17} /></button>
  </div>;
}
