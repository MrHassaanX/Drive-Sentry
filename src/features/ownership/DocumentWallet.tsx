import { useCallback, useState } from 'react';
import { Alert, BackHandler, Image, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { AppButton, Card, ChoiceField, InlineMessage, LoadingState, Screen, TextField } from '../../components/ui';
import { DateField } from '../../components/DateField';
import { PilotAction, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotSheet, PilotText, SectionTitle } from '../../components/pilot';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { deleteDocument, documentCategories, listDocuments, saveDocument, type DocumentDraft, type WalletDocument } from './documents';
import { expiryStatus } from './dates';
import { cleanWalletFiles, discardAttachment, persistAttachment, pickAttachment, walletFile } from './files';
import { commitAttachment } from './attachmentType';
import { reconcileReminders } from './reminders';
import { listReceiptLinks, type ReceiptLink } from '../intelligence/receiptRepository';
import { openPdf } from './exports';
import { nativeOcrAvailable, recognizeText } from '../intelligence/ocr';
import { parseDocumentDates } from './documentDates';

const blank = (vehicle: number | null): DocumentDraft => ({
  vehicle_id: vehicle, title: '', category: documentCategories[0], description: '',
  issued_on: null, expires_on: null, document_number: null, attachment: null,
});
const statuses = ['All', 'Expired', 'Expiring soon', 'Valid', 'No expiry'];

export default function DocumentWallet() {
  const db = useSQLiteContext();
  const { edit, show, vehicle: initialScope } = useLocalSearchParams<{ edit?: string; show?: string; vehicle?: string }>();
  const { vehicles, selectedVehicle } = useSelectedVehicle();
  const { colors } = useAppTheme();
  const [links, setLinks] = useState<ReceiptLink[]>([]);
  const [rows, setRows] = useState<WalletDocument[]>();
  const [editor, setEditor] = useState<{ draft: DocumentDraft; initial: DocumentDraft; original?: WalletDocument }>();
  const [asset, setAsset] = useState<DocumentPickerAsset>();
  const [preview, setPreview] = useState<string>();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [vehicle, setVehicle] = useState(initialScope || 'all');
  const [detail, setDetail] = useState<WalletDocument>();
  const [optional, setOptional] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [error, setError] = useState('');
  const [attachmentStatus, setAttachmentStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const owners = [{ value: 'owner', label: 'Owner' }, ...vehicles.map(v => ({ value: String(v.id), label: v.name }))];

  const refresh = useCallback(async () => {
    try {
      const [documents, linked] = await Promise.all([listDocuments(db), listReceiptLinks(db)]);
      setRows(documents); setLinks(linked);
    }
    catch { setError('Could not load the document wallet.'); }
  }, [db]);
  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([listDocuments(db), listReceiptLinks(db)]).then(([items, linked]) => {
      if (!active) return;
      setRows(items); setLinks(linked);
      const selected = edit && items.find(item => String(item.id) === edit);
      if (selected) setEditor({ draft: selected, initial: selected, original: selected });
    }).catch(() => { if (active) setError('Could not load the document wallet.'); });
    return () => { active = false; };
  }, [db, edit]));

  function begin(document?: WalletDocument) {
    setDetail(undefined);
    setOptional(false);
    setAsset(undefined);
    setPreview(undefined);
    setError('');
    setAttachmentStatus('');
    const initial = document ?? blank(vehicle === 'all' ? selectedVehicle?.id ?? null : vehicle === 'owner' ? null : Number(vehicle));
    setEditor({ original: document, draft: initial, initial });
  }
  function update<K extends keyof DocumentDraft>(key: K, value: DocumentDraft[K]) {
    setEditor(current => current && { ...current, draft: { ...current.draft, [key]: value } });
  }
  const close = useCallback(() => { setEditor(undefined); if (edit) router.setParams({ edit: undefined }); }, [edit]);
  const requestClose = useCallback(() => {
    if (!editor || busy) return;
    if (!asset && JSON.stringify(editor.draft) === JSON.stringify(editor.initial)) {
      close();
      return;
    }
    Alert.alert('Discard document changes?', 'Your edits will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: close },
    ]);
  }, [asset, busy, close, editor]);
  useFocusEffect(useCallback(() => {
    if (!editor) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => listener.remove();
  }, [editor, requestClose]));
  async function save() {
    if (!editor || busy) return;
    setBusy(true);
    setError('');
    try {
      await commitAttachment(asset ? () => persistAttachment(asset) : undefined,
        async replacement => { await saveDocument(db, { ...editor.draft, attachment: replacement ?? editor.draft.attachment }, editor.original); },
        discardAttachment);
      close();
      setAsset(undefined);
      await refresh();
      await cleanWalletFiles(db);
      await reconcileReminders(db);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the document.');
    } finally { setBusy(false); }
  }
  function confirmDelete(item: WalletDocument) {
    Alert.alert('Delete document?', 'This removes the saved document and its attachment.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void (async () => {
        await deleteDocument(db, item);
        setPreview(undefined);
        await refresh();
        await cleanWalletFiles(db);
        await reconcileReminders(db);
      })().catch(() => setError('Could not finish deleting the document.')) },
    ]);
  }
  async function scanDates(uri: string, replaceDates = false) {
    if (!nativeOcrAvailable) {
      setAttachmentStatus('Automatic date scanning requires the standalone app.');
      return;
    }
    setBusy(true);
    setAttachmentStatus('Scanning this document for start and expiry dates on this device…');
    try {
      const text = await recognizeText(uri);
      const dates = parseDocumentDates(text, new Date().toISOString().slice(0, 10));
      setEditor(current => current && { ...current, draft: {
        ...current.draft,
        issued_on: dates.issuedOn && (replaceDates || !current.draft.issued_on) ? dates.issuedOn : current.draft.issued_on,
        expires_on: dates.expiresOn && (replaceDates || !current.draft.expires_on) ? dates.expiresOn : current.draft.expires_on,
      } });
      const detected = [
        dates.issuedOn && `start or issue ${dates.issuedOn}`,
        dates.expiresOn && `expiry ${dates.expiresOn}`,
      ].filter(Boolean);
      setAttachmentStatus(detected.length
        ? `Detected ${detected.join(' and ')}. Check the date fields against the document before saving.`
        : dates.candidates.length
          ? 'Dates were found, but their purpose was unclear. Check the document and enter the dates.'
          : 'No clear date was found. Enter dates manually after checking the document.');
    } catch (cause) {
      setAttachmentStatus(cause instanceof Error ? cause.message : 'Could not scan this attachment. Enter the dates manually.');
    } finally { setBusy(false); }
  }

  async function open(name: string) {
    try {
      const file = walletFile(name);
      if (!file.exists) throw Error('The attachment is unavailable.');
      if (!name.endsWith('.pdf')) setPreview(current => current === name ? undefined : name);
      else await openPdf(file);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not open the attachment.'); }
  }
  const visible = rows?.filter(item => show ? String(item.id) === show : (vehicle === 'all' || vehicle === (item.vehicle_id === null ? 'owner' : String(item.vehicle_id)))
    && (category === 'All' || category === item.category) && (status === 'All' || status === expiryStatus(item.expires_on))
    && (item.title + ' ' + item.description + ' ' + item.category).toLowerCase().includes(query.trim().toLowerCase()));
  const draft = editor?.draft;

  const urgent = visible?.filter(item => ['Expired', 'Expiring soon'].includes(expiryStatus(item.expires_on))) ?? [];
  const link = detail && links.find(item => item.document_id === detail.id);
  const closeDetail = () => { setDetail(undefined); setPreview(undefined); };
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/');
  return <Screen key={draft ? 'editor' : 'list'} footer={draft ?
    <AppButton label="Save document" loading={busy} onPress={() => void save()} /> :
    <AppButton label="Add document" onPress={() => begin()} />}>
    <PilotHeader title={draft ? (editor?.original ? 'Edit or renew document' : 'Add document') : 'Documents'}
      subtitle={draft ? undefined : 'Vehicle and owner records'} onBack={draft ? requestClose : goBack}
      action={!draft && <PilotIconButton label="Filter documents" icon="filter" onPress={() => setFiltersOpen(true)} />} />
    {show && <AppButton label="Show all documents" variant="ghost" onPress={() => router.setParams({ show: undefined })} />}
    {error && !detail && <InlineMessage tone="error">{error}</InlineMessage>}
    {draft ? <>
      <SectionTitle title="Document details" />
      <Card>
      <TextField label="Title" value={draft.title} maxLength={100} onChangeText={v => update('title', v)} />
      <ChoiceField label="Belongs to" value={draft.vehicle_id === null ? 'owner' : String(draft.vehicle_id)} options={owners} onChange={v => update('vehicle_id', v === 'owner' ? null : Number(v))} />
      <ChoiceField label="Category" value={draft.category} options={documentCategories.map(value => ({ value, label: value }))} onChange={v => update('category', v)} />
      <DateField label="Start or issue date (YYYY-MM-DD, optional)" value={draft.issued_on ?? ''} onChangeText={v => update('issued_on', v.trim() || null)} />
      <DateField label="Expiry date (YYYY-MM-DD, optional)" value={draft.expires_on ?? ''} onChangeText={v => update('expires_on', v.trim() || null)} />
      <AppButton label={optional ? 'Hide optional details' : 'Optional details'} variant="secondary" onPress={() => setOptional(value => !value)} />
      {optional && <>
        <TextField label="Description (optional)" multiline maxLength={1000} value={draft.description} onChangeText={v => update('description', v)} />
        <TextField label="Document number (optional)" secureTextEntry maxLength={100} value={draft.document_number ?? ''} onChangeText={v => update('document_number', v || null)} />
      </>}
      <AppButton label={asset || draft.attachment ? 'Choose replacement attachment' : 'Choose attachment'} variant="secondary" disabled={busy} onPress={() => void (async () => {
        const file = await pickAttachment();
        if (!file) return;
        setAsset(file);
        setAttachmentStatus('');
        await scanDates(file.uri, true);
      })().catch(() => setError('Could not open the document picker.'))} />
      {!asset && draft.attachment && <AppButton label="Scan saved attachment for dates" variant="secondary" disabled={busy}
        onPress={() => { if (draft.attachment) void scanDates(walletFile(draft.attachment).uri); }} />}
      {attachmentStatus ? <InlineMessage>{attachmentStatus}</InlineMessage> : null}
      {asset || draft.attachment ? <AppButton label={asset ? 'Discard pending attachment' : 'Remove attachment'} variant="ghost" disabled={busy} onPress={() => asset ? setAsset(undefined) : update('attachment', null)} /> : null}

      </Card>
    </> : <>
      <TextField label="Search documents" placeholder="Find a title or category" value={query} onChangeText={setQuery} />
      <ChoiceField label="Expiry status" value={status} options={statuses.map(value => ({ value, label: value }))} onChange={setStatus} />
      {!!urgent.length && <PilotPanel style={{ borderLeftWidth: 3, borderLeftColor: colors.warning, padding: 2 }}>
        <PilotRow icon="bell" title={urgent.length + (urgent.length === 1 ? ' document needs attention' : ' documents need attention')}
          detail={urgent[0].title + ' · ' + expiryStatus(urgent[0].expires_on)}
          onPress={() => { setError(''); setDetail(urgent[0]); }} />
      </PilotPanel>}
      <SectionTitle title={owners.find(item => item.value === vehicle)?.label ?? 'Your documents'} />
      {!visible ? <LoadingState label="Loading documents…" /> : visible.length === 0 ? <PilotPanel>
        <PilotText kind="label">{rows?.length ? 'No documents match' : 'Your wallet is empty'}</PilotText>
        <PilotText tone="muted">{rows?.length ? 'Try another search or change the filters.' : 'Add your insurance, registration or another document.'}</PilotText>
      </PilotPanel> : visible.map(item => <PilotPanel key={item.id} style={{ padding: 0 }}>
        <PilotRow icon={item.category.toLowerCase().includes('insurance') ? 'shield' : 'document'} title={item.title}
          detail={[item.category, item.attachment ? (item.attachment.endsWith('.pdf') ? 'PDF' : 'Image') : undefined,
            expiryStatus(item.expires_on), item.expires_on].filter(Boolean).join(' · ')}
          onPress={() => { setError(''); setDetail(item); }} />
      </PilotPanel>)}
      <PilotText tone="muted" kind="caption">Documents are stored on this device. Uninstalling the app can remove their local copies.</PilotText>
    </>}
    {filtersOpen && !draft && <PilotSheet title="Document filters" onClose={() => setFiltersOpen(false)}>
      <ChoiceField label="Vehicle or owner" value={vehicle} options={[{ value: 'all', label: 'All vehicles and owner' }, ...owners]} onChange={setVehicle} />
      <ChoiceField label="Category" value={category} options={['All', ...documentCategories].map(value => ({ value, label: value }))} onChange={setCategory} />
      <PilotAction label="Clear filters" secondary onPress={() => { setVehicle('all'); setStatus('All'); setCategory('All'); }} />
      <PilotAction label="Done" onPress={() => setFiltersOpen(false)} />
    </PilotSheet>}
    {detail && !draft && <PilotSheet title={detail.title} onClose={closeDetail}>
      <PilotText kind="eyebrow" tone="muted">{detail.category}</PilotText>
      <PilotText kind="label" tone={expiryStatus(detail.expires_on) === 'Expired' ? 'warning' : 'teal'}>
        {expiryStatus(detail.expires_on)}{detail.expires_on ? ' · ' + detail.expires_on : ''}
      </PilotText>
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {!!detail.description && <PilotText>{detail.description}</PilotText>}
      {detail.attachment && <PilotAction label={detail.attachment.endsWith('.pdf') ? 'Open PDF' : 'Preview attachment'} secondary
        onPress={() => void open(detail.attachment!)} />}
      {preview && preview === detail.attachment && <Image source={{ uri: walletFile(preview).uri }} resizeMode="contain" style={{ width: '100%', height: 240 }} />}
      {!!link?.fuel_id && <PilotAction label="Open linked fuel record" secondary onPress={() => {
        closeDetail(); router.push({ pathname: '/fuel/[id]/edit', params: { id: String(link.fuel_id), vehicle: String(link.vehicle_id) } });
      }} />}
      {!!link?.service_id && <PilotAction label="Open linked service record" secondary onPress={() => {
        closeDetail(); router.push({ pathname: '/service-intelligence', params: { vehicle: String(link.vehicle_id), review: String(link.service_id), section: 'repairs' } });
      }} />}
      <PilotAction label="Edit or renew" onPress={() => begin(detail)} />
      <View><AppButton label="Delete document" variant="danger" onPress={() => { closeDetail(); confirmDelete(detail); }} /></View>
    </PilotSheet>}
  </Screen>;
}
