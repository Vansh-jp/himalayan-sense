import type { ReactNode } from 'react';
import Navbar from './Navbar';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar />
      <main className="flex-1 flex flex-col">{children}</main>
      <footer className="bg-slate-900 border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-500">
        <p>HimalayaSense — Dehradun District Landslide & Early Warning Decision Support System</p>
        <p className="mt-1 text-[11px] text-slate-600">Educational research platform. Not a replacement for official IMD/USDMA advisories.</p>
      </footer>
    </div>
  );
}
