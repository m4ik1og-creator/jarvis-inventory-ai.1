import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { 
  LayoutDashboard, 
  Package, 
  Bot, 
  Bell, 
  PlusCircle, 
  Search, 
  MoreVertical, 
  Send,
  AlertTriangle,
  MapPin,
  ArrowUpRight,
  TrendingUp,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle,
  Menu,
  Truck,
  Globe,
  Navigation,
  Calculator,
  History,
  ExternalLink,
  ChevronRight,
  User,
  LogIn,
  LogOut,
  FileSpreadsheet,
  Upload,
  Loader2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { InventoryItem, Message, View, Status } from './types';

// Firebase Imports
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  updateDoc, 
  query, 
  orderBy,
  serverTimestamp,
  getDocFromServer
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  User as FirebaseUser
} from 'firebase/auth';
import { db, auth } from './firebase';

// --- Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Components ---

const Sidebar = ({ currentView, setView, user }: { currentView: View, setView: (v: View) => void, user: FirebaseUser | null }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventário', icon: Package },
    { id: 'logistics', label: 'Logística', icon: Truck },
    { id: 'agent', label: 'Agente IA', icon: Bot },
    { id: 'alerts', label: 'Alertas', icon: Bell },
    { id: 'add', label: 'Novo Item', icon: PlusCircle },
  ];

  return (
    <aside className="w-64 bg-brand-dark border-r border-slate-800 flex flex-col h-screen sticky top-0">
      <div className="p-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-brand-green rounded-lg flex items-center justify-center shadow-lg shadow-brand-green/20">
          <Bot className="text-brand-dark w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Jarvis <span className="text-brand-green">Inv</span></h1>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-2">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setView(item.id as View)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
              currentView === item.id 
                ? "bg-brand-green text-brand-dark font-semibold shadow-lg shadow-brand-green/10" 
                : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            )}
          >
            <item.icon className={cn("w-5 h-5", currentView === item.id ? "" : "group-hover:scale-110 transition-transform")} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-4 mt-auto border-t border-slate-800">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/50">
          <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center overflow-hidden">
            {user?.photoURL ? (
              <img src={user.photoURL} alt={user.displayName || ''} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <User className="w-6 h-6 text-slate-300" />
            )}
          </div>
          <div className="flex-1 overflow-hidden">
            <p className="text-sm font-medium truncate">{user?.displayName || user?.email?.split('@')[0] || 'Usuário'}</p>
            <button 
              onClick={() => signOut(auth)}
              className="text-[10px] text-slate-500 hover:text-brand-red flex items-center gap-1 uppercase tracking-wider transition-colors"
            >
              <LogOut className="w-3 h-3" /> Sair
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

const StatCard = ({ title, value, icon: Icon, color, trend }: any) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="glass-card p-6 flex flex-col gap-4"
  >
    <div className="flex justify-between items-start">
      <div className={cn("p-3 rounded-xl", color)}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      {trend && (
        <span className="flex items-center gap-1 text-xs font-medium text-brand-green">
          <TrendingUp className="w-3 h-3" />
          {trend}
        </span>
      )}
    </div>
    <div>
      <p className="text-slate-400 text-sm font-medium">{title}</p>
      <h3 className="text-3xl font-bold mt-1">{value}</h3>
    </div>
  </motion.div>
);

