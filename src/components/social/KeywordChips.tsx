import { useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { normalizeKeyword } from './socialTypes';

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  max?: number;
}

/** Palabras clave como chips: Enter o coma agrega, × quita. */
export default function KeywordChips({ value, onChange, disabled, placeholder, max = 20 }: Props) {
  const [draft, setDraft] = useState('');

  /** Acepta una o varias palabras separadas por coma ("casa, lote, terreno"). */
  const add = (raw: string) => {
    const next = [...value];
    for (const part of raw.split(/[,;\n]/)) {
      const kw = normalizeKeyword(part);
      if (kw.length >= 2 && !next.includes(kw) && next.length < max) next.push(kw);
    }
    if (next.length !== value.length) onChange(next);
    setDraft('');
  };

  const onDraftChange = (text: string) => {
    // Al escribir o pegar una coma, lo anterior se convierte en chips.
    if (/[,;\n]/.test(text)) {
      const lastSep = Math.max(text.lastIndexOf(','), text.lastIndexOf(';'), text.lastIndexOf('\n'));
      const done = text.slice(0, lastSep);
      const rest = text.slice(lastSep + 1);
      const next = [...value];
      for (const part of done.split(/[,;\n]/)) {
        const kw = normalizeKeyword(part);
        if (kw.length >= 2 && !next.includes(kw) && next.length < max) next.push(kw);
      }
      if (next.length !== value.length) onChange(next);
      setDraft(rest);
      return;
    }
    setDraft(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 p-2 border rounded-md ${disabled ? 'bg-gray-100 border-gray-200' : 'border-gray-300 focus-within:ring-2 focus-within:ring-blue-500'}`}>
      {value.map((kw) => (
        <span key={kw} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm bg-blue-50 text-blue-700 border border-blue-200">
          {kw}
          {!disabled && (
            <button type="button" aria-label={`Quitar ${kw}`} className="hover:bg-blue-100 rounded-full p-0.5" onClick={() => onChange(value.filter((k) => k !== kw))}>
              <X size={12} />
            </button>
          )}
        </span>
      ))}
      {!disabled && (
        <input
          className="flex-1 min-w-[140px] outline-none text-sm py-0.5"
          value={draft}
          placeholder={value.length ? '' : placeholder ?? 'Escribe y presiona Enter'}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
        />
      )}
    </div>
  );
}
