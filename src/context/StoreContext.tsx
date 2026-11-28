import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  CupSize,
  BaseOption,
  Complement,
  ComboItem,
  Neighborhood,
  FinancialTransaction,
  StoreSettings,
  CustomAcaiItem,
  OrderMessage,
} from '../types';
import {
  CUP_SIZES,
  BASE_OPTIONS,
  COMPLEMENTS_CATALOG,
  INITIAL_COMBOS,
  NEIGHBORHOODS,
  STORE_SETTINGS,
  INITIAL_TRANSACTIONS,
} from '../data/menuData';
import { supabase, isSupabaseConfigured, SUPABASE_URL } from '../lib/supabase';

interface StoreContextType {
  storeSettings: StoreSettings;
  updateStoreSettings: (partial: Partial<StoreSettings>) => void;

  cupSizes: CupSize[];
  updateCupSize: (id: string, partial: Partial<CupSize>) => void;
  addCupSize: (size: CupSize) => void;
  deleteCupSize: (id: string) => void;

  baseOptions: BaseOption[];
  updateBaseOption: (id: string, partial: Partial<BaseOption>) => void;
  addBaseOption: (base: BaseOption) => void;
  deleteBaseOption: (id: string) => void;

  complements: Complement[];
  updateComplement: (id: string, partial: Partial<Complement>) => void;
  addComplement: (complement: Complement) => void;
  deleteComplement: (id: string) => void;

  combos: ComboItem[];
  updateCombo: (id: string, partial: Partial<ComboItem>) => void;
  addCombo: (combo: ComboItem) => void;
  deleteCombo: (id: string) => void;

  neighborhoods: Neighborhood[];
  updateNeighborhood: (id: string, partial: Partial<Neighborhood>) => void;
  addNeighborhood: (neighborhood: Neighborhood) => void;
  deleteNeighborhood: (id: string) => void;

  transactions: FinancialTransaction[];
  addTransaction: (tx: Omit<FinancialTransaction, 'id'>) => void;
  updateTransaction: (id: string, partial: Partial<FinancialTransaction>) => void;
  deleteTransaction: (id: string) => void;

  isEditMode: boolean;
  setIsEditMode: (val: boolean) => void;

  posMode: 'delivery' | 'balcao';
  setPosMode: (mode: 'delivery' | 'balcao') => void;

  isTotemMode: boolean;
  setIsTotemMode: (val: boolean) => void;

  orderMessages: OrderMessage[];
  totalOrderMessagesCount: number;
  sendOrderMessage: (
    orderId: string,
    message: string,
    senderRole: 'lojista' | 'cliente' | 'entregador',
    senderName: string
  ) => Promise<void>;
  getOrderMessages: (orderId: string) => OrderMessage[];
  getOrderMessagesCount: (orderId: string) => number;

  deductStockForOrder: (items: CustomAcaiItem[]) => void;
  resetAllStoreData: () => void;

  // Supabase sync info
  isCloudSynced: boolean;
  supabaseUrl: string;
  setSupabaseCredentials: (url: string, anonKey: string) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [posMode, setPosMode] = useState<'delivery' | 'balcao'>('delivery');
  const [isTotemMode, setIsTotemMode] = useState<boolean>(false);
  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(isSupabaseConfigured);

  // Ao fazer logout, limpa imediatamente modos administrativos na tela
  useEffect(() => {
    const handleLogoutReset = () => {
      setIsEditMode(false);
      setPosMode('delivery');
      setIsTotemMode(false);
    };
    window.addEventListener('acai:user-logout', handleLogoutReset);
    return () => window.removeEventListener('acai:user-logout', handleLogoutReset);
  }, []);

