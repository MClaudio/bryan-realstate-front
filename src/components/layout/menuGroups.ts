/**
 * Grupos (padres) del menú lateral. Cada módulo de backend/src/profiles/modules.json
 * se asigna a un grupo con su campo "group"; los módulos sin grupo van en el primer nivel.
 * "order" ubica el grupo entre los ítems de primer nivel (se compara con el "order" de los módulos).
 */
export interface MenuGroupDef {
  key: string;
  label: string;
  icon: string;
  order: number;
}

export const MENU_GROUPS: MenuGroupDef[] = [
  { key: 'crm', label: 'Comercial', icon: 'Handshake', order: 2 },
  { key: 'inventory', label: 'Inmuebles', icon: 'Building2', order: 3 },
  { key: 'marketing', label: 'Marketing', icon: 'Megaphone', order: 4 },
  { key: 'admin', label: 'Administración', icon: 'Settings', order: 5 },
];
