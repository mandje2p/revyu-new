import React, { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

interface QuickAction {
  label: string;
  hint: string;
  onClick: () => void;
}

interface QuickActionsCarouselProps {
  actions: QuickAction[];
  itemsPerPage?: number;
}

export const QuickActionsCarousel: React.FC<QuickActionsCarouselProps> = ({
  actions,
  itemsPerPage = 4,
}) => {
  const [currentPage, setCurrentPage] = useState(0);

  const totalPages = Math.ceil(actions.length / itemsPerPage);
  const visibleActions = actions.slice(
    currentPage * itemsPerPage,
    (currentPage + 1) * itemsPerPage
  );

  const handlePrev = () => {
    setCurrentPage((prev) => (prev > 0 ? prev - 1 : totalPages - 1));
  };

  const handleNext = () => {
    setCurrentPage((prev) => (prev < totalPages - 1 ? prev + 1 : 0));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={handlePrev}
          className="flex-shrink-0 rounded-full border border-[#791F1D] p-2 text-[#791F1D] hover:bg-[#791F1D]/10"
          aria-label="Previous actions"
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
          {visibleActions.map((action, idx) => (
            <button
              key={idx}
              type="button"
              onClick={action.onClick}
              className="flex flex-col items-start gap-4 rounded-[16px] border-2 border-[#791F1D] bg-transparent px-5 py-6 text-left hover:bg-[#791F1D]/5 transition min-h-[150px] justify-start"
            >
              <span className="text-[15px] font-medium text-[#2d2d2d] leading-tight line-clamp-3">{action.label}</span>
              <span className="text-[13px] text-[#6b7280] leading-tight">{action.hint}</span>
            </button>
          ))}
        </div>

        <button
          onClick={handleNext}
          className="flex-shrink-0 rounded-full border border-[#791F1D] p-2 text-[#791F1D] hover:bg-[#791F1D]/10"
          aria-label="Next actions"
        >
          <ChevronRightIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="flex items-center justify-center gap-2">
        {Array.from({ length: totalPages }).map((_, idx) => (
          <div
            key={idx}
            className={`h-2 rounded-full transition-all ${
              idx === currentPage ? 'w-6 bg-[#791F1D]' : 'w-2 bg-[#D9CCC0]'
            }`}
          />
        ))}
      </div>

      <div className="text-center text-[12px] text-[#6b7280]">
        {currentPage + 1} / {totalPages}
      </div>
    </div>
  );
};
