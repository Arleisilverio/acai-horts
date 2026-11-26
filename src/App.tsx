import React, { useState, useEffect, useRef } from 'react';
import { CustomAcaiItem, Order, OrderStatus } from './types';
import { INITIAL_SEED_ORDERS } from './data/menuData';
import { supabase } from './lib/supabase';
import { StoreProvider } from './context/StoreContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { CupBuilder } from './components/CupBuilder';
import { FeaturedCombos } from './components/FeaturedCombos';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { AdminDashboard } from './components/AdminDashboard';
import { TotemView } from './components/TotemView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { DeliveryDriverDashboard } from './components/DeliveryDriverDashboard';
import { BellRing, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Redireciona automaticamente para o painel do entregador se a sessão ativa for de um entregador
const DriverSessionAutoRouter: React.FC<{
  onSwitchToDriver: () => void;
}> = ({ onSwitchToDriver }) => {
  const { currentUser } = useAuth();
  const hasRoutedRef = useRef<string | null>(null);

  useEffect(() => {
    if (currentUser?.role === 'entregador' && hasRoutedRef.current !== currentUser.id) {
      hasRoutedRef.current = currentUser.id;
      onSwitchToDriver();
    } else if (!currentUser) {
      hasRoutedRef.current = null;
    }
  }, [currentUser, onSwitchToDriver]);

  return null;
};

function getAutoStatusMessage(orderCode: string, status: OrderStatus): { title: string; body: string } | null {
  switch (status) {
    case 'em_preparo':
      return {
        title: `Pedido ${orderCode} em preparo!`,
        body: `🥣 Seu açaí entrou em preparo! Nossa equipe está montando seu copo fresquinho agora.`,
      };
    case 'em_entrega':
      return {
        title: `Pedido ${orderCode} saiu para entrega!`,
        body: `🛵 Seu pedido saiu para entrega! O entregador já está a caminho do seu endereço.`,
      };
    case 'entregador_chegou':
      return {
        title: `🔔 Entregador chegou! (${orderCode})`,
        body: `🔔 O entregador chegou no seu endereço! Por favor, vá receber o seu açaí.`,
      };
    case 'entregue':
      return {
        title: `Pedido ${orderCode} entregue!`,
        body: `✅ Pedido entregue! Bom apetite e obrigado pela preferência!`,
      };
    default:
      return null;
  }
}

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {}
}

