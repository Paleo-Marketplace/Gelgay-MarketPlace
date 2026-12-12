import OrdersClient from '../../components/OrdersClient';
import { getApiBaseUrl } from '../config/runtime';

export const metadata = {
  title: 'Order Tracking & Escrow Ledger | ገልጋይ (Gelgay) Marketplace',
  description: 'Track your ገልጋይ orders, active escrow holds, and live courier dispatches in real-time across Ethiopia.'
};

export default function OrdersPage() {
  const apiUrl = getApiBaseUrl();
  return <OrdersClient apiUrl={apiUrl} />;
}
