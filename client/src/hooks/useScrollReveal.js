import { useEffect, useRef } from 'react';

/**
 * useScrollReveal — adds Intersection Observer scroll-reveal behavior.
 * Elements with class `reveal` get `reveal-active` when they enter the viewport.
 */
export default function useScrollReveal(options = {}) {
  const {
    threshold = 0.12,
    rootMargin = '0px 0px -80px 0px',
    once = true,
  } = options;

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-active');
            if (once) {
              observer.unobserve(entry.target);
            }
          } else if (!once) {
            entry.target.classList.remove('reveal-active');
          }
        });
      },
      { threshold, rootMargin },
    );

    const elements = document.querySelectorAll('.reveal');
    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);
}
