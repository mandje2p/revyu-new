import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';

export interface Theme {
  id: string;
  name: string;
  colors: {
    primary: string;
    primaryHover: string;
    primaryLight: string;
    secondary: string;
    accent: string;
    background: string;
    backgroundGradient: string;
    backgroundGradientDark: string;
    pageBackground: string;
    contentBackground: string;
    chartColor: string;
    chartColorSecondary: string;
    iconColor: string;
    cardBackground: string;
    text: string;
    textSecondary: string;
    border: string;
    sidebar: string;
    sidebarHover: string;
  };
}

const themes: Theme[] = [
  {
    id: 'bordeaux',
    name: 'Bordeaux',
    colors: {
      primary: '#8B3A3A',
      primaryHover: '#6B2A2A',
      primaryLight: '#E8DCC8',
      secondary: '#8B3A3A',
      accent: '#8B3A3A',
      background: 'linear-gradient(180deg,#FFFFFF_0%,#E8DCC8_100%)',
      backgroundGradient: 'linear-gradient(180deg, #E8DCC8 0%, #8B3A3A 100%)',
      backgroundGradientDark: 'linear-gradient(135deg, #8B3A3A 0%, #6B2A2A 100%)',
      pageBackground: 'linear-gradient(180deg, #E8DCC8 0%, #8B3A3A 100%)',
      contentBackground: '#E8DCC8',
      chartColor: '#8B3A3A',
      chartColorSecondary: '#6B2A2A',
      iconColor: '#8B3A3A',
      cardBackground: '#FFFFFF',
      text: '#3C2F2F',
      textSecondary: '#6b7280',
      border: '#D9CCC0',
      sidebar: '#8B3A3A',
      sidebarHover: '#6B2A2A',
    }
  },
  {
    id: 'purple',
    name: 'Purple/Violet',
    colors: {
      primary: '#C4BAD9',
      primaryHover: '#B8A8D1',
      primaryLight: '#ECE8F3',
      secondary: '#9C27B0',
      accent: '#7C3AED',
      background: 'linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)',
      backgroundGradient: 'linear-gradient(180deg, #ECE8F3 0%, #C4BAD9 100%)',
      backgroundGradientDark: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      pageBackground: 'linear-gradient(180deg, #ECE8F3 0%, #C4BAD9 100%)',
      contentBackground: '#ECE8F3',
      chartColor: '#C4BAD9',
      chartColorSecondary: '#B8A8D1',
      iconColor: '#C4BAD9',
      cardBackground: '#F4F4F4',
      text: '#2d2d2d',
      textSecondary: '#6b7280',
      border: '#e0e0e0',
      sidebar: '#212121',
      sidebarHover: '#323231',
    }
  },
  {
    id: 'red',
    name: 'Light Red',
    colors: {
      primary: '#FCA5A5',
      primaryHover: '#F87171',
      primaryLight: '#FEF2F2',
      secondary: '#EF4444',
      accent: '#DC2626',
      background: 'linear-gradient(180deg,#FFFFFF_0%,#FECACA_100%)',
      backgroundGradient: 'linear-gradient(180deg, #FEF2F2 0%, #FCA5A5 100%)',
      backgroundGradientDark: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)',
      pageBackground: 'linear-gradient(180deg, #FEF2F2 0%, #FCA5A5 100%)',
      contentBackground: '#FEF2F2',
      chartColor: '#FCA5A5',
      chartColorSecondary: '#F87171',
      iconColor: '#FCA5A5',
      cardBackground: '#FEF2F2',
      text: '#2d2d2d',
      textSecondary: '#6b7280',
      border: '#FECACA',
      sidebar: '#212121',
      sidebarHover: '#323231',
    }
  },
  {
    id: 'blue',
    name: 'Light Blue',
    colors: {
      primary: '#93C5FD',
      primaryHover: '#60A5FA',
      primaryLight: '#EFF6FF',
      secondary: '#3B82F6',
      accent: '#2563EB',
      background: 'linear-gradient(180deg,#FFFFFF_0%,#BFDBFE_100%)',
      backgroundGradient: 'linear-gradient(180deg, #EFF6FF 0%, #93C5FD 100%)',
      backgroundGradientDark: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      pageBackground: 'linear-gradient(180deg, #EFF6FF 0%, #93C5FD 100%)',
      contentBackground: '#EFF6FF',
      chartColor: '#93C5FD',
      chartColorSecondary: '#60A5FA',
      iconColor: '#93C5FD',
      cardBackground: '#EFF6FF',
      text: '#2d2d2d',
      textSecondary: '#6b7280',
      border: '#BFDBFE',
      sidebar: '#212121',
      sidebarHover: '#323231',
    }
  },
  {
    id: 'green',
    name: 'Light Green',
    colors: {
      primary: '#86EFAC',
      primaryHover: '#4ADE80',
      primaryLight: '#F0FDF4',
      secondary: '#22C55E',
      accent: '#16A34A',
      background: 'linear-gradient(180deg,#FFFFFF_0%,#BBF7D0_100%)',
      backgroundGradient: 'linear-gradient(180deg, #F0FDF4 0%, #86EFAC 100%)',
      backgroundGradientDark: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
      pageBackground: 'linear-gradient(180deg, #F0FDF4 0%, #86EFAC 100%)',
      contentBackground: '#F0FDF4',
      chartColor: '#86EFAC',
      chartColorSecondary: '#4ADE80',
      iconColor: '#86EFAC',
      cardBackground: '#F0FDF4',
      text: '#2d2d2d',
      textSecondary: '#6b7280',
      border: '#BBF7D0',
      sidebar: '#212121',
      sidebarHover: '#323231',
    }
  }
];

