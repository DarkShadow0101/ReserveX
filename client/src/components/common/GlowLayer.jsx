import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * GlowLayer renders ambient background lighting orbs on the customer storefront.
 * Disabled in Organizer Studio (/organizer) to keep operational surfaces matte and high-contrast.
 */
export default function GlowLayer() {
  const { pathname } = useLocation();
  const isOrganizerRoute = pathname.startsWith('/organizer');
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (isOrganizerRoute) return undefined;
    const handleMove = (e) => {
      setMouse({ x: e.clientX, y: e.clientY });
      if (!active) setActive(true);
    };
    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMove);
  }, [active, isOrganizerRoute]);

  if (isOrganizerRoute) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Background ambient lighting orbs */}
      <div className="glow-orb glow-orb--primary" style={{ top: '-15%', left: '-10%', animation: 'orb-drift 10s ease-in-out infinite' }} />
      <div className="glow-orb glow-orb--secondary" style={{ top: '70%', right: '-15%', animation: 'orb-drift 12s ease-in-out infinite reverse' }} />
      <div className="glow-orb glow-orb--tertiary" style={{ top: '30%', left: '40%', animation: 'orb-drift 8s ease-in-out infinite' }} />

      {/* Mouse-follow cursor glow */}
      <div
        className={`cursor-glow ${active ? 'active' : ''}`}
        style={{
          transform: `translate(${mouse.x - 300}px, ${mouse.y - 300}px)`,
        }}
      />
    </div>
  );
}
