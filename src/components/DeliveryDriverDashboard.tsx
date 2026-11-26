import React, { useState, useMemo } from 'react';
import { Order, OrderStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { OrderChatModal } from './OrderChatModal';
import {
  Bike,
  Wallet,
  CheckCircle2,
  BellRing,
  MapPin,
  MessageSquare,
  Navigation,
  Clock,
  TrendingUp,
  PackageCheck,
  Phone,
  CreditCard,
  Banknote,
  QrCode,
  Sparkles,
  History,
  ListChecks,
} from 'lucide-react';
import { motion } from 'motion/react';

interface DeliveryDriverDashboardProps {
  orders: Order[];
  onClaimOrder: (orderId: string, driverId: string, driverName: string, payout: number) => void;
  onUpdateOrderStatus: (
    orderId: string,
    newStatus: OrderStatus,
    options?: { senderRole?: 'lojista' | 'entregador'; senderName?: string; customMessage?: string }
  ) => void;
}

export const DeliveryDriverDashboard: React.FC<DeliveryDriverDashboardProps> = ({
  orders,
  onClaimOrder,
  onUpdateOrderStatus,
}) => {
  const { currentUser } = useAuth();
  const { getOrderMessagesCount, storeSettings } = useStore();

  const [activeTab, setActiveTab] = useState<'rotas' | 'historico'>('rotas');
  const [selectedChatOrder, setSelectedChatOrder] = useState<Order | null>(null);

  const driverId = currentUser?.id || '';
  const driverName = currentUser?.name || 'Entregador';

  // Pedidos de delivery disponíveis na fila aberta (despachados ou em preparo sem entregador ainda)
  const queueOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.customer.orderType === 'delivery' &&
          !o.driverId &&
          (o.status === 'em_entrega' || o.status === 'em_preparo')
      ),
    [orders]
  );

  // Pedidos ativos atribuídos a este entregador
  const myActiveDeliveries = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.driverId === driverId &&
          (o.status === 'em_preparo' ||
            o.status === 'em_entrega' ||
            o.status === 'entregador_chegou')
      ),
    [orders, driverId]
  );

  // Histórico de entregas concluídas por este entregador
  const myCompletedDeliveries = useMemo(
    () =>
      orders.filter((o) => o.driverId === driverId && o.status === 'entregue'),
    [orders, driverId]
  );

  // Cálculo de ganhos (100% da taxa de entrega)
  const totalEarnings = useMemo(
    () =>
      myCompletedDeliveries.reduce(
        (sum, o) => sum + (o.driverPayout ?? o.deliveryFee ?? 0),
        0
      ),
    [myCompletedDeliveries]
  );

  const todayEarnings = useMemo(() => {
    const todayStr = new Date().toDateString();
    return myCompletedDeliveries
      .filter((o) => new Date(o.deliveredAt || o.createdAt).toDateString() === todayStr)
      .reduce((sum, o) => sum + (o.driverPayout ?? o.deliveryFee ?? 0), 0);
  }, [myCompletedDeliveries]);

  const pendingRouteEarnings = useMemo(
    () =>
      myActiveDeliveries.reduce(
        (sum, o) => sum + (o.driverPayout ?? o.deliveryFee ?? 0),
        0
      ),
    [myActiveDeliveries]
  );

  const openGoogleMaps = (order: Order) => {
    const addr = order.customer.address;
    if (!addr) return;
    const query = encodeURIComponent(
      `${addr.street}, ${addr.number} - ${addr.neighborhood}`
    );
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  };

  const getPaymentBadge = (order: Order) => {
    switch (order.paymentMethod) {
      case 'pix':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <QrCode className="w-3 h-3" /> PIX (Já Pago / Conferir)
          </span>
        );
      case 'cartao_credito':
      case 'cartao_debito':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
            <CreditCard className="w-3 h-3" /> Levar Maquininha (R${' '}
            {order.total.toFixed(2).replace('.', ',')})
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
            <Banknote className="w-3 h-3" /> Dinheiro: R${' '}
            {order.total.toFixed(2).replace('.', ',')}
            {order.changeFor ? ` (Troco p/ R$ ${order.changeFor})` : ''}
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Cabeçalho do Entregador */}
        <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-purple-950/60 via-zinc-900 to-amber-950/30 border border-purple-500/30 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-black flex items-center justify-center shadow-lg shrink-0">
              <Bike className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  Painel do Entregador
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ● ONLINE
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Olá, <strong className="text-white">{driverName}</strong> · {storeSettings.storeName} · Você recebe 100% da taxa de cada entrega!
              </p>
            </div>
          </div>

          {/* Abas */}
          <div className="flex items-center gap-1.5 p-1 bg-zinc-950/90 rounded-2xl border border-zinc-800 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('rotas')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                activeTab === 'rotas'
                  ? 'bg-amber-400 text-black shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Entregas ({myActiveDeliveries.length + queueOrders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('historico')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
                activeTab === 'historico'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Histórico ({myCompletedDeliveries.length})</span>
            </button>
          </div>
        </div>

        {/* Dashboard de Ganhos */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 sm:p-5 rounded-3xl bg-zinc-900/90 border border-emerald-500/25 space-y-1">
            <div className="flex items-center justify-between text-emerald-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">Ganhos Hoje</span>
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              R$ {todayEarnings.toFixed(2).replace('.', ',')}
            </div>
            <span className="text-[10px] text-zinc-400 block">100% da taxa de entrega</span>
          </div>

          <div className="p-4 sm:p-5 rounded-3xl bg-zinc-900/90 border border-purple-500/25 space-y-1">
            <div className="flex items-center justify-between text-purple-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">Total Acumulado</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              R$ {totalEarnings.toFixed(2).replace('.', ',')}
            </div>
            <span className="text-[10px] text-zinc-400 block">Gravado no seu perfil</span>
          </div>

          <div className="p-4 sm:p-5 rounded-3xl bg-zinc-900/90 border border-amber-500/25 space-y-1">
            <div className="flex items-center justify-between text-amber-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">Em Rota Agora</span>
              <Bike className="w-4 h-4" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
              {myActiveDeliveries.length}
            </div>
            <span className="text-[10px] text-zinc-400 block">
              + R$ {pendingRouteEarnings.toFixed(2).replace('.', ',')} a receber
            </span>
          </div>

          <div className="p-4 sm:p-5 rounded-3xl bg-zinc-900/90 border border-zinc-800 space-y-1">
            <div className="flex items-center justify-between text-zinc-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">Concluídas</span>
              <PackageCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {myCompletedDeliveries.length}
            </div>
            <span className="text-[10px] text-zinc-400 block">Entregas finalizadas</span>
          </div>
        </div>

        {/* ABA 1: MINHAS ENTREGAS ATIVAS + FILA DISPONÍVEL */}
        {activeTab === 'rotas' && (
          <div className="space-y-6">
            {/* SEÇÃO A: MINHAS ENTREGAS EM ANDAMENTO */}
            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <Bike className="w-4 h-4" />
                <span>Minhas Entregas em Andamento ({myActiveDeliveries.length})</span>
              </h2>

              {myActiveDeliveries.length === 0 ? (
                <div className="p-6 rounded-3xl bg-zinc-900/50 border border-zinc-800 text-center text-xs text-zinc-500">
                  Você não tem nenhuma entrega em rota no momento. Aceite uma entrega disponível na fila abaixo ou aguarde o lojista enviar uma corrida!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myActiveDeliveries.map((ord) => {
                    const payout = ord.driverPayout ?? ord.deliveryFee ?? 0;
                    const msgCount = getOrderMessagesCount(ord.id);
                    const isArrived = ord.status === 'entregador_chegou';

                    return (
                      <motion.div
                        key={ord.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`p-5 rounded-3xl bg-zinc-900 border space-y-4 shadow-xl ${
                          isArrived
                            ? 'border-amber-400 ring-2 ring-amber-400/30'
                            : 'border-purple-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-purple-300">{ord.code}</span>
                            {isArrived ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-black animate-pulse">
                                🔔 CLIENTE AVISADO
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                🛵 EM ROTA
                              </span>
                            )}
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-black">
                            Ganho: R$ {payout.toFixed(2).replace('.', ',')}
                          </span>
                        </div>

                        {/* Dados do Cliente e Endereço */}
                        <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-black text-white text-sm">{ord.customer.name}</span>
                            {ord.customer.phone && (
                              <a
                                href={`tel:${ord.customer.phone.replace(/\D/g, '')}`}
                                className="text-emerald-400 hover:underline flex items-center gap-1 font-bold"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>{ord.customer.phone}</span>
                              </a>
                            )}
                          </div>

                          {ord.customer.address && (
                            <div className="text-zinc-300 space-y-0.5">
                              <p className="flex items-start gap-1.5 font-semibold">
                                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                <span>
                                  {ord.customer.address.street}, {ord.customer.address.number} —{' '}
                                  <strong>{ord.customer.address.neighborhood}</strong>
                                </span>
                              </p>
                              {ord.customer.address.reference && (
                                <p className="text-[11px] text-zinc-400 pl-5">
                                  Ref: {ord.customer.address.reference}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                            {getPaymentBadge(ord)}
                            {ord.customer.address && (
                              <button
                                type="button"
                                onClick={() => openGoogleMaps(ord)}
                                className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                              >
                                <Navigation className="w-3 h-3" />
                                <span>Abrir Mapa</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Itens */}
                        <div className="text-[11px] text-zinc-400 space-y-0.5">
                          {ord.items.map((it, idx) => (
                            <div key={idx}>
                              • <strong className="text-zinc-200">{it.quantity}x Copo {it.size.volume}</strong>
                            </div>
                          ))}
                        </div>

                        {/* Botões de Ação do Entregador */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedChatOrder(ord)}
                            className="relative py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-purple-300 hover:text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer border border-zinc-700"
                          >
                            <MessageSquare className="w-4 h-4" />
                            <span>Chat com Cliente</span>
                            {msgCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-pink-500 text-white">
                                {msgCount}
                              </span>
                            )}
                          </button>

                          {!isArrived ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOrderStatus(ord.id, 'entregador_chegou', {
                                  senderRole: 'entregador',
                                  senderName: `${driverName} (Entregador)`,
                                  customMessage: `🔔 Olá! Sou ${driverName}, seu entregador. Acabei de chegar no endereço com o seu pedido ${ord.code}!`,
                                })
                              }
                              className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-amber-500/20"
                            >
                              <BellRing className="w-4 h-4" />
                              <span>Cheguei! Avisar Cliente</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOrderStatus(ord.id, 'entregue', {
                                  senderRole: 'entregador',
                                  senderName: `${driverName} (Entregador)`,
                                  customMessage: `✅ Pedido ${ord.code} entregue por ${driverName}! Bom apetite!`,
                                })
                              }
                              className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Confirmar Entrega</span>
                            </button>
                          )}
                        </div>

                        {!isArrived && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateOrderStatus(ord.id, 'entregue', {
                                senderRole: 'entregador',
                                senderName: `${driverName} (Entregador)`,
                                customMessage: `✅ Pedido ${ord.code} entregue por ${driverName}! Bom apetite!`,
                              })
                            }
                            className="w-full py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Finalizar Entrega Direto</span>
                          </button>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SEÇÃO B: FILA ABERTA DE ENTREGAS DISPONÍVEIS */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black uppercase tracking-wider text-purple-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Fila Aberta — Entregas Disponíveis ({queueOrders.length})</span>
                </h2>
                <span className="text-[11px] text-zinc-500">
                  Quem aceitar primeiro assume a corrida
                </span>
              </div>

              {queueOrders.length === 0 ? (
                <div className="p-6 rounded-3xl bg-zinc-900/40 border border-zinc-800/80 text-center text-xs text-zinc-500">
                  Nenhuma entrega aguardando na fila neste momento. A tela atualiza automaticamente a cada 5 segundos.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {queueOrders.map((ord) => {
                    const payout = ord.deliveryFee || 0;
                    return (
                      <div
                        key={ord.id}
                        className="p-4 rounded-3xl bg-zinc-900/80 border border-zinc-800 hover:border-amber-400/50 transition space-y-3 shadow-lg"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-xs font-black text-amber-300">{ord.code}</span>
                            <h4 className="text-sm font-bold text-white">{ord.customer.name}</h4>
                          </div>
                          <span className="px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-black">
                            + R$ {payout.toFixed(2).replace('.', ',')}
                          </span>
                        </div>

                        {ord.customer.address && (
                          <p className="text-xs text-zinc-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                            <span>
                              <strong>{ord.customer.address.neighborhood}</strong> —{' '}
                              {ord.customer.address.street}, {ord.customer.address.number}
                            </span>
                          </p>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                          <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(ord.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>

                          <button
                            type="button"
                            onClick={() => onClaimOrder(ord.id, driverId, driverName, payout)}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-black font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-lg"
                          >
                            <Bike className="w-4 h-4" />
                            <span>Aceitar Entrega</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 2: HISTÓRICO E EXTRATO DE GANHOS */}
        {activeTab === 'historico' && (
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  Extrato Completo de Entregas Concluídas
                </h3>
                <p className="text-xs text-zinc-400">
                  Todas as corridas realizadas ficam registradas no seu perfil no banco de dados.
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-black">
                Total: R$ {totalEarnings.toFixed(2).replace('.', ',')}
              </span>
            </div>

            {myCompletedDeliveries.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-500">
                Você ainda não finalizou nenhuma entrega. Assim que concluir uma corrida, ela aparecerá aqui com o valor ganho.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 uppercase font-semibold">
                    <tr>
                      <th className="py-3.5 px-4">Pedido</th>
                      <th className="py-3.5 px-4">Data / Hora</th>
                      <th className="py-3.5 px-4">Cliente</th>
                      <th className="py-3.5 px-4">Bairro</th>
                      <th className="py-3.5 px-4 text-right">Seu Ganho</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {myCompletedDeliveries.map((ord) => {
                      const payout = ord.driverPayout ?? ord.deliveryFee ?? 0;
                      return (
                        <tr key={ord.id} className="hover:bg-zinc-800/30 transition-colors">
                          <td className="py-3 px-4 font-bold text-purple-300">{ord.code}</td>
                          <td className="py-3 px-4 text-zinc-400">
                            {new Date(ord.deliveredAt || ord.createdAt).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-4 font-semibold text-white">
                            {ord.customer.name}
                          </td>
                          <td className="py-3 px-4 text-zinc-300">
                            {ord.customer.address?.neighborhood || 'Delivery'}
                          </td>
                          <td className="py-3 px-4 text-right font-black text-emerald-400 tabular-nums">
                            + R$ {payout.toFixed(2).replace('.', ',')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Chat do Entregador com o Cliente */}
        {selectedChatOrder && (
          <OrderChatModal
            order={selectedChatOrder}
            isOpen={!!selectedChatOrder}
            onClose={() => setSelectedChatOrder(null)}
            currentUserRole="entregador"
            senderName={`${driverName} (Entregador)`}
          />
        )}
      </div>
    </div>
  );
};
