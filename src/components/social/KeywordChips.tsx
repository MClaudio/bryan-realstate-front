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

  const add = (raw: string) => {
    const kw = normalizeKeyword(raw);
    if (kw.length < 2 || value.includes(kw) || value.length >= max) {
      setDraft('');
      return;
    }
    onChange([...value, kw]);
    setDraft('');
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
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
        />
      )}
    </div>
  );
}
