import React from "react";

export function ThamieLogo({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Warm circular badge background */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="14"
        fill="#FFF3DE"
        stroke="#E5A93C"
        strokeWidth="2.5"
      />

      {/* Butterfly wings behind the T */}
      <path
        d="M24 22C18 14 9 13 9 20C9 25 15 27 21 25C16 28 12 32 15 36C18 39 22 34 24 28Z"
        fill="#D9777F"
        fillOpacity="0.28"
        stroke="#D9777F"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 22C30 14 39 13 39 20C39 25 33 27 27 25C32 28 36 32 33 36C30 39 26 34 24 28Z"
        fill="#D9777F"
        fillOpacity="0.28"
        stroke="#D9777F"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Stylized letter T */}
      <path
        d="M14 15H34M24 15V35"
        stroke="#3E2723"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Sparkling gem at top center of T */}
      <path
        d="M24 8.5L27.2 12.5L24 16.5L20.8 12.5L24 8.5Z"
        fill="#E5A93C"
        stroke="#3E2723"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="35.5" cy="11.5" r="1.5" fill="#D9777F" />
    </svg>
  );
}