interface ThemeContextType {
  currentTheme: Theme;
  setTheme: (themeId: string) => void;
  themes: Theme[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentTheme, setCurrentTheme] = useState<Theme>(themes[0]); // Default to bordeaux

  // Load saved theme from localStorage on mount
  useEffect(() => {
    const savedThemeId = localStorage.getItem('selectedTheme');
    if (savedThemeId) {
      const savedTheme = themes.find(theme => theme.id === savedThemeId);
      if (savedTheme) {
        setCurrentTheme(savedTheme);
      }
    }
  }, []);

  // Apply theme CSS variables to document root
  useEffect(() => {
    const root = document.documentElement;
    const colors = currentTheme.colors;
    
    root.style.setProperty('--theme-primary', colors.primary);
    root.style.setProperty('--theme-primary-hover', colors.primaryHover);
    root.style.setProperty('--theme-primary-light', colors.primaryLight);
    root.style.setProperty('--theme-secondary', colors.secondary);
    root.style.setProperty('--theme-accent', colors.accent);
    root.style.setProperty('--theme-background', colors.background);
    root.style.setProperty('--theme-background-gradient', colors.backgroundGradient);
    root.style.setProperty('--theme-background-gradient-dark', colors.backgroundGradientDark);
    root.style.setProperty('--theme-page-background', colors.pageBackground);
    root.style.setProperty('--theme-content-background', colors.contentBackground);
    root.style.setProperty('--theme-chart-color', colors.chartColor);
    root.style.setProperty('--theme-chart-color-secondary', colors.chartColorSecondary);
    root.style.setProperty('--theme-icon-color', colors.iconColor);
    root.style.setProperty('--theme-card-background', colors.cardBackground);
    root.style.setProperty('--theme-text', colors.text);
    root.style.setProperty('--theme-text-secondary', colors.textSecondary);
    root.style.setProperty('--theme-border', colors.border);
    root.style.setProperty('--theme-sidebar', colors.sidebar);
    root.style.setProperty('--theme-sidebar-hover', colors.sidebarHover);
  }, [currentTheme]);

  const setTheme = (themeId: string) => {
    const theme = themes.find(t => t.id === themeId);
    if (theme) {
      setCurrentTheme(theme);
      localStorage.setItem('selectedTheme', themeId);
    }
  };

  return (
    <ThemeContext.Provider value={{ currentTheme, setTheme, themes }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};