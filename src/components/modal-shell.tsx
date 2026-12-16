"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

/** Janela (pop-up) sobre a página atual; fechar volta para onde a pessoa estava. */
export function ModalShell({ title, children, side = false }: { title: string; children: React.ReactNode; side?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && router.back();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [router]);
  if (side) {
    return (
      <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]" onMouseDown={(e) => e.target === e.currentTarget && router.back()}>
        <div role="dialog" aria-modal="true" aria-label={title} className="relative h-full w-full max-w-[680px] overflow-y-auto bg-[var(--color-canvas)] p-5 shadow-2xl sm:rounded-l-2xl sm:p-6">
          <button type="button" onClick={() => router.back()} aria-label="Fechar" className="absolute top-4 right-14 z-10 rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 sm:right-16">
            <X aria-hidden className="h-5 w-5" />
          </button>
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px] sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && router.back()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="sticky -top-6 z-10 -mx-6 -mt-6 mb-4 flex items-center justify-between bg-white px-6 py-4">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h2>
          <button type="button" onClick={() => router.back()} aria-label="Fechar" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
