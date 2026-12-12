import type { APIRoute } from 'astro';
import { renderFaviconSvg } from '../og/render';

export const GET: APIRoute = async () =>
  new Response(await renderFaviconSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
