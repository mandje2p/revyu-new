import React, { useState } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface LanguageSwitcherProps {
  position?: 'top-right' | 'inline';
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  position = 'top-right',
  size = 'md',
  showText = true
}) => {
  const { language, setLanguage, availableLanguages, getLanguageInfo } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  
  const currentLang = getLanguageInfo(language);
  
  const sizeClasses = {
    sm: 'text-[10px] px-2 py-1',
    md: 'text-[12px] px-3 py-2', 
    lg: 'text-[14px] px-4 py-3'
  };
  
  const positionClasses = {
    'top-right': 'absolute top-4 right-4 z-50',
    'inline': 'relative'
  };

  const handleLanguageChange = (langCode: 'en' | 'fr' | 'es') => {
    setLanguage(langCode);
    setIsOpen(false);
    
    // Store preference in localStorage for persistence
    localStorage.setItem('gameLanguagePreference', langCode);
  };

  return (
    <div className={`${positionClasses[position]}`}>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`
            bg-white bg-opacity-90 hover:bg-opacity-100 
            border border-gray-300 rounded-lg 
            flex items-center space-x-2 
            transition-all duration-200 
            shadow-sm hover:shadow-md
            ${sizeClasses[size]}
          `}
        >
          <span className="text-lg">{currentLang.flag}</span>
          {showText && (
            <span className="font-medium text-gray-700">{currentLang.name}</span>
          )}
          <ChevronDownIcon className={`w-3 h-3 text-gray-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
        
        {isOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-10" 
              onClick={() => setIsOpen(false)}
            />
            
            {/* Dropdown */}
            <div className="absolute top-full right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-20 min-w-[140px]">
              {availableLanguages.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => handleLanguageChange(lang.code)}
                  className={`
                    w-full flex items-center space-x-3 px-3 py-2 
                    text-left hover:bg-gray-50 transition-colors
                    first:rounded-t-lg last:rounded-b-lg
                    ${language === lang.code ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}
                    ${sizeClasses[size]}
                  `}
                >
                  <span className="text-lg">{lang.flag}</span>
                  <span className="font-medium">{lang.name}</span>
                  {language === lang.code && (
                    <div className="ml-auto w-2 h-2 bg-blue-600 rounded-full" />
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};