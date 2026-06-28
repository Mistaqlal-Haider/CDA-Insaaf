import { createContext, useContext, useState, useEffect, useCallback } from 'react';

/**
 * ThemeContext — CDA-Insaaf Global Dark / Light Mode
 *
 * Reads initial value from localStorage ('cda-theme').
 * Applies 'light-mode' class to <html> when light is active.
 * All CSS variables in index.css respond to this class switch.
 */

const ThemeContext = createContext({
  isDark: true,
  toggle: () => {},
});

export function ThemeProvider({ children }) {
  // Initialise from localStorage; default = dark
  const [isDark, setIsDark] = useState(() => {
    try {
      const saved = localStorage.getItem('cda-theme');
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  // Keep localStorage in sync
  useEffect(() => {
    try {
      localStorage.setItem('cda-theme', isDark ? 'dark' : 'light');
    } catch { /* storage unavailable */ }
  }, [isDark]);

  const toggle = useCallback(() => setIsDark(d => !d), []);

  return (
    <ThemeContext.Provider value={{ isDark, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

/** Hook — use anywhere: const { isDark, toggle } = useTheme(); */
export function useTheme() {
  return useContext(ThemeContext);
}
