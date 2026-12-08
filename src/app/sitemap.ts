import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/** Public pages search engines should index. Links pages (/p/...) are customers' and stay out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, number][] = [['/', 1], ['/pricing', 0.9], ['/promise', 0.8], ['/about', 0.6], ['/terms', 0.3], ['/privacy', 0.3]];
  return pages.map(([path, priority]) => ({ url: `${SITE_URL}${path}`, changeFrequency: 'monthly', priority }));
}