const Dashboard = ({ inventory }: { inventory: InventoryItem[] }) => {
  const stats = {
    total: inventory.reduce((acc, item) => acc + item.quantity, 0),
    critical: inventory.filter(i => i.status === 'CRITICO').length,
    locations: new Set(inventory.map(i => i.location)).size,
    items: inventory.length
  };

  const chartData = [
    { name: 'ATIVO', value: inventory.filter(i => i.status === 'ATIVO').length, color: '#10b981' },
    { name: 'ALERTA', value: inventory.filter(i => i.status === 'ALERTA').length, color: '#f59e0b' },
    { name: 'CRITICO', value: inventory.filter(i => i.status === 'CRITICO').length, color: '#ef4444' },
    { name: 'EXPIRADO', value: inventory.filter(i => i.status === 'EXPIRADO').length, color: '#64748b' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total de Itens" value={stats.total} icon={Package} color="bg-blue-500" trend="+12%" />
        <StatCard title="Itens Críticos" value={stats.critical} icon={AlertTriangle} color="bg-brand-red" />
        <StatCard title="Localizações" value={stats.locations} icon={MapPin} color="bg-purple-500" />
        <StatCard title="Produtos Únicos" value={stats.items} icon={TrendingUp} color="bg-brand-green" trend="+3%" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold">Distribuição por Status</h3>
            <button className="text-xs text-brand-green hover:underline flex items-center gap-1">
              Ver relatório completo <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                  itemStyle={{ color: '#f1f5f9' }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-bold mb-6">Últimas Atualizações</h3>
          <div className="space-y-4">
            {inventory.slice(0, 5).map((item) => (
              <div key={item.id} className="flex items-center gap-4 p-3 rounded-lg hover:bg-slate-800/50 transition-colors">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  item.status === 'ATIVO' ? "bg-brand-green" :
                  item.status === 'ALERTA' ? "bg-brand-yellow" :
                  item.status === 'CRITICO' ? "bg-brand-red" : "bg-slate-500"
                )} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.name}</p>
                  <p className="text-xs text-slate-500">{item.location}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{item.quantity}</p>
                  <p className="text-[10px] text-slate-500 uppercase">Qtd</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const Logistics = ({ inventory }: { inventory: InventoryItem[] }) => {
  const [cep, setCep] = useState('');
  const [address, setAddress] = useState<any>(null);
  const [tracking, setTracking] = useState('');
  const [trackingResult, setTrackingResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const lookupCep = async () => {
    if (cep.length < 8) return;
    setLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (!data.erro) setAddress(data);
      else alert('CEP não encontrado');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const trackPackage = async () => {
    if (!tracking) return;
    setLoading(true);
    // Simulating tracking since real Correios API needs auth
    setTimeout(() => {
      setTrackingResult({
        code: tracking,
        status: 'Em trânsito',
        lastUpdate: 'Unidade de Tratamento - SAO PAULO/SP',
        date: new Date().toLocaleString(),
        history: [
          { status: 'Objeto postado', date: '26/03/2026 10:00', location: 'Agência Correios - RIO DE JANEIRO/RJ' },
          { status: 'Em trânsito para Unidade de Tratamento', date: '26/03/2026 15:30', location: 'RIO DE JANEIRO/RJ' },
          { status: 'Objeto recebido na Unidade de Tratamento', date: '27/03/2026 08:00', location: 'SAO PAULO/SP' }
        ]
      });
      setLoading(false);
    }, 1000);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* CEP Lookup */}
        <div className="glass-card p-6 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <MapPin className="text-blue-500 w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold">Consulta de Endereço (CEP)</h3>
          </div>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="Digite o CEP (ex: 01001000)" 
              className="flex-1 bg-slate-800/50 border border-slate-700 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              value={cep}
              onChange={(e) => setCep(e.target.value.replace(/\D/g, ''))}
              maxLength={8}
            />
            <button 
              onClick={lookupCep}
              disabled={loading || cep.length < 8}
              className="px-4 py-2 bg-blue-500 text-white rounded-xl text-sm font-semibold hover:bg-blue-600 transition-all disabled:opacity-50"
            >
              Consultar
            </button>
          </div>
          {address && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-slate-800/50 rounded-xl border border-slate-700 space-y-2"
            >
              <p className="text-sm font-bold text-blue-400">{address.logradouro}</p>
              <p className="text-xs text-slate-400">{address.bairro} • {address.localidade}/{address.uf}</p>
              <p className="text-xs text-slate-500">CEP: {address.cep}</p>
            </motion.div>
          )}
        </div>

        {/* Tracking */}
        <div className="glass-card p-6 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-brand-yellow/20 rounded-lg">
              <Globe className="text-brand-yellow w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold">Rastreamento Correios</h3>
          </div>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="Código de Rastreio (ex: AA123456789BR)" 
              className="flex-1 bg-slate-800/50 border border-slate-700 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-yellow/50 uppercase"
              value={tracking}
              onChange={(e) => setTracking(e.target.value.toUpperCase())}
            />
            <button 
              onClick={trackPackage}
              disabled={loading || !tracking}
              className="px-4 py-2 bg-brand-yellow text-brand-dark rounded-xl text-sm font-semibold hover:bg-brand-yellow/90 transition-all disabled:opacity-50"
            >
              Rastrear
            </button>
          </div>
          {trackingResult && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="p-4 bg-brand-yellow/10 rounded-xl border border-brand-yellow/20">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-bold text-brand-yellow uppercase tracking-wider">{trackingResult.status}</span>
                  <span className="text-[10px] text-slate-500">{trackingResult.date}</span>
                </div>
                <p className="text-sm font-medium">{trackingResult.lastUpdate}</p>
              </div>
              <div className="space-y-3 pl-2 border-l-2 border-slate-800">
                {trackingResult.history.map((h: any, i: number) => (
                  <div key={i} className="relative pl-6">
                    <div className="absolute left-[-9px] top-1.5 w-4 h-4 rounded-full bg-slate-800 border-2 border-slate-700" />
                    <p className="text-xs font-bold text-slate-300">{h.status}</p>
                    <p className="text-[10px] text-slate-500">{h.date} • {h.location}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Items with Tracking */}
      <div className="glass-card p-6">
        <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
          <History className="w-5 h-5 text-brand-green" /> Encomendas Vinculadas
        </h3>
        <div className="space-y-4">
          {inventory.filter(i => i.trackingCode).map((item) => (
            <div key={item.id} className="flex items-center justify-between p-4 bg-slate-800/30 rounded-xl border border-slate-700/50">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center">
                  <Package className="w-5 h-5 text-slate-400" />
                </div>
                <div>
                  <p className="text-sm font-bold">{item.name}</p>
                  <p className="text-xs text-brand-green font-mono">{item.trackingCode}</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setTracking(item.trackingCode || '');
                  trackPackage();
                }}
                className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          ))}
          {inventory.filter(i => i.trackingCode).length === 0 && (
            <p className="text-center text-slate-500 py-8 text-sm italic">Nenhum item com código de rastreio vinculado.</p>
          )}
        </div>
      </div>
    </div>
  );
};

const InventoryTable = ({ inventory, onDelete, onImport, onClear, isAdmin }: { inventory: InventoryItem[], onDelete: (id: string) => void, onImport: (items: any[]) => void, onClear: () => void, isAdmin: boolean }) => {
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<Status | 'ALL'>('ALL');
  const [importing, setImporting] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        
        // Map Excel data to InventoryItem structure
        const mappedItems = data.map((row: any) => ({
          name: row.Produto || row.Name || row.name || 'Sem Nome',
          quantity: Number(row.Quantidade || row.Quantity || row.quantity || 0),
          location: row.Localização || row.Location || row.location || 'Não Definido',
          status: (row.Status || row.status || 'ATIVO').toUpperCase() as Status,
          category: row.Categoria || row.Category || row.category || 'Geral',
          trackingCode: row.Rastreio || row.Tracking || row.trackingCode || ''
        }));

        onImport(mappedItems);
      } catch (err) {
        console.error("Erro ao ler Excel:", err);
        alert("Erro ao processar o arquivo Excel. Verifique o formato.");
      } finally {
        setImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  const filtered = inventory.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(filter.toLowerCase()) || 
                          item.location.toLowerCase().includes(filter.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="glass-card overflow-hidden animate-in slide-in-from-bottom-4 duration-500">
      <div className="p-6 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input 
            type="text" 
            placeholder="Buscar produto ou localização..." 
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/50 transition-all"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            accept=".xlsx, .xls, .csv" 
            className="hidden" 
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4 text-brand-green" />}
            Importar Excel
          </button>
          {isAdmin && (
            <button 
              onClick={() => setShowClearConfirm(true)}
              className="px-4 py-2 bg-brand-red/10 hover:bg-brand-red/20 border border-brand-red/30 rounded-xl text-sm font-semibold text-brand-red transition-all flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Limpar Tudo
            </button>
          )}
          <select 
            className="bg-slate-800/50 border border-slate-700 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/50"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
          >
            <option value="ALL">Todos Status</option>
            <option value="ATIVO">Ativo</option>
            <option value="ALERTA">Alerta</option>
            <option value="CRITICO">Crítico</option>
            <option value="EXPIRADO">Expirado</option>
          </select>
        </div>
      </div>

      <AnimatePresence>
        {showClearConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-dark/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-card p-8 max-w-md w-full border-brand-red/30 shadow-2xl shadow-brand-red/10"
            >
              <div className="w-16 h-16 bg-brand-red/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertTriangle className="w-10 h-10 text-brand-red" />
              </div>
              <h3 className="text-xl font-bold text-center mb-2">Limpar Todo o Inventário?</h3>
              <p className="text-slate-400 text-center mb-8">
                Esta ação é **irreversível**. Todos os {inventory.length} itens cadastrados serão excluídos permanentemente do banco de dados.
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl font-semibold transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => {
                    onClear();
                    setShowClearConfirm(false);
                  }}
                  className="flex-1 py-3 bg-brand-red text-white rounded-xl font-bold hover:bg-brand-red/90 transition-all shadow-lg shadow-brand-red/20"
                >
                  Sim, Limpar Tudo
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-800/30 text-slate-400 text-xs uppercase tracking-wider">
              <th className="px-6 py-4 font-semibold">Produto</th>
              <th className="px-6 py-4 font-semibold">Qtd</th>
              <th className="px-6 py-4 font-semibold">Localização</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-slate-800/20 transition-colors group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center text-slate-500">
                      <Package className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-slate-500">{item.category}</p>
                        {item.trackingCode && (
                          <span className="text-[10px] bg-brand-green/10 text-brand-green px-1.5 rounded font-mono">
                            {item.trackingCode}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="text-sm font-bold">{item.quantity}</span>
                </td>
                <td className="px-6 py-4">
                  <span className="text-sm text-slate-400">{item.location}</span>
                </td>
                <td className="px-6 py-4">
                  <span className={cn(
                    "status-badge",
                    item.status === 'ATIVO' ? "status-ativo" :
                    item.status === 'ALERTA' ? "status-alerta" :
                    item.status === 'CRITICO' ? "status-critico" : "status-expirado"
                  )}>
                    {item.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => onDelete(item.id)}
                      className="p-2 hover:bg-brand-red/20 rounded-lg text-slate-400 hover:text-brand-red transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const ChatAgent = ({ inventory }: { inventory: InventoryItem[] }) => {
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'assistant', content: 'Olá! Eu sou o Jarvis. Como posso ajudar com o inventário hoje?', timestamp: new Date() }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: input, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const apiKey = process.env.GEMINI_API_KEY || (import.meta as any).env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Gemini API Key não configurada.");
      }
      const ai = new GoogleGenAI({ apiKey });
      const model = ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Você é o Jarvis, um assistente inteligente de inventário e logística. 
        Dados atuais do inventário: ${JSON.stringify(inventory)}
        Pergunta do usuário: ${input}
        
        Suas capacidades:
        1. Analisar estoque (quantidades, status, localizações).
        2. Ajudar com logística: Você pode informar que o sistema possui ferramentas de consulta de CEP e rastreamento de encomendas dos Correios na aba "Logística".
        3. Se o usuário fornecer um CEP ou código de rastreio, explique que ele pode usar as ferramentas dedicadas no menu lateral.
        
        Responda de forma concisa e profissional.`,
        config: {
          systemInstruction: "Você é o Jarvis, assistente de inventário e logística. Seja prestativo, use dados reais do inventário e mencione as ferramentas de logística (CEP/Rastreio) quando relevante."
        }
      });

      const response = await model;
      const assistantMsg: Message = { 
        id: (Date.now() + 1).toString(), 
        role: 'assistant', 
        content: response.text || "Desculpe, tive um problema ao processar sua solicitação.", 
        timestamp: new Date() 
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { id: 'err', role: 'assistant', content: "Erro ao conectar com a IA.", timestamp: new Date() }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-12rem)] glass-card overflow-hidden animate-in zoom-in-95 duration-500">
      <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-800/30">
        <div className="w-8 h-8 bg-brand-green rounded-lg flex items-center justify-center">
          <Bot className="w-5 h-5 text-brand-dark" />
        </div>
        <div>
          <h3 className="font-bold text-sm">Jarvis AI Assistant</h3>
          <p className="text-[10px] text-brand-green flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-brand-green rounded-full animate-pulse" /> Online
          </p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
        {messages.map((msg) => (
          <div key={msg.id} className={cn(
            "flex gap-4 max-w-[80%]",
            msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
          )}>
            <div className={cn(
              "w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center",
              msg.role === 'user' ? "bg-slate-700" : "bg-brand-green/20"
            )}>
              {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4 text-brand-green" />}
            </div>
            <div className={cn(
              "p-4 rounded-2xl text-sm leading-relaxed",
              msg.role === 'user' ? "bg-brand-green text-brand-dark font-medium" : "bg-slate-800 text-slate-200"
            )}>
              {msg.content}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex gap-4 max-w-[80%]">
            <div className="w-8 h-8 rounded-lg bg-brand-green/20 flex items-center justify-center">
              <Bot className="w-4 h-4 text-brand-green" />
            </div>
            <div className="bg-slate-800 p-4 rounded-2xl flex gap-1 items-center">
              <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" />
              <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-slate-800/30 border-t border-slate-800">
        <div className="relative">
          <input 
            type="text" 
            placeholder="Pergunte ao Jarvis... (ex: Tem GPU disponível?)" 
            className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-4 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green/50 transition-all"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-brand-green text-brand-dark rounded-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const Alerts = ({ inventory }: { inventory: InventoryItem[] }) => {
  const criticalItems = inventory.filter(i => i.status === 'CRITICO' || i.status === 'ALERTA' || i.status === 'EXPIRADO');

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-3">
          <Bell className="text-brand-red" /> Central de Alertas
        </h2>
        <span className="px-3 py-1 bg-brand-red/20 text-brand-red rounded-full text-xs font-bold uppercase">
          {criticalItems.length} Problemas Detectados
        </span>
      </div>

      <div className="grid gap-4">
        {criticalItems.map((item) => (
          <div key={item.id} className="glass-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 border-l-4 border-l-brand-red">
            <div className="flex items-center gap-4">
              <div className={cn(
                "p-3 rounded-xl",
                item.status === 'CRITICO' ? "bg-brand-red/20 text-brand-red" : "bg-brand-yellow/20 text-brand-yellow"
              )}>
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-lg">{item.name}</h4>
                <p className="text-sm text-slate-400">Localização: {item.location} • Status: <span className="font-semibold uppercase">{item.status}</span></p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-sm font-semibold transition-colors">
                Resolver
              </button>
              <button className="px-4 py-2 bg-brand-green text-brand-dark hover:bg-brand-green/90 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-brand-green/10">
                Solicitar Reposição
              </button>
            </div>
          </div>
        ))}
        {criticalItems.length === 0 && (
          <div className="glass-card p-12 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 bg-brand-green/10 rounded-full flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-brand-green" />
            </div>
            <h3 className="text-xl font-bold">Tudo sob controle!</h3>
            <p className="text-slate-400 max-w-xs">Nenhum item crítico detectado no momento. Seu estoque está saudável.</p>
          </div>
        )}
      </div>
    </div>
  );
};

const AddProduct = ({ onAdd }: { onAdd: (item: any) => void }) => {
  const [formData, setFormData] = useState({
    name: '',
    quantity: 0,
    location: '',
    status: 'ATIVO' as Status,
    category: '',
    trackingCode: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd(formData);
    setFormData({ name: '', quantity: 0, location: '', status: 'ATIVO', category: '', trackingCode: '' });
  };

  return (
    <div className="max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700">
      <div className="glass-card p-8">
        <h2 className="text-2xl font-bold mb-8 flex items-center gap-3">
          <PlusCircle className="text-brand-green" /> Cadastrar Novo Produto
        </h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-400">Nome do Produto</label>
              <input 
                required
                type="text" 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-green/50"
                placeholder="Ex: NVIDIA RTX 4090"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-400">Categoria</label>
              <input 
                required
                type="text" 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-green/50"
                placeholder="Ex: Hardware"
                value={formData.category}
                onChange={(e) => setFormData({...formData, category: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-400">Quantidade</label>
              <input 
                required
                type="number" 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-green/50"
                value={formData.quantity}
                onChange={(e) => setFormData({...formData, quantity: parseInt(e.target.value)})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-400">Localização</label>
              <input 
                required
                type="text" 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-green/50"
                placeholder="Ex: Rack 1"
                value={formData.location}
                onChange={(e) => setFormData({...formData, location: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-400">Status Inicial</label>
              <select 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-green/50"
                value={formData.status}
                onChange={(e) => setFormData({...formData, status: e.target.value as Status})}
              >
                <option value="ATIVO">Ativo</option>
                <option value="ALERTA">Alerta</option>
                <option value="CRITICO">Crítico</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-400">Código de Rastreio (Opcional)</label>
              <input 
                type="text" 
                className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-green/50 uppercase"
                placeholder="Ex: AA123456789BR"
                value={formData.trackingCode}
                onChange={(e) => setFormData({...formData, trackingCode: e.target.value.toUpperCase()})}
              />
            </div>
          </div>
          <button 
            type="submit"
            className="w-full py-4 bg-brand-green text-brand-dark font-bold rounded-xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-brand-green/20 mt-4"
          >
            Adicionar ao Inventário
          </button>
        </form>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const isAdmin = user?.email === ((import.meta as any).env.VITE_ADMIN_EMAIL || "m4ik1.og@gmail.com");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u && !u.emailVerified) {
        // If user is logged in but not verified, we still set the user 
        // so we can show the "Verify Email" screen
        setUser(u);
      } else {
        setUser(u);
      }
      setAuthReady(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setInventory([]);
      return;
    }

    const q = query(collection(db, 'inventory'), orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as InventoryItem[];
      setInventory(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inventory');
    });

    // Test connection
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    return () => unsubscribe();
  }, [authReady, user]);

  const addItem = async (item: any) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'inventory'), {
        ...item,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setView('inventory');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'inventory');
    }
  };

  const deleteItem = async (id: string) => {
    if (!isAdmin) {
      alert("Apenas administradores podem excluir itens.");
      return;
    }
    try {
      await deleteDoc(doc(db, 'inventory', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `inventory/${id}`);
    }
  };

  const importItems = async (items: any[]) => {
    if (!user) return;
    setLoading(true);
    try {
      const promises = items.map(item => 
        addDoc(collection(db, 'inventory'), {
          ...item,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
      );
      await Promise.all(promises);
      alert(`${items.length} itens importados com sucesso!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'inventory/batch');
    } finally {
      setLoading(false);
    }
  };

  const clearInventory = async () => {
    if (!isAdmin) {
      alert("Apenas administradores podem limpar o inventário.");
      return;
    }
    setLoading(true);
    try {
      const promises = inventory.map(item => deleteDoc(doc(db, 'inventory', item.id)));
      await Promise.all(promises);
      alert("Inventário limpo com sucesso!");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'inventory/clear');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      console.error("Login Error:", err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setLoginError("E-mail ou senha incorretos.");
      } else {
        setLoginError("Erro ao fazer login. Verifique suas credenciais.");
      }
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(userCredential.user);
      setVerificationSent(true);
    } catch (err: any) {
      console.error("Register Error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setLoginError("Este e-mail já está em uso.");
      } else if (err.code === 'auth/weak-password') {
        setLoginError("A senha deve ter pelo menos 6 caracteres.");
      } else {
        setLoginError("Erro ao criar conta. Tente novamente.");
      }
    }
  };

  const handleLogin = async () => {
    setLoginError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error("Login Error:", err);
      if (err.code === 'auth/unauthorized-domain') {
        setLoginError("Este domínio não está autorizado no Console do Firebase. Adicione este domínio às 'Authorized Domains' nas configurações de Autenticação do seu projeto Firebase.");
      } else {
        setLoginError("Erro ao fazer login. Verifique o console para mais detalhes.");
      }
    }
  };

  if (loading || !authReady) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-brand-dark gap-4">
        <div className="w-12 h-12 border-4 border-brand-green border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-400 font-medium animate-pulse">Iniciando Jarvis Inventory...</p>
      </div>
    );
  }

  if (!user || (!user.emailVerified && !user.isAnonymous)) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-brand-dark p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card p-10 max-w-md w-full text-center space-y-6"
        >
          <div className="w-16 h-16 bg-brand-green rounded-2xl flex items-center justify-center mx-auto shadow-2xl shadow-brand-green/20">
            <Bot className="text-brand-dark w-10 h-10" />
          </div>
          
          {user && !user.emailVerified ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Verifique seu <span className="text-brand-green">E-mail</span></h1>
                <p className="text-slate-400 mt-2 text-sm">Enviamos um link de confirmação para <strong>{user.email}</strong>. Por favor, verifique sua caixa de entrada e spam.</p>
              </div>
              <div className="p-4 bg-brand-green/10 border border-brand-green/20 rounded-xl text-brand-green text-sm">
                <p>Após confirmar o e-mail, recarregue esta página.</p>
              </div>
              <div className="flex flex-col gap-3">
                <button 
                  onClick={async () => {
                    await auth.currentUser?.reload();
                    window.location.reload();
                  }}
                  className="w-full py-3 bg-brand-green text-brand-dark font-bold rounded-xl hover:bg-brand-green/90 transition-all"
                >
                  Já confirmei o e-mail
                </button>
                <button 
                  onClick={() => signOut(auth)}
                  className="w-full py-3 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-700 transition-all"
                >
                  Sair e usar outra conta
                </button>
              </div>
            </div>
          ) : verificationSent ? (
            <div className="space-y-6">
              <div className="w-16 h-16 bg-brand-green/20 rounded-full flex items-center justify-center mx-auto">
                <Send className="text-brand-green w-8 h-8" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">E-mail <span className="text-brand-green">Enviado!</span></h1>
                <p className="text-slate-400 mt-2 text-sm">Quase lá! Verifique seu e-mail para ativar sua conta de colaborador.</p>
              </div>
              <button 
                onClick={() => setVerificationSent(false)}
                className="w-full py-3 bg-brand-green text-brand-dark font-bold rounded-xl hover:bg-brand-green/90 transition-all"
              >
                Voltar para Login
              </button>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Jarvis <span className="text-brand-green">Inv</span></h1>
                <p className="text-slate-400 mt-2 text-sm">
                  {isRegistering ? 'Crie sua conta de colaborador.' : 'Acesse seu centro de comando inteligente.'}
                </p>
              </div>

              {loginError && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs text-left">
                  <p>{loginError}</p>
                </div>
              )}

              <form onSubmit={isRegistering ? handleEmailRegister : handleEmailLogin} className="space-y-4 text-left">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">E-mail</label>
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-brand-green/50 outline-none transition-all"
                    placeholder="seu@email.com"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Senha</label>
                  <input 
                    type="password" 
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 mt-1 focus:ring-2 focus:ring-brand-green/50 outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-brand-green text-brand-dark font-bold rounded-xl hover:bg-brand-green/90 transition-all active:scale-95 shadow-xl shadow-brand-green/10"
                >
                  {isRegistering ? 'Criar Conta' : 'Entrar'}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-800">
                <button 
                  onClick={() => {
                    setIsRegistering(!isRegistering);
                    setLoginError(null);
                  }}
                  className="text-sm text-slate-400 hover:text-brand-green transition-colors"
                >
                  {isRegistering ? 'Já tem uma conta? Faça login' : 'Não tem conta? Registre-se aqui'}
                </button>
              </div>

              <div className="pt-2">
                <button 
                  onClick={handleLogin}
                  className="w-full py-3 bg-white/5 border border-white/10 text-white text-sm font-medium rounded-xl flex items-center justify-center gap-2 hover:bg-white/10 transition-all"
                >
                  <Globe className="w-4 h-4" /> Ou entrar com Google
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-brand-dark">
      <Sidebar currentView={view} setView={setView} user={user} />
      
      <main className="flex-1 p-8 overflow-y-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-bold tracking-tight capitalize">{view}</h2>
            <p className="text-slate-500 text-sm">Bem-vindo, {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Usuário'}.</p>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setView('agent')}
              className="px-4 py-2 bg-brand-green/10 text-brand-green border border-brand-green/20 rounded-xl text-sm font-semibold hover:bg-brand-green/20 transition-all flex items-center gap-2"
            >
              <Bot className="w-4 h-4" /> Analisar Estoque
            </button>
            <div className="relative">
              <Bell className="w-6 h-6 text-slate-400 cursor-pointer hover:text-white transition-colors" />
              {inventory.some(i => i.status === 'CRITICO') && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-brand-red border-2 border-brand-dark rounded-full" />
              )}
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {view === 'dashboard' && <Dashboard inventory={inventory} />}
            {view === 'inventory' && <InventoryTable inventory={inventory} onDelete={deleteItem} onImport={importItems} onClear={clearInventory} isAdmin={isAdmin} />}
            {view === 'logistics' && <Logistics inventory={inventory} />}
            {view === 'agent' && <ChatAgent inventory={inventory} />}
            {view === 'alerts' && <Alerts inventory={inventory} />}
            {view === 'add' && <AddProduct onAdd={addItem} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
