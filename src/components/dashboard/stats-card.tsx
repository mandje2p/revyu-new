import React from "react";

interface StatsCardProps {
  label: string;
  value: string;
  description: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({ label, value, description }) => {
  return (
    <div className="bg-[#F5EFE7] rounded-2xl border-2 border-[#8B4545] p-5 md:p-6">
      <p className="text-xs uppercase tracking-wider text-[#8B4545] font-semibold mb-3">
        {label}
      </p>
      <p className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">{value}</p>
      <p className="text-xs md:text-sm text-gray-600 leading-relaxed">{description}</p>
    </div>
  );
};
