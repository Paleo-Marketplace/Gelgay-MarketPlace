import CheckoutClient from '../../components/CheckoutClient';
import { getApiBaseUrl } from '../config/runtime';

export default function CheckoutPage() {
  const apiUrl = getApiBaseUrl();
  return <CheckoutClient apiUrl={apiUrl} />;
}
