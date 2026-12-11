'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, BarChart3, IndianRupee, Package, ShoppingCart, TrendingUp, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import Link from 'next/link';
import { useAuth } from '@/lib/hooks/useAuth';
import { analyticsApi, type AnalyticsData } from '@/lib/api/analytics';

function inr(n: number) {
  return `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await analyticsApi.getAnalytics();
        if (!cancelled) setData(res.data || res);
      } catch (e: any) {
        if (!cancelled) setError(e?.response?.data?.error || e?.message || 'Could not load metrics.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const overview = data?.overview;
  const pending = data?.orders?.byStatus?.pending || 0;
  const kpis = [
    {
      icon: IndianRupee,
      label: 'Total revenue',
      value: overview ? inr(overview.totalRevenue) : '—',
      sub: data ? `${inr(data.revenue.thisMonth)} this month` : undefined,
    },
    {
      icon: ShoppingCart,
      label: 'Orders',
      value: overview ? overview.totalOrders.toLocaleString('en-IN') : '—',
      sub: data ? `${pending} pending` : undefined,
      href: '/admin/orders',
    },
    {
      icon: Package,
      label: 'Products',
      value: overview ? overview.totalProducts.toLocaleString('en-IN') : '—',
      sub: data ? `${data.products.active} active · ${data.products.lowStock} low stock` : undefined,
      href: '/admin/products',
    },
    {
      icon: Users,
      label: 'Customers',
      value: overview ? overview.totalUsers.toLocaleString('en-IN') : '—',
      sub: data ? `${data.users.thisMonth} new this month` : undefined,
      href: '/admin/users',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Admin Dashboard</h1>
        <p className="text-sm text-muted-foreground">Welcome, {user?.email} — manage catalog, orders &amp; shipments.</p>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200" role="status">
          Metrics unavailable: {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy={loading}>
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <k.icon className="h-4 w-4" />
                <span className="text-[10px] font-bold uppercase tracking-widest">{k.label}</span>
              </div>
              {loading ? (
                <div className="mt-2 h-8 w-24 rounded bg-muted animate-pulse" />
              ) : (
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums">{k.value}</p>
              )}
              {k.sub && !loading && <p className="mt-0.5 text-xs text-muted-foreground">{k.sub}</p>}
              {k.href && (
                <Link href={k.href} className="mt-1 inline-block text-xs font-medium text-primary hover:underline">
                  View →
                </Link>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {(data?.products?.lowStock || 0) > 0 && (
        <Link href="/admin/products?lowStock=true" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {data?.products.lowStock} product(s) are low on stock — review inventory.
        </Link>
      )}

      {overview && data && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <TrendingUp className="h-3.5 w-3.5" />
          Average order value {inr(overview.averageOrderValue)} · Revenue change vs last month: {data.revenue.growth > 0 ? '+' : ''}{data.revenue.growth?.toFixed(1)}%
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[
          { icon: Package, t: 'Products', d: 'Manage products', href: '/admin/products' },
          { icon: ShoppingCart, t: 'Orders', d: 'Manage orders', href: '/admin/orders' },
          { icon: Users, t: 'Users', d: 'View users', href: '/admin/users' },
          { icon: BarChart3, t: 'Analytics', d: 'View reports', href: '/admin/analytics' },
        ].map((c) => (
          <div key={c.t} className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-primary/10"><c.icon className="h-5 w-5 text-primary" /></div>
              <div><h2 className="font-semibold text-sm">{c.t}</h2><p className="text-xs text-muted-foreground">{c.d}</p></div>
            </div>
            <Link href={c.href}><Button variant="outline" size="sm" className="w-full h-8 text-xs">Open {c.t}</Button></Link>
          </div>
        ))}
      </div>
    </div>
  );
}