  const [orderMessages, setOrderMessages] = useState<OrderMessage[]>(() =>
    loadFromStorage('acai_order_messages_v1', [])
  );

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    loadFromStorage('acai_store_settings_v2', STORE_SETTINGS)
  );
  const [cupSizes, setCupSizes] = useState<CupSize[]>(() =>
    loadFromStorage('acai_cup_sizes_v2', CUP_SIZES)
  );
  const [baseOptions, setBaseOptions] = useState<BaseOption[]>(() =>
    loadFromStorage('acai_base_options_v2', BASE_OPTIONS)
  );
  const [complements, setComplements] = useState<Complement[]>(() =>
    loadFromStorage('acai_complements_v2', COMPLEMENTS_CATALOG)
  );
  const [combos, setCombos] = useState<ComboItem[]>(() =>
    loadFromStorage('acai_combos_v2', INITIAL_COMBOS)
  );
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>(() =>
    loadFromStorage('acai_neighborhoods_v2', NEIGHBORHOODS)
  );
  const [transactions, setTransactions] = useState<FinancialTransaction[]>(() =>
    loadFromStorage('acai_transactions_v2', INITIAL_TRANSACTIONS)
  );

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('acai_store_settings_v2', JSON.stringify(storeSettings));
    } catch {}
  }, [storeSettings]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_cup_sizes_v2', JSON.stringify(cupSizes));
    } catch {}
  }, [cupSizes]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_base_options_v2', JSON.stringify(baseOptions));
    } catch {}
  }, [baseOptions]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_complements_v2', JSON.stringify(complements));
    } catch {}
  }, [complements]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_combos_v2', JSON.stringify(combos));
    } catch {}
  }, [combos]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_neighborhoods_v2', JSON.stringify(neighborhoods));
    } catch {}
  }, [neighborhoods]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_transactions_v2', JSON.stringify(transactions));
    } catch {}
  }, [transactions]);

  // Load from Supabase on startup if configured
  useEffect(() => {
    if (!supabase) return;

    async function loadCloudData() {
      try {
        // Tentar tabela com prefixo acai_ ou padrão
        const { data: remoteSettings } = await supabase!
          .from('acai_store_settings')
          .select('*')
          .single();

        if (remoteSettings) {
          // map snake_case to camelCase
          setStoreSettings((prev) => ({
            ...prev,
            storeName: remoteSettings.store_name || prev.storeName,
            tagline: remoteSettings.tagline || prev.tagline,
            bio: remoteSettings.bio || prev.bio,
            isOpen: remoteSettings.is_open ?? prev.isOpen,
            showCombosSection: remoteSettings.show_combos_section ?? prev.showCombosSection,
            announcementBanner: remoteSettings.announcement_banner || prev.announcementBanner,
            showAnnouncement: remoteSettings.show_announcement ?? prev.showAnnouncement,
            coverImageUrl: remoteSettings.cover_image_url || prev.coverImageUrl,
            heroCardImageUrl: remoteSettings.hero_card_image_url || prev.heroCardImageUrl,
            heroCardTitle: remoteSettings.hero_card_title || prev.heroCardTitle,
            heroCardSubtitle: remoteSettings.hero_card_subtitle || prev.heroCardSubtitle,
            logoEmoji: remoteSettings.logo_emoji || prev.logoEmoji,
            logoImageUrl: remoteSettings.logo_image_url ?? prev.logoImageUrl,
            phone: remoteSettings.phone || prev.phone,
            address: remoteSettings.address || prev.address,
            openingHours: remoteSettings.opening_hours || prev.openingHours,
            pixKey: remoteSettings.pix_key || prev.pixKey,
            monthlyGoal: remoteSettings.monthly_goal || prev.monthlyGoal,
            autoPrintOrders: remoteSettings.auto_print_orders ?? prev.autoPrintOrders,
          }));
        }

        const { data: remoteSizes } = await supabase!.from('acai_cup_sizes').select('*');
        if (remoteSizes && remoteSizes.length > 0) {
          setCupSizes(
            remoteSizes.map((s: any) => ({
              id: s.id,
              name: s.name,
              volume: s.volume,
              basePrice: parseFloat(s.base_price),
              includedComplementsCount: s.included_complements_count,
              heightClass: s.height_class || 'h-80',
              badge: s.badge || undefined,
              stock: s.stock,
              available: s.available,
            }))
          );
        }

        const { data: remoteBases } = await supabase!.from('acai_base_options').select('*');
        if (remoteBases && remoteBases.length > 0) {
          setBaseOptions(
            remoteBases.map((b: any) => ({
              id: b.id,
              name: b.name,
              description: b.description || '',
              color: b.color || '#380B44',
              accentColor: b.accent_color || '#5C1D6E',
              extraPrice: parseFloat(b.extra_price || 0),
              stock: b.stock,
              available: b.available,
            }))
          );
        }

        const { data: remoteComps } = await supabase!.from('acai_complements').select('*');
        if (remoteComps && remoteComps.length > 0) {
          setComplements(
            remoteComps.map((c: any) => ({
              id: c.id,
              name: c.name,
              category: c.category,
              price: parseFloat(c.price),
              costPrice: parseFloat(c.cost_price || 0),
              color: c.color,
              textColor: c.text_color,
              textureType: c.texture_type,
              iconEmoji: c.icon_emoji,
              stock: c.stock,
              available: c.available,
            }))
          );
        }

        const { data: remoteCombos } = await supabase!.from('acai_combos').select('*');
        if (remoteCombos && remoteCombos.length > 0) {
          setCombos(
            remoteCombos.map((cb: any) => ({
              id: cb.id,
              title: cb.title,
              badge: cb.badge || '',
              badgeColor: cb.badge_color || 'bg-pink-500/20 text-pink-300 border-pink-500/30',
              description: cb.description || '',
              sizeId: cb.size_id || '500ml',
              baseId: cb.base_id || 'tradicional',
              complementIds: Array.isArray(cb.complement_ids) ? cb.complement_ids : [],
              price: parseFloat(cb.price),
              icon: cb.icon || '🍧',
              stock: cb.stock,
              available: cb.available,
            }))
          );
        }

        const { data: remoteNeighs } = await supabase!.from('acai_neighborhoods').select('*');
        if (remoteNeighs && remoteNeighs.length > 0) {
          setNeighborhoods(
            remoteNeighs.map((n: any) => ({
              id: n.id,
              name: n.name,
              fee: parseFloat(n.fee),
              estimatedMinutes: n.estimated_minutes || '30-40 min',
              active: n.active !== false,
            }))
          );
        }

        const { data: remoteTxs } = await supabase!
          .from('acai_financial_transactions')
          .select('*')
          .order('date', { ascending: false });
        if (remoteTxs && remoteTxs.length > 0) {
          setTransactions(
            remoteTxs.map((t: any) => ({
              id: t.id,
              type: t.type,
              category: t.category,
              description: t.description,
              amount: parseFloat(t.amount),
              date: t.date,
              paymentMethod: t.payment_method,
              status: t.status,
              orderId: t.order_id,
            }))
          );
        }

        setIsCloudSynced(true);
      } catch (err) {
        console.warn('Supabase fetch failed, falling back to local state:', err);
      }
    }

    loadCloudData();
  }, []);

  const setSupabaseCredentials = (url: string, anonKey: string) => {
    localStorage.setItem('acai_supabase_url', url);
    localStorage.setItem('acai_supabase_anon_key', anonKey);
    window.location.reload();
  };

  const updateStoreSettings = (partial: Partial<StoreSettings>) => {
    setStoreSettings((prev) => {
      const next = { ...prev, ...partial };
      if (supabase) {
        const payload = {
          id: 'current_store',
          store_name: next.storeName,
          tagline: next.tagline,
          bio: next.bio,
          is_open: next.isOpen,
          show_combos_section: next.showCombosSection,
          announcement_banner: next.announcementBanner,
          show_announcement: next.showAnnouncement,
          cover_image_url: next.coverImageUrl,
          hero_card_image_url: next.heroCardImageUrl,
          hero_card_title: next.heroCardTitle,
          hero_card_subtitle: next.heroCardSubtitle,
          logo_emoji: next.logoEmoji,
          logo_image_url: next.logoImageUrl,
          phone: next.phone,
          address: next.address,
          opening_hours: next.openingHours,
          pix_key: next.pixKey,
          monthly_goal: next.monthlyGoal,
          auto_print_orders: next.autoPrintOrders !== false,
        };

        supabase.from('acai_store_settings').upsert(payload).then();
      }
      return next;
    });
  };

  const updateCupSize = (id: string, partial: Partial<CupSize>) => {
    setCupSizes((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, ...partial };
        if (partial.stock !== undefined) {
          updated.stock = Math.max(0, partial.stock);
          if (updated.stock === 0) updated.available = false;
        }
        if (supabase) {
          supabase
            .from('acai_cup_sizes')
            .upsert({
              id: updated.id,
              name: updated.name,
              volume: updated.volume,
              base_price: updated.basePrice,
              included_complements_count: updated.includedComplementsCount,
              height_class: updated.heightClass,
              badge: updated.badge,
              stock: updated.stock,
              available: updated.available,
            })
            .then();
        }
        return updated;
      })
    );
  };

  const addCupSize = (size: CupSize) => {
    setCupSizes((prev) => [...prev, size]);
    if (supabase) {
      supabase
        .from('acai_cup_sizes')
        .upsert({
          id: size.id,
          name: size.name,
          volume: size.volume,
          base_price: size.basePrice,
          included_complements_count: size.includedComplementsCount,
          height_class: size.heightClass,
          badge: size.badge,
          stock: size.stock,
          available: size.available,
        })
        .then();
    }
  };

  const deleteCupSize = (id: string) => {
    setCupSizes((prev) => prev.filter((s) => s.id !== id));
    if (supabase) {
      supabase.from('acai_cup_sizes').delete().eq('id', id).then();
    }
  };

  const updateBaseOption = (id: string, partial: Partial<BaseOption>) => {
    setBaseOptions((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const updated = { ...b, ...partial };
        if (partial.stock !== undefined) {
          updated.stock = Math.max(0, partial.stock);
          if (updated.stock === 0) updated.available = false;
        }
        if (supabase) {
          supabase
            .from('acai_base_options')
            .upsert({
              id: updated.id,
              name: updated.name,
              description: updated.description,
              color: updated.color,
              accent_color: updated.accentColor,
              extra_price: updated.extraPrice || 0,
              stock: updated.stock,
              available: updated.available,
            })
            .then();
        }
        return updated;
      })
    );
  };

  const addBaseOption = (base: BaseOption) => {
    setBaseOptions((prev) => [...prev, base]);
    if (supabase) {
      supabase
        .from('acai_base_options')
        .upsert({
          id: base.id,
          name: base.name,
          description: base.description,
          color: base.color,
          accent_color: base.accentColor,
          extra_price: base.extraPrice || 0,
          stock: base.stock,
          available: base.available,
        })
        .then();
    }
  };

  const deleteBaseOption = (id: string) => {
    setBaseOptions((prev) => prev.filter((b) => b.id !== id));
    if (supabase) {
      supabase.from('acai_base_options').delete().eq('id', id).then();
    }
  };

  const updateComplement = (id: string, partial: Partial<Complement>) => {
    setComplements((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated = { ...c, ...partial };
        if (partial.stock !== undefined) {
          updated.stock = Math.max(0, partial.stock);
          if (updated.stock === 0) updated.available = false;
        }
        if (supabase) {
          supabase
            .from('acai_complements')
            .upsert({
              id: updated.id,
              name: updated.name,
              category: updated.category,
              price: updated.price,
              cost_price: updated.costPrice,
              color: updated.color,
              text_color: updated.textColor,
              texture_type: updated.textureType,
              icon_emoji: updated.iconEmoji,
              stock: updated.stock,
              available: updated.available,
            })
            .then();
        }
        return updated;
      })
    );
  };

  const addComplement = (complement: Complement) => {
    setComplements((prev) => [...prev, complement]);
    if (supabase) {
      supabase
        .from('acai_complements')
        .upsert({
          id: complement.id,
          name: complement.name,
          category: complement.category,
          price: complement.price,
          cost_price: complement.costPrice,
          color: complement.color,
          text_color: complement.textColor,
          texture_type: complement.textureType,
          icon_emoji: complement.iconEmoji,
          stock: complement.stock,
          available: complement.available,
        })
        .then();
    }
  };

  const deleteComplement = (id: string) => {
    setComplements((prev) => prev.filter((c) => c.id !== id));
    if (supabase) {
      supabase.from('acai_complements').delete().eq('id', id).then();
    }
  };

  const updateCombo = (id: string, partial: Partial<ComboItem>) => {
    setCombos((prev) =>
      prev.map((cb) => {
        if (cb.id !== id) return cb;
        const updated = { ...cb, ...partial };
        if (partial.stock !== undefined) {
          updated.stock = Math.max(0, partial.stock);
          if (updated.stock === 0) updated.available = false;
        }
        if (supabase) {
          supabase
            .from('acai_combos')
            .upsert({
              id: updated.id,
              title: updated.title,
              badge: updated.badge,
              badge_color: updated.badgeColor,
              description: updated.description,
              size_id: updated.sizeId,
              base_id: updated.baseId,
              complement_ids: updated.complementIds,
              price: updated.price,
              icon: updated.icon,
              stock: updated.stock,
              available: updated.available,
            })
            .then();
        }
        return updated;
      })
    );
  };

  const addCombo = (combo: ComboItem) => {
    setCombos((prev) => [...prev, combo]);
    if (supabase) {
      supabase
        .from('acai_combos')
        .upsert({
          id: combo.id,
          title: combo.title,
          badge: combo.badge,
          badge_color: combo.badgeColor,
          description: combo.description,
          size_id: combo.sizeId,
          base_id: combo.baseId,
          complement_ids: combo.complementIds,
          price: combo.price,
          icon: combo.icon,
          stock: combo.stock,
          available: combo.available,
        })
        .then();
    }
  };

  const deleteCombo = (id: string) => {
    setCombos((prev) => prev.filter((cb) => cb.id !== id));
    if (supabase) {
      supabase.from('acai_combos').delete().eq('id', id).then();
    }
  };

  const updateNeighborhood = (id: string, partial: Partial<Neighborhood>) => {
    setNeighborhoods((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const updated = { ...n, ...partial };
        if (supabase) {
          supabase
            .from('acai_neighborhoods')
            .upsert({
              id: updated.id,
              name: updated.name,
              fee: updated.fee,
              estimated_minutes: updated.estimatedMinutes,
              active: updated.active,
            })
            .then();
        }
        return updated;
      })
    );
  };

  const addNeighborhood = (neighborhood: Neighborhood) => {
    setNeighborhoods((prev) => [...prev, neighborhood]);
    if (supabase) {
      supabase
        .from('acai_neighborhoods')
        .upsert({
          id: neighborhood.id,
          name: neighborhood.name,
          fee: neighborhood.fee,
          estimated_minutes: neighborhood.estimatedMinutes,
          active: neighborhood.active,
        })
        .then();
    }
  };

  const deleteNeighborhood = (id: string) => {
    setNeighborhoods((prev) => prev.filter((n) => n.id !== id));
    if (supabase) {
      supabase.from('acai_neighborhoods').delete().eq('id', id).then();
    }
  };

  const addTransaction = (tx: Omit<FinancialTransaction, 'id'>) => {
    const newTx: FinancialTransaction = {
      ...tx,
      id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setTransactions((prev) => [newTx, ...prev]);
    if (supabase) {
      supabase
        .from('acai_financial_transactions')
        .insert({
          id: newTx.id,
          type: newTx.type,
          category: newTx.category,
          description: newTx.description,
          amount: newTx.amount,
          date: newTx.date,
          payment_method: newTx.paymentMethod,
          status: newTx.status,
          order_id: newTx.orderId,
        })
        .then();
    }
  };

  const updateTransaction = (id: string, partial: Partial<FinancialTransaction>) => {
    setTransactions((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const updated = { ...t, ...partial };
        if (supabase) {
          supabase
            .from('acai_financial_transactions')
            .update({
              description: updated.description,
              amount: updated.amount,
              status: updated.status,
              category: updated.category,
            })
            .eq('id', id)
            .then();
        }
        return updated;
      })
    );
  };

  const deleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (supabase) {
      supabase.from('acai_financial_transactions').delete().eq('id', id).then();
    }
  };

  const deductStockForOrder = (items: CustomAcaiItem[]) => {
    items.forEach((item) => {
      const qty = item.quantity;
      setCupSizes((prev) =>
        prev.map((s) => {
          if (s.id !== item.size.id) return s;
          const nextStock = Math.max(0, s.stock - qty);
          return { ...s, stock: nextStock, available: nextStock > 0 ? s.available : false };
        })
      );
      setBaseOptions((prev) =>
        prev.map((b) => {
          if (b.id !== item.base.id) return b;
          const nextStock = Math.max(0, b.stock - qty);
          return { ...b, stock: nextStock, available: nextStock > 0 ? b.available : false };
        })
      );
      const compIds = item.complements.map((c) => c.id);
      setComplements((prev) =>
        prev.map((c) => {
          if (!compIds.includes(c.id)) return c;
          const nextStock = Math.max(0, c.stock - qty);
          return { ...c, stock: nextStock, available: nextStock > 0 ? c.available : false };
        })
      );
    });
  };

  // Sincronizar mensagens periodicamente do Supabase se disponível
  useEffect(() => {
    if (!supabase) return;

    async function fetchMessages() {
      try {
        const { data } = await supabase!
          .from('acai_order_messages')
          .select('*')
          .order('created_at', { ascending: true });
        if (data && data.length > 0) {
          setOrderMessages(
            data.map((m: any) => ({
              id: m.id,
              orderId: m.order_id,
              senderRole: m.sender_role,
              senderName: m.sender_name,
              message: m.message,
              createdAt: m.created_at,
            }))
          );
        }
      } catch {}
    }

    fetchMessages();
    const interval = setInterval(fetchMessages, 4000);
    return () => clearInterval(interval);
  }, []);

  // Salvar mensagens no localStorage
  useEffect(() => {
    try {
      localStorage.setItem('acai_order_messages_v1', JSON.stringify(orderMessages));
    } catch {}
  }, [orderMessages]);

  const sendOrderMessage = async (
    orderId: string,
    message: string,
    senderRole: 'lojista' | 'cliente' | 'entregador',
    senderName: string
  ) => {
    const newMsg: OrderMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      orderId,
      message,
      senderRole,
      senderName,
      createdAt: new Date().toISOString(),
    };

    setOrderMessages((prev) => [...prev, newMsg]);

    if (supabase) {
      try {
        await supabase.from('acai_order_messages').insert({
          id: newMsg.id,
          order_id: newMsg.orderId,
          sender_role: newMsg.senderRole,
          sender_name: newMsg.senderName,
          message: newMsg.message,
          created_at: newMsg.createdAt,
        });
      } catch (e) {
        console.warn('Erro ao salvar mensagem no Supabase:', e);
      }
    }
  };

  // Escuta disparos automáticos de notificação de status de pedido
  useEffect(() => {
    const handleAutoOrderMsg = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.orderId || !detail?.message) return;
      sendOrderMessage(
        detail.orderId,
        detail.message,
        detail.senderRole || 'lojista',
        detail.senderName || storeSettings.storeName || 'Açaí Express'
      );
    };
    window.addEventListener('acai:auto-order-message', handleAutoOrderMsg);
    return () => window.removeEventListener('acai:auto-order-message', handleAutoOrderMsg);
  }, [storeSettings.storeName]);

  const getOrderMessages = (orderId: string) => {
    return orderMessages.filter((m) => m.orderId === orderId);
  };

  const getOrderMessagesCount = (orderId: string) => {
    return orderMessages.filter((m) => m.orderId === orderId).length;
  };

  const totalOrderMessagesCount = orderMessages.length;

  const resetAllStoreData = () => {
    setStoreSettings(STORE_SETTINGS);
    setCupSizes(CUP_SIZES);
    setBaseOptions(BASE_OPTIONS);
    setComplements(COMPLEMENTS_CATALOG);
    setCombos(INITIAL_COMBOS);
    setNeighborhoods(NEIGHBORHOODS);
    setTransactions(INITIAL_TRANSACTIONS);
  };

  return (
    <StoreContext.Provider
      value={{
        storeSettings,
        updateStoreSettings,
        cupSizes,
        updateCupSize,
        addCupSize,
        deleteCupSize,
        baseOptions,
        updateBaseOption,
        addBaseOption,
        deleteBaseOption,
        complements,
        updateComplement,
        addComplement,
        deleteComplement,
        combos,
        updateCombo,
        addCombo,
        deleteCombo,
        neighborhoods,
        updateNeighborhood,
        addNeighborhood,
        deleteNeighborhood,
        transactions,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        isEditMode,
        setIsEditMode,
        posMode,
        setPosMode,
        isTotemMode,
        setIsTotemMode,
        orderMessages,
        totalOrderMessagesCount,
        sendOrderMessage,
        getOrderMessages,
        getOrderMessagesCount,
        deductStockForOrder,
        resetAllStoreData,
        isCloudSynced,
        supabaseUrl: SUPABASE_URL,
        setSupabaseCredentials,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};
