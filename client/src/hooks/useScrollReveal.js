import { useEffect } from 'react';

/**
 * useScrollReveal — adds Intersection Observer + MutationObserver scroll-reveal behavior.
 * Automatically activates any `.reveal` element already within the viewport or added async.
 */
export default function useScrollReveal(options = {}) {
  const {
    threshold = 0.05,
    rootMargin = '0px 0px -16px 0px',
    once = true,
  } = options;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const revealVisibleInViewport = () => {
      const vh = window.innerHeight || 900;
      document.querySelectorAll('.reveal:not(.reveal-active)').forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh * 0.98) {
          el.classList.add('reveal-active');
        }
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('reveal-active'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top <= (window.innerHeight || 900)) {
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

    const observeAll = () => {
      revealVisibleInViewport();
      document.querySelectorAll('.reveal:not(.reveal-active)').forEach((el) => {
        observer.observe(el);
      });
    };

    observeAll();

    // Observe DOM mutations so async-loaded cards (Home featured shows, EventsExplore) never stay hidden
    const mutObserver = new MutationObserver(() => {
      observeAll();
    });
    mutObserver.observe(document.body, { childList: true, subtree: true });

    // Safety fallback on fast scroll
    window.addEventListener('scroll', revealVisibleInViewport, { passive: true });
    const fallbackTimer = window.setTimeout(revealVisibleInViewport, 450);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('scroll', revealVisibleInViewport);
      mutObserver.disconnect();
      observer.disconnect();
    };
  }, [threshold, rootMargin, once]);
}
