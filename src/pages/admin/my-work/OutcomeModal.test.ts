import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OutcomeTarget } from './myWorkTypes';

const { post, patch, alertConfirm, toastSuccess } = vi.hoisted(() => ({
  post: vi.fn<(url: string, body: unknown) => Promise<unknown>>(async () => ({ data: {} })),
  patch: vi.fn<(url: string, body: unknown) => Promise<unknown>>(async () => ({ data: {} })),
  alertConfirm: vi.fn(async () => ({ isConfirmed: true })),
  toastSuccess: vi.fn(),
}));
vi.mock('../../../services/api', () => ({ default: { post, patch }, humanizeAxiosError: () => ({ title: 'Error', message: '' }) }));
vi.mock('../../../utils/alerts', () => ({ alertConfirm, alertError: vi.fn(), toastError: vi.fn(), toastSuccess }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ can: () => true }) }));

import OutcomeModal from './OutcomeModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cita: OutcomeTarget = {
  kind: 'CITA',
  leadId: 'l1',
  stage: 'CITA_AGENDADA',
  name: 'Claudio',
  appointment: { id: 'a1', startsAt: '2026-12-22T19:00:00.000Z', endsAt: '2026-12-22T19:40:00.000Z', assignedUserId: null },
  property: null,
  process: null,
};
const negotiation: OutcomeTarget = {
  ...cita,
  kind: 'NEGOCIACION',
  stage: 'NEGOCIACION',
  appointment: null,
  property: { id: 'p1', code: '07' },
  process: { progress: 40, missing: 'Municipio' },
};

let root: Root;
const onSaved = vi.fn();
const onClose = vi.fn();
const open = (target: OutcomeTarget) => act(() => root.render(createElement(MemoryRouter, null, createElement(OutcomeModal, { target, onSaved, onClose }))));
const pick = (value: string) => act(() => document.querySelector<HTMLInputElement>(`input[value="${value}"]`)!.click());
const type = (selector: string, value: string) =>
  act(() => {
    const el = document.querySelector<HTMLInputElement>(selector)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const saveButton = () => document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const save = () => act(async () => saveButton().click());

beforeEach(() => {
  vi.clearAllMocks();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

describe('OutcomeModal', () => {
  it('no deja guardar sin elegir', async () => {
    open(cita);
    expect(saveButton().disabled).toBe(true);
    await save();
    expect(post).not.toHaveBeenCalled();
  });

  it.each(['SI', 'NO', 'NO_VINO'])('cita: %s va al resultado de la cita', async (result) => {
    open(cita);
    pick(result);
    await save();
    expect(post).toHaveBeenCalledWith('/appointments/a1/outcome', { result });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('el motivo solo viaja si no sigue, aunque se haya escrito antes de cambiar de opción', async () => {
    open(cita);
    pick('NO');
    type('input[type="text"]', ' Sin presupuesto ');
    pick('SI');
    await save();
    expect(post).toHaveBeenLastCalledWith('/appointments/a1/outcome', { result: 'SI' });
    pick('NO');
    await save();
    expect(post).toHaveBeenLastCalledWith('/appointments/a1/outcome', { result: 'NO', note: 'Sin presupuesto' });
  });

  it('cambiar el día: exige fecha futura, conserva la duración y vuelve a Agendada', async () => {
    open(cita);
    pick('MOVER');
    expect(saveButton().disabled).toBe(true);
    type('input[type="date"]', '2020-01-01');
    await save();
    expect(patch).not.toHaveBeenCalled();
    type('input[type="date"]', '2099-01-05');
    await save();
    expect(patch).toHaveBeenCalledWith('/appointments/a1', { startsAt: '2099-01-05T19:00:00.000Z', durationMin: 40, status: 'AGENDADA' });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('cambiar el día con choque: pregunta y reintenta con force', async () => {
    patch.mockRejectedValueOnce({ response: { status: 409, data: { message: 'Se cruza' } } });
    open(cita);
    pick('MOVER');
    type('input[type="date"]', '2099-01-05');
    await save();
    expect(alertConfirm).toHaveBeenCalled();
    expect(patch).toHaveBeenLastCalledWith('/appointments/a1', expect.objectContaining({ force: true }));
  });

  it.each(['GANADO', 'NO', 'SIGUE'])('negociación: %s va al resultado del lead', async (result) => {
    open(negotiation);
    expect(document.querySelector('a[href="/admin/procesos/p1"]')).not.toBeNull();
    pick(result);
    await save();
    expect(post).toHaveBeenCalledWith('/my-work/leads/l1/outcome', { result });
  });

  it('si ya lo marcó otra persona (409), refresca la lista', async () => {
    post.mockRejectedValueOnce({ response: { status: 409 } });
    open(cita);
    pick('SI');
    await save();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('Esc cierra sin guardar', () => {
    open(cita);
    act(() => void document.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(onClose).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
});
