import { Redirect } from 'expo-router';
import { E0_FINDER_ROUTE } from '../../features/premium/e0';

export default function LegacyFuelRoute() {
  return <Redirect href={E0_FINDER_ROUTE} />;
}
