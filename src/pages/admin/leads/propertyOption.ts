export interface PropertyOption {
  id: string;
  code: string;
  address: string;
  propertyType: string;
  referenceSector: string | null;
  price: string | number;
  isPublic: boolean;
  city: { name: string } | null;
}

const TYPE: Record<string, string> = {
  Casa: 'Casa',
  Terreno: 'Terreno',
  Casa_y_terreno: 'Casa y terreno',
  Departamento: 'Departamento',
  Finca: 'Finca',
  Lote: 'Lote',
};

export const usd = (v: string | number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? `USD ${n.toLocaleString('es-EC')}` : '';
};

/** Texto corto de la propiedad para listas y chips: "01 · Terreno, Vicente Peña Reyes, Gualaceo". */
export const propertyLabel = (
  p: Pick<PropertyOption, 'code' | 'propertyType' | 'address' | 'city'> & { referenceSector?: string | null },
) =>
  [`${p.code} · ${TYPE[p.propertyType] ?? p.propertyType}`, p.referenceSector || p.address, p.city?.name].filter(Boolean).join(', ');
