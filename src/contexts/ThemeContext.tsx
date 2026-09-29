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
    headerBackground: string;
    headerText: string;
    inputBackground: string;
    inputBorder: string;
    inputBorderFocus: string;
    inputText: string;
    label: string;
    labelSecondary: string;
    panelBackground: string;
    infoCardBackground: string;
  };
}

const themes: Theme[] = [
  {
    id: 'bordeaux',
    name: 'Bordeaux',
    colors: {
      primary: '#791F1D',
      primaryHover: '#5C1614',
      primaryLight: '#FDF2E6',
      secondary: '#791F1D',
      accent: '#791F1D',
      background: '#F4E7D7',
      backgroundGradient: '#F4E7D7',
      backgroundGradientDark: '#791F1D',
      pageBackground: '#F4E7D7',
      contentBackground: '#F4E7D7',
      chartColor: '#791F1D',
      chartColorSecondary: '#5C1614',
      iconColor: '#791F1D',
      cardBackground: 'transparent',
      text: '#2d2d2d',
      textSecondary: '#6b7280',
      border: '#D9CCC0',
      sidebar: '#791F1D',
      sidebarHover: '#5C1614',
      headerBackground: '#791F1D',
      headerText: '#FFFFFF',
      inputBackground: '#FDF1E6',
      inputBorder: '#D9CCC0',
      inputBorderFocus: '#791F1D',
      inputText: '#2d2d2d',
      label: '#2d2d2d',
      labelSecondary: '#6b7280',
      panelBackground: 'transparent',
      infoCardBackground: '#FDF2E6',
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
      background: '#ECE8F3',
      backgroundGradient: '#ECE8F3',
      backgroundGradientDark: '#C4BAD9',
      pageBackground: '#ECE8F3',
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
      headerBackground: '#261a42',
      headerText: '#FFFFFF',
      inputBackground: '#FFFFFF',
      inputBorder: '#ddd4ee',
      inputBorderFocus: '#b8a8d1',
      inputText: '#2d2d2d',
      label: '#1f1838',
      labelSecondary: '#6c6485',
      panelBackground: '#F4F4F4',
      infoCardBackground: '#FDF2E6',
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
      background: '#FEF2F2',
      backgroundGradient: '#FEF2F2',
      backgroundGradientDark: '#FCA5A5',
      pageBackground: '#FEF2F2',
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
      headerBackground: '#261a42',
      headerText: '#FFFFFF',
      inputBackground: '#FFFFFF',
      inputBorder: '#ddd4ee',
      inputBorderFocus: '#b8a8d1',
      inputText: '#2d2d2d',
      label: '#1f1838',
      labelSecondary: '#6c6485',
      panelBackground: '#F4F4F4',
      infoCardBackground: '#FDF2E6',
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
      background: '#EFF6FF',
      backgroundGradient: '#EFF6FF',
      backgroundGradientDark: '#93C5FD',
      pageBackground: '#EFF6FF',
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
      headerBackground: '#261a42',
      headerText: '#FFFFFF',
      inputBackground: '#FFFFFF',
      inputBorder: '#ddd4ee',
      inputBorderFocus: '#b8a8d1',
      inputText: '#2d2d2d',
      label: '#1f1838',
      labelSecondary: '#6c6485',
      panelBackground: '#F4F4F4',
      infoCardBackground: '#FDF2E6',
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
      background: '#F0FDF4',
      backgroundGradient: '#F0FDF4',
      backgroundGradientDark: '#86EFAC',
      pageBackground: '#F0FDF4',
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
      headerBackground: '#261a42',
      headerText: '#FFFFFF',
      inputBackground: '#FFFFFF',
      inputBorder: '#ddd4ee',
      inputBorderFocus: '#b8a8d1',
      inputText: '#2d2d2d',
      label: '#1f1838',
      labelSecondary: '#6c6485',
      panelBackground: '#F4F4F4',
      infoCardBackground: '#FDF2E6',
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
    // L'UI Nina n'existe qu'en bordeaux : on ignore un ancien thème (violet…) resté dans le navigateur.
    if (savedThemeId && savedThemeId !== 'bordeaux') {
      localStorage.removeItem('selectedTheme');
      return;
    }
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
    root.style.setProperty('--theme-header-background', colors.headerBackground);
    root.style.setProperty('--theme-header-text', colors.headerText);
    root.style.setProperty('--theme-input-background', colors.inputBackground);
    root.style.setProperty('--theme-input-border', colors.inputBorder);
    root.style.setProperty('--theme-input-border-focus', colors.inputBorderFocus);
    root.style.setProperty('--theme-input-text', colors.inputText);
    root.style.setProperty('--theme-label', colors.label);
    root.style.setProperty('--theme-label-secondary', colors.labelSecondary);
    root.style.setProperty('--theme-panel-background', colors.panelBackground);
    root.style.setProperty('--theme-shell-button', colors.sidebar);
    root.style.setProperty('--theme-shell-button-hover', colors.sidebarHover);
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