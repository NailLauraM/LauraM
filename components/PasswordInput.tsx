"use client";
import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { wrapperClassName?: string };

export default function PasswordInput({ wrapperClassName = "", style, ...props }: Props) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className={`relative ${wrapperClassName}`}>
      <input {...props} type={visivel ? "text" : "password"} style={{ ...style, paddingRight: 44 }} />
      <button
        type="button"
        onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
        aria-pressed={visivel}
        title={visivel ? "Esconder senha" : "Mostrar senha"}
        className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-cocoa/70 hover:text-cocoa focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visivel && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  );
}
