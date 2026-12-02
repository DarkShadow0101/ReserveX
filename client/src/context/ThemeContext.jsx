import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext({
  theme: 'dark',
  isDark: true,
  toggleTheme: () => {},
  setTheme: () => {}
});

const THEME_STORAGE_KEY = 'reservex-theme';

function resolveOrigin(eventOrOrigin) {
  if (typeof window === 'undefined') return { x: 0, y: 0 };

  const rect = eventOrOrigin?.currentTarget?.getBoundingClientRect?.();
  if (rect && rect.width > 0) {
    return {
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2)
    };
  }

  if (
    typeof eventOrOrigin?.clientX === 'number' &&
    typeof eventOrOrigin?.clientY === 'number' &&
    (eventOrOrigin.clientX > 0 || eventOrOrigin.clientY > 0)
  ) {
    return { x: eventOrOrigin.clientX, y: eventOrOrigin.clientY };
  }

  // Default to top-right corner
  return { x: Math.max(window.innerWidth - 40, 0), y: 28 };
}

/**
 * Provides persistent Light/Dark mode state and a GPU-composited radial flow
 * transition from the top-right toggle origin using the View Transitions API.
 */
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access restrictions
    }
    return 'dark';
  });

  const applyDocumentTheme = useCallback((nextTheme, animate = false) => {
    const root = document.documentElement;
    if (animate) {
      root.classList.add('theme-transitioning');
    }

    root.classList.remove('light', 'dark');
    root.classList.add(nextTheme);
    root.setAttribute('data-theme', nextTheme);
    root.style.colorScheme = nextTheme;

    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write errors
    }

    if (animate) {
      window.setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 360);
    }
  }, []);

  useEffect(() => {
    applyDocumentTheme(theme, false);
  }, [theme, applyDocumentTheme]);

  const transitionTheme = useCallback(
    (nextTheme, eventOrOrigin) => {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

      if (
        !prefersReduced &&
        typeof document !== 'undefined' &&
        typeof document.startViewTransition === 'function'
      ) {
        const { x, y } = resolveOrigin(eventOrOrigin);
        const endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );

        const transition = document.startViewTransition(() => {
          flushSync(() => {
            applyDocumentTheme(nextTheme, false);
            setThemeState(nextTheme);
          });
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`
                ],
                opacity: [0.55, 1],
                filter: ['blur(5px)', 'blur(0px)']
              },
              {
                duration: 300,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                pseudoElement: '::view-transition-new(root)'
              }
            );
            document.documentElement.animate(
              {
                filter: ['blur(0px)', 'blur(2px)']
              },
              {
                duration: 300,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                pseudoElement: '::view-transition-old(root)'
              }
            );
          })
          .catch(() => {});
        return;
      }

      applyDocumentTheme(nextTheme, !prefersReduced);
      setThemeState(nextTheme);
    },
    [applyDocumentTheme]
  );

  const setTheme = useCallback(
    (nextTheme, eventOrOrigin) => {
      if (nextTheme !== 'light' && nextTheme !== 'dark') return;
      transitionTheme(nextTheme, eventOrOrigin);
    },
    [transitionTheme]
  );

  const toggleTheme = useCallback(
    (eventOrOrigin) => {
      const next = theme === 'dark' ? 'light' : 'dark';
      transitionTheme(next, eventOrOrigin);
      return next;
    },
    [theme, transitionTheme]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
