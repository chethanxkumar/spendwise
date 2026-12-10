import React from 'react';

export default function ChartRangeSelect({ value, onChange }) {
  return <label className="chart-range-select"><span className="sr-only">Cash flow chart range</span><select value={value} onChange={(event) => onChange(event.target.value)}><option value="6">Last 6 months</option><option value="12">Last 12 months</option><option value="all">All time</option></select></label>;
}
