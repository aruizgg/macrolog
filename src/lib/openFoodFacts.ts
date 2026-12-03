import { OpenFoodFactsProduct } from '../types';
import { round1 } from './csv';

interface OffNutriments {
  'energy-kcal_100g'?: number;
  'energy-kcal'?: number;
  'energy-kj_100g'?: number;
  proteins_100g?: number;
  carbohydrates_100g?: number;
  fat_100g?: number;
}

interface OffRawProduct {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  image_front_small_url?: string;
  nutriments?: OffNutriments;
}

function parseOffProduct(barcode: string, p: OffRawProduct): OpenFoodFactsProduct | null {
  const name = (p.product_name_es || p.product_name || '').trim();
  if (!name) return null;

  const nut = p.nutriments || {};
  let kcal100 = Number(nut['energy-kcal_100g']);
  if (!Number.isFinite(kcal100)) {
    const kj = Number(nut['energy-kj_100g']);
    if (Number.isFinite(kj)) {
      kcal100 = kj / 4.184;
    } else {
      kcal100 = Number(nut['energy-kcal']) || 0;
    }
  }
  const p100 = Number(nut.proteins_100g) || 0;
  const c100 = Number(nut.carbohydrates_100g) || 0;
  const f100 = Number(nut.fat_100g) || 0;

  if (kcal100 === 0 && (p100 > 0 || c100 > 0 || f100 > 0)) {
    kcal100 = p100 * 4 + c100 * 4 + f100 * 9;
  }

  const brand = (p.brands || '').split(',')[0]?.trim();
  const servingQtyNum = Number(p.serving_quantity);

  return {
    barcode: p.code || barcode,
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name,
    brand: brand || undefined,
    servingSize: p.serving_size || undefined,
    servingQty: Number.isFinite(servingQtyNum) && servingQtyNum > 0 ? servingQtyNum : undefined,
    kcal100: Math.round(kcal100),
    p100: round1(p100),
    c100: round1(c100),
    f100: round1(f100),
    imageUrl: p.image_front_small_url || undefined,
  };
}

export async function fetchProductByBarcode(barcode: string): Promise<OpenFoodFactsProduct | null> {
  const clean = barcode.replace(/\D/g, '');
  if (!clean) return null;

  const fields =
    'code,product_name,product_name_es,brands,serving_size,serving_quantity,nutriments,image_front_small_url';
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json?fields=${fields}`;

  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Open Food Facts respondió ${res.status}`);
  }
  const data = (await res.json()) as { status?: number; product?: OffRawProduct };
  if (data.status !== 1 || !data.product) return null;

  return parseOffProduct(clean, data.product);
}

export async function searchProductsByName(query: string): Promise<OpenFoodFactsProduct[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const params = new URLSearchParams({
    search_terms: q,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '12',
    lc: 'es',
    fields:
      'code,product_name,product_name_es,brands,serving_size,serving_quantity,nutriments,image_front_small_url',
  });

  const url = `https://es.openfoodfacts.org/cgi/search.pl?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Error buscando en Open Food Facts (${res.status})`);
  }

  const data = (await res.json()) as { products?: OffRawProduct[] };
  if (!Array.isArray(data.products)) return [];

  const results: OpenFoodFactsProduct[] = [];
  for (const raw of data.products) {
    const parsed = parseOffProduct(raw.code || '', raw);
    if (parsed) results.push(parsed);
  }
  return results;
}
