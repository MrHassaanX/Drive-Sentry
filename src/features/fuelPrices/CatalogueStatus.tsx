import { PilotText } from '../../components/pilot';

const indiaTime = { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' } as const;
const format = (time: string) => new Date(time).toLocaleString('en-IN', indiaTime);

export function CatalogueStatus({ sync }: { sync?: { generatedAt: string; checkedAt: string; offline: boolean } }) {
  if (!sync) return null;
  return <>
    <PilotText kind="caption" tone="muted">ForceGT outlet catalogue · refreshed daily when online</PilotText>
    {sync.offline && <PilotText kind="caption" tone="warning">Offline saved data</PilotText>}
    <PilotText kind="caption" tone="muted">Dataset generated {format(sync.generatedAt)}</PilotText>
    <PilotText kind="caption" tone="muted">Last successful sync {format(sync.checkedAt)} IST</PilotText>
  </>;
}
