import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  MailOpen,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, TableSkeleton } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { QuickModal } from '../../components/ui/QuickModal';
import { downloadCsvFile, fmtDateOnly } from '../../lib/utils';
import { motion } from 'framer-motion';
import { Item, NumberTicker, Stagger, rowVariants } from '../../motion';

const STATUS_TONE: Record<string, 'emerald' | 'blue' | 'amber' | 'neutral' | 'indigo'> = {
  Active: 'emerald',
  Scheduled: 'blue',
  Paused: 'amber',
  Draft: 'neutral',
  Completed: 'indigo',
};

const CHANNEL_TONE: Record<string, 'blue' | 'teal' | 'emerald' | 'indigo'> = {
  SMS: 'blue',
  Email: 'indigo',
  WhatsApp: 'emerald',
  Push: 'teal',
};

const LEAD_TONE: Record<string, 'blue' | 'amber' | 'indigo' | 'emerald' | 'neutral'> = {
  New: 'blue',
  Contacted: 'amber',
  Qualified: 'indigo',
  Enrolled: 'emerald',
  Closed: 'neutral',
};

const CATEGORIES = [
  'Annual Checkup Reminders',
  'Chronic Care Follow-ups',
  'Preventive Screening',
  'Vaccination Drives',
] as const;

export function CrmPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'campaigns' | 'leads'>('campaigns');
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [newOpen, setNewOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    category: 'Vaccination Drives',
    channel: 'WhatsApp / SMS',
    segmentName: 'Adults 35+ · Active OPD',
    segmentSize: '1200',
    status: 'Scheduled',
    scheduledDate: '2027-01-10',
  });

  const { data, isLoading, isError, refetch } = useQuery<any>({
    queryKey: ['enterprise', 'crm'],
    queryFn: () => apiFetch('/enterprise/crm'),
  });

  const campaigns: any[] = data?.campaigns ?? [];
  const leads: any[] = data?.leads ?? [];
  const chartData: any[] = data?.chartData ?? [];
  const summary = data?.summary ?? {};

  const invalidate = () => qc.invalidateQueries({ queryKey: ['enterprise', 'crm'] });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/enterprise/crm/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        segmentSize: Number(form.segmentSize || 500),
      }),
    }),
    onSuccess: () => {
      invalidate();
      setNewOpen(false);
      setForm({
        name: '',
        category: 'Vaccination Drives',
        channel: 'WhatsApp / SMS',
        segmentName: 'Adults 35+ · Active OPD',
        segmentSize: '1200',
        status: 'Scheduled',
        scheduledDate: '2027-01-10',
      });
      toast.success('Outreach campaign created.');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to create campaign'),
  });

  const campStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/enterprise/crm/campaigns/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      invalidate();
      toast.success('Campaign status updated.');
    },
    onError: (e: any) => toast.error(e?.message || 'Unable to update campaign'),
  });

  const leadStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/enterprise/crm/leads/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      invalidate();
      toast.success('Lead status updated.');
    },
    onError: (e: any) => toast.error(e?.message || 'Unable to update lead'),
  });

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (channelFilter !== 'ALL' && !(c.channels ?? []).includes(channelFilter)) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return [c.campaignCode, c.name, c.category, c.segmentName, c.owner, c.channelLabel]
        .filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [campaigns, search, channelFilter, statusFilter]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (!q) return true;
      return [l.leadCode, l.name, l.phone, l.source, l.interest, l.campaignName, l.assignedTo]
        .filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [leads, search, statusFilter]);

  const handleExport = () => {
    downloadCsvFile(
      'crm-campaigns.csv',
      ['Ref', 'Campaign', 'Category', 'Channels', 'Audience Segment', 'Segment Size', 'Delivery %', 'Open %', 'Conversion %', 'Status'],
      filteredCampaigns.map((c) => [
        c.campaignCode,
        c.name,
        c.category,
        c.channelLabel,
        c.segmentName,
        c.segmentSize,
        c.deliveryRate,
        c.openRate,
        c.conversionRate,
        c.status,
      ]),
    );
  };

  return (
    <Stagger className="space-y-5">
      <Item>
      <PageHeader
        eyebrow="Patient Outreach"
        title="CRM & Outreach Campaigns"
        subtitle="Patient outreach for vaccination drives, annual checkup reminders, and chronic care follow-ups across SMS, Email, WhatsApp, and Push."
        actions={
          <>
            <Button variant="secondary" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button variant="secondary" onClick={handleExport}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4" /> New Campaign
            </Button>
          </>
        }
      />
      </Item>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <Item>
        <KpiCard
          title="Active Campaigns"
          value={<><NumberTicker value={Number(summary.activeCampaigns ?? 0)} />/<NumberTicker value={Number(summary.totalCampaigns ?? 0)} /></>}
          icon={Megaphone}
          tone="aqua"
          subtitle={`${summary.qualifiedLeads ?? 0} qualified ${summary.qualifiedLeads === 1 ? 'lead' : 'leads'}`}
          onClick={() => setTab('campaigns')}
          loading={isLoading}
        />
        </Item>
        <Item>
        <KpiCard
          title="Est. Audience Reach"
          value={<NumberTicker value={Number(summary.totalReach ?? 0)} />}
          icon={Users}
          tone="sky"
          subtitle={`Simulated estimate${summary.totalPatientsCount != null ? ` (${summary.totalPatientsCount} registered)` : ''}`}
          loading={isLoading}
        />
        </Item>
        <Item>
        <KpiCard
          title="Avg Delivery Rate"
          value={<NumberTicker value={Number(summary.avgDeliveryRate ?? 0)} suffix="%" />}
          icon={Send}
          tone="lime"
          subtitle="Launched campaigns"
          progress={summary.avgDeliveryRate ?? 0}
          loading={isLoading}
        />
        </Item>
        <Item>
        <KpiCard
          title="Avg Open Rate"
          value={<NumberTicker value={Number(summary.avgOpenRate ?? 0)} suffix="%" />}
          icon={MailOpen}
          tone="sky"
          subtitle="Read / engaged"
          progress={summary.avgOpenRate ?? 0}
          loading={isLoading}
        />
        </Item>
        <Item>
        <KpiCard
          title="Conversions"
          value={<NumberTicker value={Number(summary.totalConversions ?? 0)} />}
          icon={TrendingUp}
          tone="butter"
          subtitle={`${summary.avgConversionRate ?? 0}% avg rate`}
          onClick={() => setTab('leads')}
          loading={isLoading}
        />
        </Item>
      </div>

      {/* Funnel Chart */}
      {!isLoading && !isError && chartData.length > 0 && (
        <Item>
        <Card className="p-5">
          <div className="mb-3">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">Campaign Engagement Rates (%)</h2>
            <p className="text-xs text-slate-500">Delivery, open, and booking conversion performance across outreach programs.</p>
          </div>
          <div className="h-56 min-w-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 16, left: -16, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tickFormatter={(val: string) => (val && val.length > 20 ? `${val.slice(0, 18)}…` : val)}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  labelFormatter={(label) => String(label)}
                  contentStyle={{ fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="delivery" name="Delivery %" fill="#4f46e5" radius={[4, 4, 0, 0]} animationDuration={900} animationEasing="ease-out" />
                <Bar dataKey="open" name="Open %" fill="#0284c7" radius={[4, 4, 0, 0]} animationDuration={900} animationBegin={60} animationEasing="ease-out" />
                <Bar dataKey="conversion" name="Conversion %" fill="#059669" radius={[4, 4, 0, 0]} animationDuration={900} animationBegin={120} animationEasing="ease-out" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        </Item>
      )}

      {/* Tabs & Filters */}
      <Item>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex max-w-full overflow-x-auto hms-scroll items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => { setTab('campaigns'); setStatusFilter('ALL'); }}
            className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'campaigns' ? 'text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab === 'campaigns' && <motion.span layoutId="crm-tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-md bg-white dark:bg-[#0F172A] shadow-xs" />}
            <span className="relative z-10">Campaigns ({campaigns.length})</span>
          </button>
          <button
            type="button"
            onClick={() => { setTab('leads'); setStatusFilter('ALL'); }}
            className={`relative px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'leads' ? 'text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab === 'leads' && <motion.span layoutId="crm-tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-md bg-white dark:bg-[#0F172A] shadow-xs" />}
            <span className="relative z-10">Inquiry Leads ({leads.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-52">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'campaigns' ? 'Search campaign, segment...' : 'Search lead, interest...'}
              className="pl-8 py-1.5 text-xs"
            />
          </div>
          {tab === 'campaigns' && (
            <Select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} className="w-full sm:w-36 py-1.5 text-xs">
              <option value="ALL">All Channels</option>
              <option value="Email">Email</option>
              <option value="Push">Push</option>
              <option value="SMS">SMS</option>
              <option value="WhatsApp">WhatsApp</option>
            </Select>
          )}
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full sm:w-32 py-1.5 text-xs">
            <option value="ALL">All Statuses</option>
            {tab === 'campaigns' ? (
              <>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
                <option value="Draft">Draft</option>
                <option value="Paused">Paused</option>
                <option value="Scheduled">Scheduled</option>
              </>
            ) : (
              <>
                <option value="Closed">Closed</option>
                <option value="Contacted">Contacted</option>
                <option value="Enrolled">Enrolled</option>
                <option value="New">New</option>
                <option value="Qualified">Qualified</option>
              </>
            )}
          </Select>
        </div>
      </div>
      </Item>

      <Item>
      {isError ? (
        <ErrorState message="Unable to load CRM & campaigns data." onRetry={() => refetch()} />
      ) : isLoading ? (
        <Card className="overflow-hidden"><TableSkeleton rows={5} cols={5} /></Card>
      ) : tab === 'campaigns' ? (
        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] text-slate-500 whitespace-nowrap">
                <tr>
                  <th className="px-3.5 py-2.5 text-left font-medium">Campaign</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Channels</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Audience Segment</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Delivery</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Open</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Conv.</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Status</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={8}><EmptyState title="No campaigns match your filters." /></td>
                  </tr>
                ) : filteredCampaigns.map((c, idx) => (
                  <motion.tr key={c.id} variants={rowVariants} initial="hidden" animate="show" custom={idx} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/50">
                    <td className="px-3.5 py-2.5 max-w-[230px]">
                      <div className="flex items-start gap-2">
                        <Megaphone className="h-3.5 w-3.5 text-indigo-500 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{c.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">{c.category}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {(c.channels ?? []).map((ch: string) => (
                          <Badge key={ch} tone={CHANNEL_TONE[ch] ?? 'blue'}>{ch}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[175px]">
                      <p className="text-slate-800 dark:text-slate-200 truncate">{c.segmentName}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">{c.segmentSize.toLocaleString()} patients · {fmtDateOnly(c.scheduledDate)}</p>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap tabular-nums font-medium text-slate-800 dark:text-slate-200">
                      {c.deliveryRate > 0 ? `${c.deliveryRate}%` : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap tabular-nums font-medium text-blue-600">
                      {c.openRate > 0 ? `${c.openRate}%` : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap tabular-nums font-semibold text-emerald-600">
                      {c.conversionRate > 0 ? `${c.conversionRate}%` : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <Badge tone={STATUS_TONE[c.status] ?? 'neutral'}>{c.status}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <Select
                        value={c.status}
                        disabled={campStatusMut.isPending}
                        onChange={(e) => campStatusMut.mutate({ id: c.id, status: e.target.value })}
                        className="w-28 py-1 text-xs ml-auto"
                      >
                        <option value="Active">Active</option>
                        <option value="Completed">Completed</option>
                        <option value="Draft">Draft</option>
                        <option value="Paused">Paused</option>
                        <option value="Scheduled">Scheduled</option>
                      </Select>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] text-slate-500 whitespace-nowrap">
                <tr>
                  <th className="px-3.5 py-2.5 text-left font-medium">Lead</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Interest / Campaign</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Source</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Owner</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Status</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={6}><EmptyState title="No inquiry leads match your filters." /></td>
                  </tr>
                ) : filteredLeads.map((l, idx) => (
                  <motion.tr key={l.id} variants={rowVariants} initial="hidden" animate="show" custom={idx} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/50">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{l.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">{l.phone}</p>
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[230px]">
                      <p className="text-slate-800 dark:text-slate-200 truncate">{l.interest}</p>
                      <p className="text-[11px] text-slate-500 truncate">{l.campaignName}</p>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <Badge tone="neutral">{l.source}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300">{l.assignedTo}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <Badge tone={LEAD_TONE[l.status] ?? 'blue'}>{l.status}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <Select
                        value={l.status}
                        disabled={leadStatusMut.isPending}
                        onChange={(e) => leadStatusMut.mutate({ id: l.id, status: e.target.value })}
                        className="w-28 py-1 text-xs ml-auto"
                      >
                        <option value="Closed">Closed</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Enrolled">Enrolled</option>
                        <option value="New">New</option>
                        <option value="Qualified">Qualified</option>
                      </Select>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      </Item>

      {/* New Campaign Modal */}
      {newOpen && (
        <QuickModal title="Launch Outreach Campaign" onClose={() => setNewOpen(false)} size="md">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Campaign Name</label>
              <Input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g., Spring Pediatric Vaccination Drive" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Category</label>
                <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Channels</label>
                <Select value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))}>
                  <option value="Email / Push">Email &amp; Push</option>
                  <option value="SMS / Email">SMS &amp; Email</option>
                  <option value="SMS">SMS Only</option>
                  <option value="WhatsApp / SMS">WhatsApp &amp; SMS</option>
                  <option value="WhatsApp / Email / Push">WhatsApp, Email &amp; Push</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Audience Segment</label>
                <Input value={form.segmentName} onChange={(e) => setForm((f) => ({ ...f, segmentName: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Segment Size</label>
                <Input type="number" min="1" value={form.segmentSize} onChange={(e) => setForm((f) => ({ ...f, segmentSize: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Initial Status</label>
                <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Scheduled">Scheduled</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Launch Date</label>
                <Input type="date" value={form.scheduledDate} onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMut.isPending}>{createMut.isPending ? 'Saving...' : 'Create Campaign'}</Button>
            </div>
          </form>
        </QuickModal>
      )}
    </Stagger>
  );
}
