/** Porcentaje escrito con coma o punto → número. null = vacío; undefined = no válido. */
export const parseRate = (text: string, min = 0.01): number | null | undefined => {
  const value = text.replace('%', '').trim();
  if (!value) return null;
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(value)) return undefined;
  const rate = Number(value.replace(',', '.'));
  return rate >= min && rate <= 100 ? rate : undefined;
};

/** Tasa de la BD ("9.50") → como se escribe en Ecuador ("9,5"). */
export const formatRate = (rate: string | number | null): string =>
  rate === null ? '' : String(Number(rate)).replace('.', ',');
