import { Card, Icon } from '../../../shared/components/ui/index.js';

const HIGHLIGHTS = [
  { icon: 'wallet', text: 'חלוקת הוצאות חכמה וחישוב "מי חייב למי"' },
  { icon: 'calendar', text: 'יומן דירה משותף עם זיהוי התנגשויות' },
  { icon: 'search', text: 'לוח חדרים פנויים ומציאת שותפים מחליפים' },
];

/**
 * Two-column auth layout: marketing panel (desktop only) + form card.
 * @param {{ title: string, subtitle: string, children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-6 lg:grid-cols-2">
      <div className="hidden flex-col justify-between rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 p-10 text-white shadow-xl lg:flex">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-200">DiraPlus</p>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight">הדירה המשותפת שלכם, מסודרת סוף סוף.</h2>
          <p className="mt-3 text-brand-100">כל מה שצריך כדי לחיות יחד בלי ויכוחים על כסף, תורנויות ותיאומים.</p>
        </div>
        <ul className="mt-10 space-y-4">
          {HIGHLIGHTS.map((item) => (
            <li key={item.text} className="flex items-center gap-3">
              <span className="rounded-xl bg-white/15 p-2">
                <Icon name={item.icon} />
              </span>
              <span className="text-sm font-medium">{item.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{title}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  );
}
