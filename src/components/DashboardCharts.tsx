import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { formatCurrency } from '../utils/formatters';

/**
 * Gráficos de la vista general. Están en un archivo aparte para que la
 * librería de gráficos (lo más pesado de la app) se descargue por separado.
 */

export interface DiaDelGrafico {
  day: string;
  fullDate: string;
  ingresos: number;
  egresos: number;
  balance: number;
}

export const GraficoDiario: React.FC<{ datos: DiaDelGrafico[]; mes: string; currencySymbol: string }> = ({
  datos,
  mes,
  currencySymbol,
}) => (
  <ResponsiveContainer width="100%" height="100%">
    <BarChart data={datos} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} accessibilityLayer={false}>
      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
      <YAxis
        tick={{ fontSize: 11, fill: '#64748b' }}
        axisLine={false}
        tickLine={false}
        tickFormatter={(val) => `$${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
      />
      <Tooltip
        formatter={(value: any) => [formatCurrency(Number(value), currencySymbol), '']}
        labelFormatter={(label) => `Día ${label} de ${mes}`}
        contentStyle={{
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          fontSize: '12px',
        }}
      />
      <Bar dataKey="ingresos" name="Ingresos" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={16} />
      <Bar dataKey="egresos" name="Egresos" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={16} />
    </BarChart>
  </ResponsiveContainer>
);

export interface PorcionDeEgresos {
  name: string;
  amount: number;
  color: string;
}

export const GraficoEgresos: React.FC<{ datos: PorcionDeEgresos[]; currencySymbol: string }> = ({ datos, currencySymbol }) => (
  <ResponsiveContainer width="100%" height="100%">
    <PieChart accessibilityLayer={false}>
      <Pie data={datos} dataKey="amount" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={3}>
        {datos.map((entry, index) => (
          <Cell key={`cell-${index}`} fill={entry.color} />
        ))}
      </Pie>
      <Tooltip
        formatter={(val: any) => [formatCurrency(Number(val), currencySymbol), '']}
        contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
      />
    </PieChart>
  </ResponsiveContainer>
);
