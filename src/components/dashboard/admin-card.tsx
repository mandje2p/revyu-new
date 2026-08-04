import React from "react";

interface Tag {
  label: string;
  value: string;
  variant: "primary" | "warning" | "success";
}

interface AdminCardProps {
  title: string;
  value: string;
  description: string;
  badge: string;
  icon: string;
  tags: Tag[];
}

export const AdminCard: React.FC<AdminCardProps> = ({
  title,
  value,
  description,
  badge,
  icon,
  tags,
}) => {
  const getTagStyle = (variant: string) => {
    switch (variant) {
      case "primary":
        return "bg-[#C9A87C] text-white";
      case "warning":
        return "bg-[#E8D4B8] text-gray-800";
      case "success":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="bg-white rounded-xl md:rounded-2xl border border-gray-200 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs md:text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-3xl md:text-4xl font-bold text-gray-900">{value}</p>
        </div>
        <span className="text-2xl md:text-3xl">{icon}</span>
      </div>

      {/* Description */}
      <p className="text-xs md:text-sm text-gray-600 mb-4 line-clamp-2 md:line-clamp-none">{description}</p>

      {/* Tags */}
      <div className="flex flex-wrap gap-2 mb-4">
        {tags.map((tag, idx) => (
          <span key={idx} className={`text-xs px-2 md:px-3 py-1 rounded-full font-medium ${getTagStyle(tag.variant)}`}>
            {tag.label} <span className="font-bold">·</span> {tag.value}
          </span>
        ))}
      </div>

      {/* Button */}
      <button className="w-full bg-[#8B4545] hover:bg-[#5C2E2E] text-white rounded-full py-2 md:py-3 text-xs md:text-sm font-medium transition-colors">
        {badge}
      </button>
    </div>
  );
};
