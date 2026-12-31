import { Delete, Space } from 'lucide-react';

interface ArabicKeyboardProps {
  onInsert: (char: string) => void;
  onBackspace: () => void;
  onClear?: () => void;
}

const ROWS: string[][] = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ', 'ذ'],
];

const HARAKAT: { label: string; char: string; title: string }[] = [
  { label: 'بَ', char: '\u064E', title: 'Fatha (a)' },
  { label: 'بِ', char: '\u0650', title: 'Kasra (i)' },
  { label: 'بُ', char: '\u064F', title: 'Damma (u)' },
  { label: 'بْ', char: '\u0652', title: 'Sukun' },
  { label: 'بّ', char: '\u0651', title: 'Shadda' },
  { label: 'بً', char: '\u064B', title: 'Tanwin Fath' },
  { label: 'بٍ', char: '\u064D', title: 'Tanwin Kasr' },
  { label: 'بٌ', char: '\u064C', title: 'Tanwin Damm' },
  { label: 'أ', char: 'أ', title: 'Alif Hamza Above' },
  { label: 'إ', char: 'إ', title: 'Alif Hamza Below' },
  { label: 'آ', char: 'آ', title: 'Alif Madda' },
  { label: '؟', char: '؟', title: 'Arabic Question Mark' },
  { label: '،', char: '،', title: 'Arabic Comma' },
];

export function ArabicKeyboard({ onInsert, onBackspace, onClear }: ArabicKeyboardProps) {
  return (
    <div
      dir="rtl"
      className="rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-inner"
      aria-label="Interactive Arabic Keyboard"
    >
      <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
        {HARAKAT.map((h) => (
          <button
            key={h.title}
            type="button"
            title={h.title}
            onClick={() => onInsert(h.char)}
            className="font-arabic h-8 min-w-[34px] rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-base font-bold text-emerald-900 transition hover:bg-emerald-100 active:scale-95"
          >
            {h.label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {ROWS.map((row, idx) => (
          <div key={idx} className="flex flex-wrap justify-center gap-1">
            {row.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onInsert(key)}
                className="font-arabic h-9 min-w-[32px] flex-1 rounded-lg border border-slate-200 bg-white px-1.5 text-lg font-bold text-[#0A1D47] shadow-xs transition hover:border-blue-400 hover:bg-blue-50 active:scale-95 sm:max-w-[46px]"
              >
                {key}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => onInsert(' ')}
          className="flex h-9 flex-1 max-w-[260px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-[0.98]"
        >
          <Space className="h-4 w-4" />
          <span>مسافة / Space</span>
        </button>
        <button
          type="button"
          onClick={onBackspace}
          className="flex h-9 items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 active:scale-95"
        >
          <Delete className="h-4 w-4" />
          <span>Delete</span>
        </button>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
