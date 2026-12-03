import React from 'react';

export default function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={`glass-card rounded-2xl overflow-hidden transition-all duration-300 ${
        hover ? 'hover:border-[#FF4D2D]/40 hover:-translate-y-1' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
