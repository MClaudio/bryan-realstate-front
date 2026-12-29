import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkTask } from './myWorkTypes';
import { taskText } from './myWorkUi';

const call = (callAt: string, message: string | null = 'pregunta por el crédito') =>
  ({ kind: 'LLAMAR', key: 'llamada-1', since: '2026-12-29T15:00:00Z', callAt, message }) as WorkTask;

describe('taskText: llamada prometida', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-29T15:05:00Z')); // 10:05 en Ecuador
  });
  afterEach(() => vi.useRealTimers());

  it('dice cuándo se le prometió y para qué', () => {
    const text = taskText(call('2026-12-29T15:15:00Z'));
    expect(text).toContain('Quedamos en llamarle');
    expect(text).toContain('10:15');
    expect(text).toContain('«pregunta por el crédito»');
    expect(text).not.toContain('atrasada');
  });
  it('avisa si ya pasó la hora', () => {
    expect(taskText(call('2026-12-29T15:00:00Z', null))).toContain('atrasada');
  });
});