export default function App() {
  const [currentView, setCurrentView] = useState<'store' | 'admin' | 'totem' | 'tracking' | 'driver'>('store');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Toast de notificação em tempo real para o cliente
  const [liveToast, setLiveToast] = useState<{
    title: string;
    body: string;
    isUrgent?: boolean;
  } | null>(null);

  // IDs de pedidos feitos por este cliente/navegador
  const [myOrderIds, setMyOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('acai_my_order_ids_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Cart state
  const [cart, setCart] = useState<CustomAcaiItem[]>(() => {
    try {
      const saved = localStorage.getItem('acai_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Orders state
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('acai_orders');
      return saved ? JSON.parse(saved) : INITIAL_SEED_ORDERS;
    } catch {
      return INITIAL_SEED_ORDERS;
    }
  });

  const prevStatusesRef = useRef<Record<string, OrderStatus>>({});

  useEffect(() => {
    try {
      localStorage.setItem('acai_my_order_ids_v1', JSON.stringify(myOrderIds));
    } catch {}
  }, [myOrderIds]);

  useEffect(() => {
    try {
      localStorage.setItem('acai_cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  // Limpa estados da tela e redireciona para a vitrine imediatamente ao fazer logout
  useEffect(() => {
    const handleUserLogout = () => {
      setCurrentView('store');
      setCart([]);
      setIsCartOpen(false);
      setIsCheckoutOpen(false);
    };
    window.addEventListener('acai:user-logout', handleUserLogout);
    return () => window.removeEventListener('acai:user-logout', handleUserLogout);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('acai_orders', JSON.stringify(orders));
    } catch {}
  }, [orders]);

  // Detecta mudanças de status dos pedidos do cliente e dispara alerta visual + som + notificação do sistema
  useEffect(() => {
    const prevMap = prevStatusesRef.current;
    const isFirstLoad = Object.keys(prevMap).length === 0;

    orders.forEach((ord) => {
      const prevStatus = prevMap[ord.id];
      if (!isFirstLoad && prevStatus && prevStatus !== ord.status) {
        const isMyOrder = myOrderIds.includes(ord.id);
        const info = getAutoStatusMessage(ord.code, ord.status);
        if (info && isMyOrder) {
          setLiveToast({
            title: info.title,
            body: info.body,
            isUrgent: ord.status === 'entregador_chegou',
          });
          playNotificationChime();

          if ('Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(info.title, { body: info.body });
            } catch {}
          }
        }
      }
      prevMap[ord.id] = ord.status;
    });
  }, [orders, myOrderIds]);

  // Auto-esconde o toast após 8s (ou 14s se o entregador chegou)
  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => setLiveToast(null), liveToast.isUrgent ? 14000 : 8000);
    return () => clearTimeout(timer);
  }, [liveToast]);

  // Load and sync orders from Supabase acai_orders
  useEffect(() => {
    if (!supabase) return;

    async function fetchRemoteOrders() {
      try {
        const { data } = await supabase!
          .from('acai_orders')
          .select('*')
          .order('created_at', { ascending: false });
        if (data && data.length > 0) {
          setOrders(
            data.map((o: any) => ({
              id: o.id,
              code: o.code,
              createdAt: o.created_at,
              customer: o.customer,
              items: o.items,
              subtotal: parseFloat(o.subtotal || 0),
              deliveryFee: parseFloat(o.delivery_fee || 0),
              total: parseFloat(o.total || 0),
              paymentMethod: o.payment_method,
              changeFor: o.change_for ? parseFloat(o.change_for) : undefined,
              status: o.status,
              isTotem: o.is_totem,
              totemPassword: o.totem_password,
              driverId: o.driver_id || undefined,
              driverName: o.driver_name || undefined,
              driverPayout: o.driver_payout != null ? parseFloat(o.driver_payout) : undefined,
              deliveredAt: o.delivered_at || undefined,
            }))
          );
        }
      } catch {}
    }

    fetchRemoteOrders();
    const interval = setInterval(fetchRemoteOrders, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleAddToCart = (item: CustomAcaiItem) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (i) =>
          i.size.id === item.size.id &&
          i.base.id === item.base.id &&
          i.notes === item.notes &&
          i.complements.length === item.complements.length &&
          i.complements.every((c) => item.complements.some((ic) => ic.id === c.id))
      );

      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex].quantity += item.quantity;
        return updated;
      }
      return [item, ...prev];
    });

    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (itemId: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(itemId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, quantity: newQty } : item))
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleOrderCompleted = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev]);
    setMyOrderIds((prev) => (prev.includes(newOrder.id) ? prev : [newOrder.id, ...prev]));
    setCart([]);
  };

  const handleUpdateOrderStatus = (
    orderId: string,
    newStatus: OrderStatus,
    options?: { senderRole?: 'lojista' | 'entregador'; senderName?: string; customMessage?: string }
  ) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    const deliveredAt = newStatus === 'entregue' ? new Date().toISOString() : undefined;

    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              status: newStatus,
              ...(deliveredAt ? { deliveredAt } : {}),
              ...(newStatus === 'entregue' && ord.driverId && ord.driverPayout == null
                ? { driverPayout: ord.deliveryFee }
                : {}),
            }
          : ord
      )
    );

    if (supabase) {
      const dbPatch: Record<string, any> = { status: newStatus };
      if (deliveredAt) dbPatch.delivered_at = deliveredAt;
      if (newStatus === 'entregue' && targetOrder?.driverId) {
        dbPatch.driver_payout = targetOrder.driverPayout ?? targetOrder.deliveryFee ?? 0;
      }
      supabase.from('acai_orders').update(dbPatch).eq('id', orderId).then();
    }

    // Dispara mensagem automática no chat/rastreamento do pedido para o cliente
    if (targetOrder) {
      const info = getAutoStatusMessage(targetOrder.code, newStatus);
      const messageBody = options?.customMessage || info?.body;
      if (messageBody) {
        window.dispatchEvent(
          new CustomEvent('acai:auto-order-message', {
            detail: {
              orderId: targetOrder.id,
              message: messageBody,
              senderRole: options?.senderRole || 'lojista',
              senderName: options?.senderName,
            },
          })
        );
      }
    }
  };

  // Despacho pelo Lojista: pode escolher um entregador específico OU enviar para a Fila Aberta
  const handleDispatchOrder = (orderId: string, driverId?: string, driverName?: string) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    const payout = driverId ? (targetOrder?.deliveryFee ?? 0) : undefined;

    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              status: 'em_entrega',
              driverId: driverId || undefined,
              driverName: driverName || undefined,
              driverPayout: payout,
            }
          : ord
      )
    );

    if (supabase) {
      supabase
        .from('acai_orders')
        .update({
          status: 'em_entrega',
          driver_id: driverId || null,
          driver_name: driverName || null,
          driver_payout: payout ?? 0,
        })
        .eq('id', orderId)
        .then();
    }

    if (targetOrder) {
      const body = driverName
        ? `🛵 Seu pedido saiu para entrega com o entregador ${driverName}! Já está a caminho do seu endereço.`
        : `🛵 Seu pedido saiu para entrega! Aguardando um entregador iniciar a rota até você.`;

      window.dispatchEvent(
        new CustomEvent('acai:auto-order-message', {
          detail: {
            orderId: targetOrder.id,
            message: body,
            senderRole: 'lojista',
          },
        })
      );
    }
  };

  // Entregador aceita uma corrida disponível na Fila Aberta
  const handleClaimOrder = (
    orderId: string,
    driverId: string,
    driverName: string,
    payout: number
  ) => {
    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              status: 'em_entrega',
              driverId,
              driverName,
              driverPayout: payout,
            }
          : ord
      )
    );

    if (supabase) {
      supabase
        .from('acai_orders')
        .update({
          status: 'em_entrega',
          driver_id: driverId,
          driver_name: driverName,
          driver_payout: payout,
        })
        .eq('id', orderId)
        .then();
    }

    window.dispatchEvent(
      new CustomEvent('acai:auto-order-message', {
        detail: {
          orderId,
          message: `🛵 Olá! Sou ${driverName}, aceitei sua entrega e já estou a caminho do seu endereço!`,
          senderRole: 'entregador',
          senderName: driverName,
        },
      })
    );
  };

  const handleResetSeedData = () => {
    setOrders(INITIAL_SEED_ORDERS);
  };

  const handleScrollToBuilder = () => {
    setCurrentView('store');
    const elem = document.getElementById('montar-copo');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'entregue' && o.status !== 'cancelado'
  ).length;
  const myActiveOrdersCount = orders.filter(
    (o) => myOrderIds.includes(o.id) && o.status !== 'entregue' && o.status !== 'cancelado'
  ).length;

  return (
    <AuthProvider>
      <DriverSessionAutoRouter onSwitchToDriver={() => setCurrentView('driver')} />
      <StoreProvider>
        {currentView === 'totem' ? (
          <TotemView
            onExitTotem={() => setCurrentView('store')}
            onOrderCompleted={handleOrderCompleted}
          />
        ) : (
          <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans">
            {/* Toast Flutuante de Notificação Automática do Pedido */}
            <AnimatePresence>
              {liveToast && (
                <motion.div
                  initial={{ opacity: 0, y: -30, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.95 }}
                  className={`fixed top-20 right-4 z-[9998] max-w-sm w-[calc(100%-2rem)] rounded-2xl p-4 shadow-2xl border backdrop-blur-xl ${
                    liveToast.isUrgent
                      ? 'bg-amber-500/95 border-amber-300 text-black'
                      : 'bg-zinc-900/95 border-purple-500/50 text-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        liveToast.isUrgent
                          ? 'bg-black text-amber-400 animate-bounce'
                          : 'bg-purple-600/30 text-purple-300'
                      }`}
                    >
                      <BellRing className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-black leading-tight">{liveToast.title}</h4>
                      <p
                        className={`text-[11px] mt-1 leading-snug ${
                          liveToast.isUrgent ? 'text-black/85 font-semibold' : 'text-zinc-300'
                        }`}
                      >
                        {liveToast.body}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentView('tracking');
                          setLiveToast(null);
                        }}
                        className={`mt-2 px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                          liveToast.isUrgent
                            ? 'bg-black text-amber-300 hover:bg-zinc-900'
                            : 'bg-purple-600 text-white hover:bg-purple-500'
                        }`}
                      >
                        Acompanhar Pedido →
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLiveToast(null)}
                      className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Universal Top Navigation */}
            <Navbar
              cartItemCount={totalCartCount}
              activeOrdersCount={activeOrdersCount}
              myActiveOrdersCount={myActiveOrdersCount}
              currentView={currentView}
              onToggleView={(view) => setCurrentView(view)}
              onOpenCart={() => setIsCartOpen(true)}
            />

            {/* Main Content: Store, Order Tracking, or Admin Financial/PDV */}
            {currentView === 'store' ? (
              <main className="flex-1">
                {/* Editable Store Header & Hero */}
                <Hero
                  onScrollToBuilder={handleScrollToBuilder}
                  onOpenAdmin={() => setCurrentView('admin')}
                />

                {/* Interactive Cup Customizer with Live Price & Stock Editing */}
                <CupBuilder onAddToCart={handleAddToCart} />

                {/* Featured Ready-made Combos with Live Editing */}
                <FeaturedCombos onSelectCombo={handleAddToCart} />
              </main>
            ) : currentView === 'tracking' ? (
              <main className="flex-1">
                <OrderTrackingView
                  orders={orders}
                  myOrderIds={myOrderIds}
                  onBackToStore={() => setCurrentView('store')}
                />
              </main>
            ) : currentView === 'driver' ? (
              <main className="flex-1">
                <DeliveryDriverDashboard
                  orders={orders}
                  onClaimOrder={handleClaimOrder}
                  onUpdateOrderStatus={handleUpdateOrderStatus}
                />
              </main>
            ) : (
              <main className="flex-1">
                <AdminDashboard
                  orders={orders}
                  onUpdateOrderStatus={handleUpdateOrderStatus}
                  onDispatchOrder={handleDispatchOrder}
                  onBackToStore={() => setCurrentView('store')}
                  onResetSeedData={handleResetSeedData}
                />
              </main>
            )}

            {/* Slide-over Cart Drawer */}
            <CartDrawer
              isOpen={isCartOpen}
              onClose={() => setIsCartOpen(false)}
              items={cart}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onOpenCheckout={() => setIsCheckoutOpen(true)}
            />

            {/* Checkout & WhatsApp Order Modal */}
            <CheckoutModal
              isOpen={isCheckoutOpen}
              onClose={() => setIsCheckoutOpen(false)}
              items={cart}
              onOrderCompleted={handleOrderCompleted}
              onTrackOrder={() => setCurrentView('tracking')}
            />

            {/* Clean Footer */}
            {currentView === 'store' && <Footer />}
          </div>
        )}
      </StoreProvider>
    </AuthProvider>
  );
}
