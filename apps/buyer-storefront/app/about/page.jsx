import AboutClient from '../../components/AboutClient';
import { getApiBaseUrl } from '../config/runtime';

export default function AboutPage() {
  const apiUrl = getApiBaseUrl();
  return <AboutClient apiUrl={apiUrl} />;
}
