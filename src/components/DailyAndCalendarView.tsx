import { Download, Share2 } from 'lucide-react';
import { DAILY_HADITH_LIST, DAILY_QURAN_LIST } from '../data/islamicContent';
import { downloadShareableCard } from '../lib/pdfExport';
import { useApp } from '../context/AppContext';
import { HijriCalendarView } from './HijriCalendarView';

export function DailyView() {
  const { prefs, showToast } = useApp();

  const shareText = (title: string, body: string, ref: string) => {
    const encoded = encodeURIComponent(`${title}\n\n${body}\n\n(${ref}) — via UMMAH CONNECT`);
    return {
      whatsapp: `https://wa.me/?text=${encoded}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encoded}`,
    };
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10">
          <div className="text-xs text-amber-200 font-semibold mb-1">Daily Spiritual Reflection</div>
          <h1 className="text-2xl md:text-3xl font-bold">Qur'an & Hadith of the Day</h1>
          <p className="text-sm text-emerald-50/90 mt-1">
            Curated authentic verses and prophetic traditions in Arabic, Hausa, and English with downloadable image cards.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-4">
          <h2 className="text-lg font-bold">Daily Qur'an Verses</h2>
          {DAILY_QURAN_LIST.map((item) => {
            const links = shareText(item.title, `${item.arabic}\n${item.english}`, item.reference);
            return (
              <article key={item.id} className="uc-surface rounded-2xl p-6 space-y-3">
                <div className="text-xs font-semibold uc-gold-text">{item.reference}</div>
                <p className="font-arabic text-2xl text-right leading-[2.2]" dir="rtl">{item.arabic}</p>
                <p className="text-sm"><strong>EN:</strong> {item.english}</p>
                <p className="text-sm uc-text-muted"><strong>HA:</strong> {item.hausa}</p>
                <p className="text-xs uc-text-muted pt-2 border-t uc-border">{item.explanation}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    onClick={async () => {
                      await downloadShareableCard({
                        kicker: "Today's Qur'an",
                        arabic: item.arabic,
                        translation: prefs.language === 'ha' ? item.hausa : item.english,
                        reference: item.reference,
                      });
                      showToast('Image card downloaded');
                    }}
                    className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Image Card
                  </button>
                  <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold inline-flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                  <a href={links.telegram} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold">
                    Telegram
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold">Daily Authentic Hadiths</h2>
          {DAILY_HADITH_LIST.map((item) => {
            const links = shareText(item.title, `${item.arabic}\n${item.english}`, item.reference);
            return (
              <article key={item.id} className="uc-surface rounded-2xl p-6 space-y-3">
                <div className="flex justify-between text-xs uc-text-muted">
                  <span className="font-semibold uc-gold-text">{item.title}</span>
                  <span>{item.reference} · {item.grading}</span>
                </div>
                <p className="font-arabic text-xl text-right leading-[2]" dir="rtl">{item.arabic}</p>
                <p className="text-sm"><strong>EN:</strong> “{item.english}”</p>
                <p className="text-sm uc-text-muted"><strong>HA:</strong> “{item.hausa}”</p>
                <p className="text-xs uc-text-muted pt-2 border-t uc-border">{item.explanation}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    onClick={async () => {
                      await downloadShareableCard({
                        kicker: "Today's Hadith",
                        arabic: item.arabic,
                        translation: prefs.language === 'ha' ? item.hausa : item.english,
                        reference: `${item.reference} (${item.grading ?? 'Authentic'})`,
                      });
                      showToast('Image card downloaded');
                    }}
                    className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Image Card
                  </button>
                  <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold inline-flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                  <a href={links.telegram} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold">
                    Telegram
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CalendarView() {
  return <HijriCalendarView />;
}
