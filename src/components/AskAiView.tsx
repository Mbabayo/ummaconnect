import { useState } from 'react';
import {
  Bookmark,
  Copy,
  Download,
  Flag,
  Loader2,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportAiAnswerPdf } from '../lib/pdfExport';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

interface StructuredAnswer {
  question: string;
  ruling: string;
  quranEvidence: { arabic: string; translation: string; reference: string };
  hadithEvidence: { arabic: string; translation: string; collection: string; reference: string; grading: string };
  ijma: string;
  scholarlyOpinions: string;
  conclusion: string;
  needsScholarConsultation: boolean;
}

const SAMPLE_PROMPTS = [
  'How is Zakat calculated on business merchandise and cash savings?',
  'What is the ruling on combining Dhuhr and Asr while travelling?',
  'Explain the shares of a wife, mother, and two daughters in Ilm al-Fara\'id.',
  'Menene hukuncin azumin ranar Arafa da falalarsa?',
];

export function AskAiView() {
  const { prefs, user, showToast } = useApp();
  const [question, setQuestion] = useState('');
  const [topic, setTopic] = useState<'general' | 'inheritance' | 'zakat'>('general');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<StructuredAnswer[]>([]);

  const handleAsk = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (q.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          language: prefs.language,
          topic,
          history: answers.slice(-3).map((a) => ({ question: a.question, ruling: a.ruling })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to answer right now.');
      const ans: StructuredAnswer = data.result;
      setAnswers((prev) => [ans, ...prev]);
      setQuestion('');

      if (user && user.emailVerified) {
        const eid = `qa_${Date.now()}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'aiHistory', eid), {
            question: ans.question.slice(0, 1000),
            language: prefs.language,
            ruling: ans.ruling.slice(0, 4000),
            quranEvidence: `${ans.quranEvidence?.arabic ?? ''} | ${ans.quranEvidence?.translation ?? ''} (${ans.quranEvidence?.reference ?? ''})`.slice(0, 2000),
            hadithEvidence: `${ans.hadithEvidence?.arabic ?? ''} | ${ans.hadithEvidence?.translation ?? ''} (${ans.hadithEvidence?.collection ?? ''} ${ans.hadithEvidence?.reference ?? ''})`.slice(0, 2000),
            ijma: (ans.ijma ?? '').slice(0, 1500),
            scholarlyOpinions: (ans.scholarlyOpinions ?? '').slice(0, 2000),
            conclusion: (ans.conclusion ?? '').slice(0, 1500),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/aiHistory/${eid}`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Ask the Ummah AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleFlag = async (ans: StructuredAnswer) => {
    if (!user || !user.emailVerified) {
      showToast('Please sign in with a verified account to flag answers for review.');
      return;
    }
    const fid = `flag_${Date.now()}`;
    try {
      await setDoc(doc(db, 'flaggedAnswers', fid), {
        reporterUid: user.uid,
        question: ans.question.slice(0, 1000),
        answerExcerpt: ans.ruling.slice(0, 1500),
        reason: 'Requested scholarly verification of citation or ruling.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Flagged for admin & scholarly review');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `flaggedAnswers/${fid}`);
    }
  };

  const copyAnswer = async (a: StructuredAnswer) => {
    const txt = `Q: ${a.question}\n\nRuling: ${a.ruling}\n\nQur'an: ${a.quranEvidence.arabic} (${a.quranEvidence.reference})\n\nHadith: ${a.hadithEvidence.translation} (${a.hadithEvidence.collection} ${a.hadithEvidence.reference})\n\nConclusion: ${a.conclusion}`;
    await navigator.clipboard.writeText(txt);
    showToast('Answer copied');
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 max-w-3xl">
          <div className="text-xs text-amber-200 font-semibold mb-1">
            English · Hausa · Arabic · Structured Evidence Citations
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">Ask the Ummah AI</h1>
          <p className="text-sm text-emerald-50/90 mt-2">
            Every response separates the ruling, Qur'anic proof, Hadith citation & grading, Ijma', and recognized Madhhab opinions (Maliki, Hanafi, Shafi'i, Hanbali). AI is a research aid and does not replace qualified scholars.
          </p>
        </div>
      </section>

      {/* Ask Composer */}
      <section className="uc-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl uc-surface-alt">
            {([
              ['general', 'General Fiqh'],
              ['inheritance', 'Inheritance Research'],
              ['zakat', 'Zakat Research'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTopic(id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                  topic === id ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs uc-text-muted">
            Response language: <strong>{prefs.language === 'ha' ? 'Hausa' : prefs.language === 'ar' ? 'Arabic' : 'English'}</strong>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={2}
            placeholder="Ask an Islamic question in English, Hausa, or Arabic..."
            className="flex-1 p-3.5 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
          <button
            onClick={() => handleAsk()}
            disabled={loading || !question.trim()}
            className="px-6 py-3 rounded-xl uc-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Ask Question
          </button>
        </div>

        {answers.length === 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => handleAsk(p)}
                className="text-xs px-3 py-1.5 rounded-lg uc-surface-alt hover:opacity-80 text-left cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200 text-sm flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Structured Answers */}
      <div className="space-y-5">
        {answers.map((ans, idx) => (
          <article key={idx} className="uc-surface rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b uc-border">
              <div>
                <div className="text-xs font-semibold uc-gold-text mb-1">Question</div>
                <h2 className="text-lg font-bold">{ans.question}</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => copyAnswer(ans)} className="p-2 rounded-lg uc-surface-alt cursor-pointer" title="Copy"><Copy className="w-4 h-4" /></button>
                <button
                  onClick={() =>
                    exportAiAnswerPdf({
                      question: ans.question,
                      ruling: ans.ruling,
                      quranEvidence: `${ans.quranEvidence.translation} (${ans.quranEvidence.reference})`,
                      hadithEvidence: `${ans.hadithEvidence.translation} (${ans.hadithEvidence.collection} ${ans.hadithEvidence.reference} — ${ans.hadithEvidence.grading})`,
                      ijma: ans.ijma,
                      scholarlyOpinions: ans.scholarlyOpinions,
                      conclusion: ans.conclusion,
                    })
                  }
                  className="p-2 rounded-lg uc-surface-alt cursor-pointer"
                  title="Download PDF"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button onClick={() => handleFlag(ans)} className="p-2 rounded-lg uc-surface-alt cursor-pointer" title="Flag for Scholarly Review">
                  <Flag className="w-4 h-4" />
                </button>
                {user && (
                  <span className="text-xs uc-text-muted inline-flex items-center gap-1 ml-1">
                    <Bookmark className="w-3.5 h-3.5" /> Saved
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider uc-text-muted mb-1">Islamic Ruling / Explanation</h3>
                <p>{ans.ruling}</p>
              </div>

              {ans.quranEvidence?.arabic && (
                <div className="p-4 rounded-xl uc-surface-alt space-y-2">
                  <div className="text-xs font-semibold uc-gold-text">Qur'anic Evidence · {ans.quranEvidence.reference}</div>
                  <p className="font-arabic text-2xl text-right leading-[2.2]" dir="rtl">{ans.quranEvidence.arabic}</p>
                  <p className="text-sm">{ans.quranEvidence.translation}</p>
                </div>
              )}

              {ans.hadithEvidence?.translation && (
                <div className="p-4 rounded-xl uc-surface-alt space-y-2">
                  <div className="text-xs font-semibold uc-gold-text">
                    Hadith Evidence · {ans.hadithEvidence.collection} {ans.hadithEvidence.reference} · {ans.hadithEvidence.grading}
                  </div>
                  {ans.hadithEvidence.arabic && (
                    <p className="font-arabic text-xl text-right leading-[2]" dir="rtl">{ans.hadithEvidence.arabic}</p>
                  )}
                  <p className="text-sm">{ans.hadithEvidence.translation}</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider uc-text-muted mb-1">Ijma' (Consensus)</h3>
                  <p>{ans.ijma}</p>
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider uc-text-muted mb-1">Scholarly Opinions</h3>
                  <p>{ans.scholarlyOpinions}</p>
                </div>
              </div>

              <div className="pt-4 border-t uc-border">
                <h3 className="text-xs font-bold uppercase tracking-wider uc-text-muted mb-1">Conclusion</h3>
                <p className="font-medium">{ans.conclusion}</p>
                {ans.needsScholarConsultation && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
                    Note: Please consult a qualified local Islamic scholar for personal legal or binding rulings on this matter.
                  </p>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
