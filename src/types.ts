export type Status = 'ATIVO' | 'ALERTA' | 'CRITICO' | 'EXPIRADO';

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  location: string;
  status: Status;
  category: string;
  trackingCode?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export type View = 'dashboard' | 'inventory' | 'agent' | 'alerts' | 'add' | 'logistics';
