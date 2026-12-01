import { Header } from '../shared/components/Header.jsx';
import { AppOverlays } from './AppOverlays.jsx';
import { AppStatus } from './AppStatus.jsx';
import { ScreenSwitcher } from './ScreenSwitcher.jsx';

/**
 * Application shell: header, status banners, active screen, footer and overlays.
 * All data/state logic lives in stores and hooks - this component only composes.
 * @returns {JSX.Element}
 */
export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-[70] focus:rounded-lg focus:bg-brand-600 focus:px-3 focus:py-2 focus:text-white"
      >
        דילוג לתוכן הראשי
      </a>
      <Header />
      <AppStatus />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <ScreenSwitcher />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        DiraPlus · ניהול דירת שותפים חכם · פרויקט גמר בקורס טכנולוגיות Web מתקדמות (61776) · {new Date().getFullYear()}
      </footer>
      <AppOverlays />
    </div>
  );
}
