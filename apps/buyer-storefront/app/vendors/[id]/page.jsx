import StorefrontClient from '../../storefront-client';
import { getApiBaseUrl } from '../../config/runtime';

const API_URL = getApiBaseUrl();

async function getVendorProducts(id) {
  try {
    const response = await fetch(`${API_URL}/api/products?vendorId=${id}`, { next: { revalidate: 60 } });
    if (!response.ok) return [];
    const data = await response.json();
    return data.products || [];
  } catch (error) {
    return [];
  }
}

export default async function VendorPage({ params }) {
  const { id } = await params;
  const products = await getVendorProducts(id);
  return <StorefrontClient initialProducts={products} apiUrl={API_URL} />;
}
