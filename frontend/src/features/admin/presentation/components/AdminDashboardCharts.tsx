"use client";

import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import dynamic from "next/dynamic";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AdminGrowthPoint } from "@/features/admin/domain/entities/AdminDashboard";

const numberFormatter = new Intl.NumberFormat("en-US");
const monthFormatter = (locale: string) => new Intl.DateTimeFormat(locale, {
  month: "short",
  timeZone: "UTC",
});

export interface DistributionEntry {
  name: string;
  value: number;
  color: string;
}

interface GrowthChartProps {
  data: AdminGrowthPoint[];
}

interface DistributionChartProps {
  data: DistributionEntry[];
}

function PlatformGrowthChart({ data }: GrowthChartProps) {
  const t = useJobBoardText();
  const month = monthFormatter(useJobSearchLanguage() === "th" ? "th-TH" : "en-US");
  const chartData = data.map((point) => ({
    ...point,
    month: month.format(new Date(`${point.month}-01T00:00:00Z`)),
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={chartData} margin={{ top: 10, right: 18, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id="usersGradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="jobsGradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.24} />
            <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="applicationsGradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="#f97316" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 12 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fill: "#64748b", fontSize: 12 }} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip
          cursor={{ stroke: "#94a3b8", strokeWidth: 1 }}
          contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "8px", boxShadow: "0 10px 25px rgb(15 23 42 / 0.08)" }}
        />
        <Area type="monotone" dataKey="applications" stroke="#f97316" strokeWidth={3} fill="url(#applicationsGradient)" name={t("Applications")} />
        <Area type="monotone" dataKey="newUsers" stroke="#10b981" strokeWidth={3} fill="url(#usersGradient)" name={t("New users")} />
        <Area type="monotone" dataKey="newJobListings" stroke="#2563eb" strokeWidth={3} fill="url(#jobsGradient)" name={t("New jobs")} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function UserDistributionChart({ data }: DistributionChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={72} outerRadius={104} paddingAngle={3} stroke="none">
          {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
        </Pie>
        <Tooltip
          formatter={(value, name) => [numberFormatter.format(Number(value ?? 0)), String(name)]}
          contentStyle={{ border: "1px solid #e2e8f0", borderRadius: "8px", boxShadow: "0 10px 25px rgb(15 23 42 / 0.08)" }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export const GrowthChart = dynamic<GrowthChartProps>(() => Promise.resolve(PlatformGrowthChart), { ssr: false });
export const DistributionChart = dynamic<DistributionChartProps>(() => Promise.resolve(UserDistributionChart), { ssr: false });
