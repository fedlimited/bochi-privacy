import React, { createContext, useState, useContext, useEffect } from 'react';
import { useColorScheme } from 'react-native';

// Theme definitions
export const themes = {
  dark: {
    colors: {
      background: '#0f172a',
      surface: '#1e293b',
      surfaceLight: '#334155',
      primary: '#f59e0b',
      primaryDark: '#d97706',
      text: '#ffffff',
      textSecondary: '#94a3b8',
      textMuted: '#64748b',
      border: '#334155',
      success: '#10b981',
      error: '#ef4444',
      warning: '#f59e0b',
      info: '#3b82f6',
      card: '#1e293b',
      input: '#334155',
      inputBorder: '#475569',
    },
    statusBar: 'light-content',
  },
  light: {
    colors: {
      background: '#ffffff',
      surface: '#f8fafc',
      surfaceLight: '#f1f5f9',
      primary: '#f59e0b',
      primaryDark: '#d97706',
      text: '#0f172a',
      textSecondary: '#475569',
      textMuted: '#64748b',
      border: '#e2e8f0',
      success: '#10b981',
      error: '#ef4444',
      warning: '#f59e0b',
      info: '#3b82f6',
      card: '#ffffff',
      input: '#f1f5f9',
      inputBorder: '#e2e8f0',
    },
    statusBar: 'dark-content',
  },
};

const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setTheme] = useState('dark');
  const [isLoading, setIsLoading] = useState(false);

  // Use system preference as default
  useEffect(() => {
    setTheme(systemColorScheme === 'dark' ? 'dark' : 'light');
  }, [systemColorScheme]);

  const toggleTheme = () => {
    console.log('Toggling theme from:', theme);
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const setThemeMode = (mode) => {
    if (mode === 'dark' || mode === 'light') {
      setTheme(mode);
    }
  };

  const themeColors = themes[theme].colors;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        colors: themeColors,
        toggleTheme,
        setThemeMode,
        isLoading,
        isDark: theme === 'dark',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};