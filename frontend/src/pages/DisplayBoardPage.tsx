import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { io, type Socket } from 'socket.io-client';
import axios from 'axios';

interface DisplayOrder {
  id: string;
  orderNumber: string;
  status: 'IN_KITCHEN' | 'READY';
  type: string;
  table: { code: string } | null;
}

async function fetchOrders(branchId: string): Promise<DisplayOrder[]> {
  const res = await axios.get<DisplayOrder[]>(`/api/display/orders?branchId=${branchId}`);
  return res.data;
}

export default function DisplayBoardPage() {
  const [searchParams] = useSearchParams();
  const branchId = searchParams.get('branchId') ?? '';
  const [orders, setOrders] = useState<DisplayOrder[]>([]);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString());
  const socketRef = useRef<Socket | null>(null);

  const load = () => {
    if (!branchId) return;
    fetchOrders(branchId).then(setOrders).catch(console.error);
  };

  useEffect(() => {
    load();
    const pollTimer = setInterval(load, 15000);
    const clockTimer = setInterval(() => setClock(new Date().toLocaleTimeString()), 1000);

    // Connect to the POS socket as an unauthenticated observer.
    // The auth middleware rejects invalid tokens so socket events won't arrive,
    // but the 15s poll keeps the board current regardless.
    const socket = io('/pos', { auth: { token: '__display__' } });
    socketRef.current = socket;
    socket.on('order.status.updated', load);
    socket.on('order.ready', load);

    return () => {
      clearInterval(pollTimer);
      clearInterval(clockTimer);
      socket.disconnect();
      socketRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  const preparing = orders.filter((o) => o.status === 'IN_KITCHEN');
  const ready = orders.filter((o) => o.status === 'READY');

  function orderLabel(o: DisplayOrder) {
    const suffix = o.table ? ` · ${o.table.code}` : o.type === 'TAKEAWAY' ? ' · Takeaway' : '';
    return `#${o.orderNumber}${suffix}`;
  }

  if (!branchId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-950 text-white">
        <p className="text-xl text-neutral-400">
          Add <code className="mx-1 rounded bg-neutral-800 px-2 py-0.5 text-sm">?branchId=…</code> to the URL to show this branch&apos;s orders.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-neutral-950 font-sans text-white select-none">
      <header className="flex items-center justify-between border-b border-neutral-800 px-8 py-4">
        <h1 className="text-2xl font-bold tracking-widest uppercase text-red-500">KFC · Order Status</h1>
        <p className="font-mono text-lg text-neutral-400">{clock}</p>
      </header>

      <div className="grid flex-1 grid-cols-2 divide-x divide-neutral-800">
        {/* Preparing column */}
        <section className="flex flex-col">
          <div className="border-b border-neutral-800 bg-neutral-900 px-8 py-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neutral-400">Preparing</p>
            <p className="mt-1 text-5xl font-extrabold text-amber-400">{preparing.length}</p>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            {preparing.length === 0 ? (
              <p className="mt-20 text-center text-lg text-neutral-600">— All clear —</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {preparing.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-center rounded-xl border-2 border-amber-500/40 bg-amber-500/10 px-4 py-8 text-2xl font-bold text-amber-300"
                  >
                    {orderLabel(o)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Ready column */}
        <section className="flex flex-col">
          <div className="border-b border-neutral-800 bg-neutral-900 px-8 py-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-neutral-400">Ready for Pickup</p>
            <p className="mt-1 text-5xl font-extrabold text-emerald-400">{ready.length}</p>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            {ready.length === 0 ? (
              <p className="mt-20 text-center text-lg text-neutral-600">— None ready yet —</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {ready.map((o) => (
                  <div
                    key={o.id}
                    className="flex animate-pulse items-center justify-center rounded-xl border-2 border-emerald-500/60 bg-emerald-500/15 px-4 py-8 text-2xl font-bold text-emerald-300"
                  >
                    {orderLabel(o)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
