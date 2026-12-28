"use client";

import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "#191916",
  border: "none",
  borderRadius: "12px",
  color: "#F7F3E9",
  fontSize: "12px",
  padding: "10px 14px",
};

export function VolumeChart({ data }: { data: { day: string; sell: number; buy: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="sellGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#287A50" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#287A50" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="buyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C58A36" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#C58A36" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E6DFD2" vertical={false} />
        <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#77736B" }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#77736B" }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area type="monotone" dataKey="sell" name="Sell volume" stroke="#287A50" strokeWidth={2.5} fill="url(#sellGrad)" />
        <Area type="monotone" dataKey="buy" name="Buy volume" stroke="#C58A36" strokeWidth={2.5} fill="url(#buyGrad)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CategoryBarChart({ data }: { data: { name: string; volume: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" stroke="#E6DFD2" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#77736B" }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "#191916" }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="volume" name="Volume" fill="#191916" radius={[0, 8, 8, 0]} barSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SignupsChart({ data }: { data: { day: string; users: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="userGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#191916" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#191916" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E6DFD2" vertical={false} />
        <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#77736B" }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#77736B" }} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area type="monotone" dataKey="users" name="New users" stroke="#191916" strokeWidth={2.5} fill="url(#userGrad)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
