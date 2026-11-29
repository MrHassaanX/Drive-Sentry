import { useCallback, useState } from 'react';
import { Alert, Platform, Text } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AppButton, Card, ChoiceField, InlineMessage, LoadingState, Screen, TextField } from '../../components/ui';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';
import { ActionPair, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotSheet, PilotText, SectionTitle } from '../../components/pilot';
import { DateField } from '../../components/DateField';
import { AnimatedValue } from '../../components/motion';
import { SpendingBreakdown, Trends } from '../../components/Charts';
import { useAppTheme } from '../../hooks/useAppTheme';
import { formatRupees } from '../fuel/formatters';
import { readOwnership, removeExpense, saveExpense } from './expenseRepository';
import { expenseCategories, spendingRows, summarize, type Expense } from './spending';
import { localDate } from './dates';
import { csvReport, pdfReport } from './report';
import { createReport, openPdf, shareReport } from './exports';
import { androidOwnershipPdf } from './androidPdf';

const newExpense = () => ({ date: localDate(), category: expenseCategories[0], amount: '', vendor: '', notes: '' });

export default function OwnershipScreen() {
  const db = useSQLiteContext();
  const { vehicle, report } = useLocalSearchParams<{ vehicle?: string; report?: string }>();
  const { vehicles, selectedVehicle } = useSelectedVehicle();
  const selected = vehicle ? vehicles.find(v => String(v.id) === vehicle) : selectedVehicle;
  const vehicleId = selected?.id;
  const { colors } = useAppTheme();
  const [loaded, setLoaded] = useState<{ id: number; data: Awaited<ReturnType<typeof readOwnership>> }>();
  const [editor, setEditor] = useState<{ id?: number; draft: ReturnType<typeof newExpense> }>();
  const [period, setPeriod] = useState('month');
  const [customFrom, setFrom] = useState('');
  const [customTo, setTo] = useState('');
  const [showReport, setShowReport] = useState(report === '1');
  const [showVehicle, setShowVehicle] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const today = localDate();
  const from = period === 'month' ? today.slice(0, 7) + '-01' : period === 'year' ? today.slice(0, 4) + '-01-01' : period === 'custom' ? customFrom : '';
  const to = period === 'custom' ? customTo : period === 'all' ? '' : today;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const data = loaded?.id === vehicleId ? loaded?.data : undefined;

  const refresh = useCallback(async () => {
    if (vehicleId !== undefined) setLoaded({ id: vehicleId, data: await readOwnership(db, vehicleId) });
  }, [db, vehicleId]);
  useFocusEffect(useCallback(() => {
    setEditor(undefined);
    void refresh().catch(() => setError('Could not load ownership records.'));
  }, [refresh]));

  const rows = data ? spendingRows(data.fuel, data.service, data.expenses) : [];
  const chartSummary = data ? summarize(rows, data.fuel) : undefined;
  let summary: ReturnType<typeof summarize> | undefined;
  if (data) {
    try { summary = summarize(rows, data.fuel, from, to); }
    catch { /* Keep editable date inputs visible. */ }
  }

  function edit(item?: Expense) {
    setError('');
    setEditor(item ? { id: item.id, draft: { date: item.spent_on, category: item.category,
      amount: (item.cost_paise / 100).toFixed(2), vendor: item.vendor, notes: item.notes } } : { draft: newExpense() });
  }
  async function perform(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await run(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The operation could not be completed.'); }
    finally { setBusy(false); }
  }
  function exportReport(format: 'pdf' | 'csv', preview = false) {
    if (!selected || !data || !summary) return;
    void perform(async () => {
      let content: string | Uint8Array;
      if (format === 'csv') content = csvReport(selected, rows, from, to);
      else if (Platform.OS === 'android') content = await androidOwnershipPdf(selected, rows, data.fuel, from, to);
      else content = pdfReport(selected, rows, data.fuel, from, to);
      const file = await createReport(content, format);
      if (preview) await openPdf(file);
      else await shareReport(file, format === 'pdf' ? 'application/pdf' : 'text/csv');
      setNotice('Report generated for ' + selected.name + '.');
    });
  }
  const field = (key: keyof ReturnType<typeof newExpense>, value: string) =>
    setEditor(current => current && { ...current, draft: { ...current.draft, [key]: value } });
  return <Screen footer={selected && data && !editor ? <AppButton label="Add expense" disabled={busy} onPress={() => edit()} /> : undefined}>
    <PilotHeader title="Ownership costs" subtitle={selected?.name}
      onBack={() => router.canGoBack() ? router.back() : router.replace('/')}
      action={selected && <PilotIconButton label="Export report" icon="download" onPress={() => setShowReport(true)} />} />
    {error && !editor && <InlineMessage tone="error">{error}</InlineMessage>}
    {notice && <InlineMessage>{notice}</InlineMessage>}
    {!selected ? <AppButton label="Open Garage" onPress={() => router.navigate('/(tabs)/vehicles')} /> :
      !data ? <LoadingState label="Loading ownership records…" /> : <>
      <PilotPanel style={{ padding: 0 }}>
        <PilotRow icon="vehicle" title={selected.name} detail="Recorded expenses for this vehicle" onPress={() => setShowVehicle(true)} />
      </PilotPanel>
      <ChoiceField label="Reporting period" value={period} options={[
        { value: 'month', label: 'This month' }, { value: 'year', label: 'This year' },
        { value: 'all', label: 'All time' }, { value: 'custom', label: 'Custom' },
      ]} onChange={setPeriod} />
      {period === 'custom' && <PilotPanel>
        <DateField label="From (YYYY-MM-DD, optional)" value={customFrom} onChangeText={setFrom} />
        <DateField label="Through (YYYY-MM-DD, optional)" value={customTo} onChangeText={setTo} />
      </PilotPanel>}
      {!summary ? <InlineMessage tone="error">Check the reporting dates.</InlineMessage> : <>
        <PilotPanel style={{ backgroundColor: colors.hero, borderColor: colors.heroBorder }}>
          <PilotText kind="eyebrow" tone="heroMuted">Total recorded spending</PilotText>
          <AnimatedValue value={summary.total} format={formatRupees} style={{ color: colors.heroText, fontSize: 36, fontWeight: '800' }} />
          <PilotText tone="heroMuted">{summary.paid.length === 0 ? 'No spending records for this period.' : summary.paid.length + ' recorded entries'}</PilotText>
        </PilotPanel>
        <SectionTitle title="Spending breakdown" />
        <PilotPanel><SpendingBreakdown values={summary.totals.map(([label, value]) => ({ label, value }))} format={formatRupees} /></PilotPanel>
        <SectionTitle title="Recent monthly spending" />
        <PilotPanel><Trends label="Recorded monthly spending" format={formatRupees} values={[...(chartSummary?.month ?? [])].slice(-6).map(([label, value]) => ({
          label, value, shortLabel: new Date(label + '-01T12:00:00').toLocaleDateString('en-IN', { month: 'short' }),
        }))} /></PilotPanel>
        {summary.paid.length > 0 && <>
          <SectionTitle title="Recent transactions" />
          <PilotPanel>
            {summary.paid.slice(-5).reverse().map((item, index) => <Text key={item.date + '-' + index} style={{ color: colors.text }}>
              {item.category} · {formatRupees(item.paise)} · {item.date}
            </Text>)}
          </PilotPanel>
        </>}
        <SectionTitle title="Cost details" action={showDetail ? 'Hide' : 'Show'} onPress={() => setShowDetail(value => !value)} />
        {showDetail && <PilotPanel>
          <PilotText>This month {formatRupees(summary.currentMonth)} · This year {formatRupees(summary.currentYear)}</PilotText>
          <PilotText>All time {formatRupees(summary.allTime)}</PilotText>
          {summary.average !== null && <PilotText>Average per month with records {formatRupees(Math.round(summary.average))}</PilotText>}
          {summary.fuelCost !== null && <PilotText>Recorded fuel cost {formatRupees(Math.round(summary.fuelCost))}/km over valid full-tank intervals</PilotText>}
          {summary.ownership !== null && <PilotText>Estimated ownership cost {formatRupees(Math.round(summary.ownership))}/km for the latest valid full-tank interval</PilotText>}
          {summary.yearComparison && <PilotText>{summary.yearComparison.latest} · {formatRupees(summary.yearComparison.current)} / {summary.yearComparison.latest - 1} · {formatRupees(summary.yearComparison.previous)}</PilotText>}
          {summary.category.size > 0 && <SpendingBreakdown values={[...summary.category].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))} format={formatRupees} />}
          <PilotText kind="caption" tone="muted">Planned services and trip estimates are excluded from recorded spending.</PilotText>
        </PilotPanel>}
      </>}
      <SectionTitle title="Additional expenses" />
      {!data.expenses.length && <InlineMessage>No additional expenses for this vehicle.</InlineMessage>}
      {data.expenses.map(item => <Card key={item.id}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{item.category} · {formatRupees(item.cost_paise)}</Text>
        <Text style={{ color: colors.muted }}>{item.spent_on}{item.vendor ? ' · ' + item.vendor : ''}</Text>
        {item.notes ? <Text style={{ color: colors.text }}>{item.notes}</Text> : null}
        <ActionPair>
          <AppButton label="Edit expense" variant="ghost" disabled={busy} onPress={() => edit(item)} />
          <AppButton label="Delete expense" variant="danger" disabled={busy} onPress={() => Alert.alert('Delete expense?', 'This removes this entry from the vehicle’s ledger.', [
            { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void perform(async () => {
              await removeExpense(db, selected.id, item.id);
              if (editor?.id === item.id) setEditor(undefined);
              await refresh();
            }) },
          ])} />
        </ActionPair>
      </Card>)}

      {editor && <PilotSheet title={editor.id ? 'Edit expense' : 'Add expense'} onClose={() => { if (!busy) setEditor(undefined); }}>
        {error && <InlineMessage tone="error">{error}</InlineMessage>}
        <ChoiceField label="Category" value={editor.draft.category} options={expenseCategories.map(value => ({ value, label: value }))} onChange={v => field('category', v)} />
        <DateField label="Date (YYYY-MM-DD)" value={editor.draft.date} onChangeText={v => field('date', v)} />
        <TextField label="Amount (₹)" keyboardType="decimal-pad" value={editor.draft.amount} onChangeText={v => field('amount', v)} />
        <TextField label="Vendor (optional)" value={editor.draft.vendor} onChangeText={v => field('vendor', v)} maxLength={120} />
        <TextField label="Notes (optional)" value={editor.draft.notes} onChangeText={v => field('notes', v)} maxLength={1000} />
        <AppButton label="Save expense" loading={busy} onPress={() => void perform(async () => {
          await saveExpense(db, selected.id, editor.draft, editor.id);
          setEditor(undefined);
          await refresh();
        })} />
        <AppButton label="Cancel" variant="ghost" disabled={busy} onPress={() => setEditor(undefined)} />

      </PilotSheet>}
      {showVehicle && <PilotSheet title="Choose a vehicle" onClose={() => setShowVehicle(false)}>
        {vehicles.map(item => <PilotRow key={item.id} title={item.name} icon="vehicle" checked={item.id === selected.id}
          onPress={() => { router.setParams({ vehicle: String(item.id) }); setShowVehicle(false); }} />)}
      </PilotSheet>}
    </>}
    {showReport && <PilotSheet title="Export ownership report" onClose={() => setShowReport(false)}>
      <PilotText tone="muted">Reports use the selected vehicle and reporting period.</PilotText>
      <AppButton label="Export CSV" disabled={busy || !summary} onPress={() => exportReport('csv')} />
      <AppButton label="Generate and open PDF" variant="secondary" disabled={busy || !summary} onPress={() => exportReport('pdf', true)} />
      <AppButton label="Share or save PDF" variant="secondary" disabled={busy || !summary} onPress={() => exportReport('pdf')} />
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {notice && <InlineMessage>{notice}</InlineMessage>}
    </PilotSheet>}
  </Screen>;
}
