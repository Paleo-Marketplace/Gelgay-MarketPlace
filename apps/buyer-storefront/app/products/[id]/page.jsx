import { notFound } from 'next/navigation';
import ProductDetailClient from '../../../components/ProductDetailClient';
import { getApiBaseUrl } from '../../config/runtime';

async function getProduct(id, apiUrl) {
  try {
    const res = await fetch(`${apiUrl}/api/products/${id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.product) return data.product;
    }
  } catch (err) {
    return null;
  }
  return null;
}

export default async function ProductPage({ params }) {
  const { id } = await params;
  const apiUrl = getApiBaseUrl();
  const product = await getProduct(id, apiUrl);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} apiUrl={apiUrl} />;
}
