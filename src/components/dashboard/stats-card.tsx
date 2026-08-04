import React from "react";

interface StatsCardProps {
  label: string;
  value: string;
  description: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({ label, value, description }) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      <p className="text-xs uppercase tracking-wider text-gray-500 font-semibold mb-3">
        {label}
      </p>
      <p className="text-4xl font-bold text-[#8B4545] mb-3">{value}</p>
      <p className="text-sm text-gray-600">{description}</p>
    </div>
  );
};
