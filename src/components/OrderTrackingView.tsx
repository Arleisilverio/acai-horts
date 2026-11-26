import React, { useState, useMemo } from 'react';
import { Order, OrderStatus } from '../types';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { OrderChatModal } from './OrderChatModal';
import {
  Clock,
  ChefHat,
  Bike,
  BellRing,
  CheckCircle2,
  MessageSquare,
  ArrowLeft,
  Search,
  MapPin,
  Package,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';

interface OrderTrackingViewProps {
  orders: Order[];
  myOrderIds: string[];
  onBackToStore: () => void;
}

interface StepInfo {
  key: OrderStatus;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const DELIVERY_STEPS: StepInfo[] = [
  {
    key: 'novo',
    label: 'Pedido Recebido',
    description: 'A loja recebeu seu pedido e já vai iniciar.',
    icon: <Clock className="w-4 h-4" />,
  },
  {
    key: 'em_preparo',
    label: 'Em Preparo',
    description: 'Seu açaí está sendo montado fresquinho na cozinha.',
    icon: <ChefHat className="w-4 h-4" />,
  },
  {
    key: 'em_entrega',
    label: 'Saiu para Entrega',
    description: 'O entregador já está a caminho do seu endereço.',
    icon: <Bike className="w-4 h-4" />,
  },
  {
    key: 'entregador_chegou',
    label: 'Entregador Chegou!',
    description: 'O entregador está no local aguardando você receber.',
    icon: <BellRing className="w-4 h-4" />,
  },
  {
    key: 'entregue',
    label: 'Entregue',
    description: 'Pedido concluído. Bom apetite!',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
];

const PICKUP_STEPS: StepInfo[] = [
  {
    key: 'novo',
    label: 'Pedido Recebido',
    description: 'A loja recebeu seu pedido.',
    icon: <Clock className="w-4 h-4" />,
  },
  {
    key: 'em_preparo',
    label: 'Em Preparo',
    description: 'Seu copo está sendo montado na cozinha.',
    icon: <ChefHat className="w-4 h-4" />,
  },
  {
    key: 'entregue',
    label: 'Pronto / Entregue',
    description: 'Pedido entregue no balcão. Bom apetite!',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
];

function getStepIndex(status: OrderStatus, isDelivery: boolean): number {
  const steps = isDelivery ? DELIVERY_STEPS : PICKUP_STEPS;
  const idx = steps.findIndex((s) => s.key === status);
  if (idx >= 0) return idx;
  if (!isDelivery && (status === 'em_entrega' || status === 'entregador_chegou')) {
    return 1;
  }
  return 0;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  orders,
  myOrderIds,
  onBackToStore,
}) => {
  const { getOrderMessages, getOrderMessagesCount, storeSettings } = useStore();
  const { currentUser } = useAuth();
  const [searchCode, setSearchCode] = useState('');
  const [selectedChatOrder, setSelectedChatOrder] = useState<Order | null>(null);

  const visibleOrders = useMemo(() => {
    const cleanQuery = searchCode.trim().toLowerCase();
    if (cleanQuery) {
      return orders.filter(
        (o) =>
          o.code.toLowerCase().includes(cleanQuery) ||
          o.customer.name.toLowerCase().includes(cleanQuery)
      );
    }

    const mine = orders.filter((o) => {
      if (myOrderIds.includes(o.id)) return true;
      if (currentUser) {
        if (o.customerId && o.customerId === currentUser.id) return true;
        if (
          o.customer.email &&
          o.customer.email.toLowerCase() === currentUser.email.toLowerCase()
        ) {
          return true;
        }
      }
      return false;
    });

    return mine;
  }, [orders, myOrderIds, currentUser, searchCode]);

  const requestBrowserNotifications = () => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToStore}
              className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 hover:text-white transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar à Loja</span>
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                <Package className="w-6 h-6 text-purple-400" />
                <span>Acompanhar Meus Pedidos</span>
              </h1>
              <p className="text-xs text-zinc-400">
                Atualização automática em tempo real: preparo, saída para entrega e aviso de chegada.
              </p>
            </div>
          </div>

          {'Notification' in window && Notification.permission === 'default' && (
            <button
              type="button"
              onClick={requestBrowserNotifications}
              className="px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Ativar Alertas no Dispositivo</span>
            </button>
          )}
        </div>

        {/* Busca por código do pedido */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            placeholder="Buscar pedido pelo código (ex: #ACAI-1048) ou seu nome..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500"
          />
        </div>

        {/* Lista de Pedidos */}
        {visibleOrders.length === 0 ? (
          <div className="p-10 rounded-3xl bg-zinc-900/60 border border-zinc-800 text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-purple-600/15 border border-purple-500/30 text-purple-400 mx-auto flex items-center justify-center">
              <Sparkles className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">Nenhum pedido encontrado</h3>
              <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
                Assim que você fizer um pedido, ele aparecerá aqui com acompanhamento passo a passo e alertas automáticos. Você também pode digitar o código do seu pedido na busca acima.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-6 py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black cursor-pointer shadow-lg"
            >
              Montar Meu Copo de Açaí
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {visibleOrders.map((order) => {
              const isDelivery = order.customer.orderType === 'delivery';
              const steps = isDelivery ? DELIVERY_STEPS : PICKUP_STEPS;
              const activeIndex = getStepIndex(order.status, isDelivery);
              const messages = getOrderMessages(order.id);
              const msgCount = getOrderMessagesCount(order.id);
              const isArrived = order.status === 'entregador_chegou';

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-3xl bg-zinc-900/90 border p-5 sm:p-6 space-y-5 shadow-2xl ${
                    isArrived
                      ? 'border-amber-400 ring-2 ring-amber-400/40'
                      : order.status === 'entregue'
                      ? 'border-emerald-500/30'
                      : 'border-zinc-800'
                  }`}
                >
                  {/* Banner Pulsante quando Entregador Chegou */}
                  {isArrived && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-amber-500/25 border border-amber-400/60 flex items-center gap-3 animate-pulse">
                      <div className="w-11 h-11 rounded-2xl bg-amber-400 text-black flex items-center justify-center shrink-0 shadow-lg">
                        <BellRing className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-amber-300">
                          🔔 O entregador chegou no seu endereço!
                        </h3>
                        <p className="text-xs text-zinc-200">
                          Seu pedido {order.code} está na porta aguardando você retirar.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Topo do Card */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-purple-300">{order.code}</span>
                        <span className="text-xs text-zinc-500">·</span>
                        <span className="text-xs text-zinc-400">
                          {new Date(order.createdAt).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          {order.customer.orderType === 'delivery'
                            ? '🛵 Delivery'
                            : order.customer.orderType === 'balcao'
                            ? '🛍️ Balcão'
                            : '🏬 Retirada'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">
                        {storeSettings.storeName} · Cliente:{' '}
                        <strong className="text-white">{order.customer.name}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedChatOrder(order)}
                        className="relative px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>Chat com a Loja</span>
                        {msgCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-pink-500 text-white">
                            {msgCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Stepper Visual de Progresso */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                      {steps.map((step, idx) => {
                        const isCompleted = idx <= activeIndex;
                        const isCurrent = idx === activeIndex;
                        return (
                          <div
                            key={step.key}
                            className={`p-3 rounded-2xl border transition-all ${
                              isCurrent && step.key === 'entregador_chegou'
                                ? 'bg-amber-400/20 border-amber-400 text-amber-200 shadow-lg'
                                : isCurrent
                                ? 'bg-purple-600/25 border-purple-400 text-white shadow-md'
                                : isCompleted
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-500'
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <div
                                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                                  isCurrent && step.key === 'entregador_chegou'
                                    ? 'bg-amber-400 text-black'
                                    : isCurrent
                                    ? 'bg-purple-500 text-white'
                                    : isCompleted
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-zinc-900 text-zinc-600'
                                }`}
                              >
                                {step.icon}
                              </div>
                              <span className="text-xs font-extrabold leading-tight">
                                {step.label}
                              </span>
                            </div>
                            <p className="text-[11px] opacity-80 leading-snug">
                              {step.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Feed de Mensagens Automáticas & Atualizações do Pedido */}
                  <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                        <BellRing className="w-3.5 h-3.5" />
                        <span>Notificações e Mensagens do Pedido</span>
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {messages.length} atualização(ões)
                      </span>
                    </div>

                    {messages.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        Você receberá aqui os avisos automáticos assim que a loja iniciar o preparo e enviar seu pedido.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {messages.map((m) => (
                          <div
                            key={m.id}
                            className={`p-2.5 rounded-xl text-xs border flex items-start justify-between gap-3 ${
                              m.senderRole === 'lojista'
                                ? 'bg-purple-950/30 border-purple-500/25 text-zinc-100'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                            }`}
                          >
                            <div>
                              <span className="text-[10px] font-extrabold text-purple-300 block">
                                {m.senderName}
                              </span>
                              <p className="mt-0.5 leading-relaxed">{m.message}</p>
                            </div>
                            <span className="text-[10px] text-zinc-500 shrink-0">
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Resumo dos Itens e Endereço */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-zinc-800/80">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-zinc-400 uppercase">
                        Itens do Pedido
                      </span>
                      {order.items.map((it, idx) => (
                        <div key={idx} className="text-zinc-200">
                          <strong>
                            {it.quantity}x Copo {it.size.volume}
                          </strong>{' '}
                          <span className="text-zinc-400">
                            ({it.complements.map((c) => c.name).join(', ') || 'Sem adicionais'})
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="sm:text-right space-y-1">
                      {order.customer.address && (
                        <p className="text-zinc-400 flex items-center sm:justify-end gap-1">
                          <MapPin className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          <span>
                            {order.customer.address.street}, {order.customer.address.number} —{' '}
                            {order.customer.address.neighborhood}
                          </span>
                        </p>
                      )}
                      <p className="text-sm font-black text-emerald-400">
                        Total: R$ {order.total.toFixed(2).replace('.', ',')}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Chat Modal */}
        {selectedChatOrder && (
          <OrderChatModal
            order={selectedChatOrder}
            isOpen={!!selectedChatOrder}
            onClose={() => setSelectedChatOrder(null)}
            currentUserRole="cliente"
            senderName={currentUser?.name || selectedChatOrder.customer.name || 'Cliente'}
          />
        )}
      </div>
    </div>
  );
};
