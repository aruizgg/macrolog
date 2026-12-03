import { FoodUnit } from '../types';

export interface GenericFood {
  id: string;
  name: string;
  category: string;
  unit: FoodUnit;
  ref: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  aliases?: string;
}

// Tuple format keeps the bundle tiny (~4KB gzip) while storing ~165 verified Spanish foods (BEDCA / USDA).
// [name, category, unit, ref, kcal, p, c, f, aliases?]
type FoodTuple = [string, string, FoodUnit, number, number, number, number, number, string?];

const RAW_FOODS: FoodTuple[] = [
  // --- CARNES Y AVES ---
  ['Pechuga de pollo (cruda)', 'Carnes', 'g', 100, 120, 22.5, 0, 2.6, 'pollo filete'],
  ['Pechuga de pollo (a la plancha)', 'Carnes', 'g', 100, 165, 31, 0, 3.6, 'pollo cocinado'],
  ['Contramuslo de pollo sin piel', 'Carnes', 'g', 100, 145, 20, 0, 7, 'muslo pollo'],
  ['Pechuga de pavo (cruda)', 'Carnes', 'g', 100, 111, 24, 0, 1.5, 'pavo filete'],
  ['Pechuga de pavo (a la plancha)', 'Carnes', 'g', 100, 148, 30, 0, 2.5, 'pavo cocinado'],
  ['Fiambre pechuga de pavo', 'Carnes', 'g', 100, 95, 19, 2, 1.2, 'pavo lonchas embutido'],
  ['Jamón cocido extra', 'Carnes', 'g', 100, 108, 19, 1, 3, 'jamon york'],
  ['Jamón serrano / curado', 'Carnes', 'g', 100, 241, 31, 0, 13, 'jamon iberico'],
  ['Lomo embuchado', 'Carnes', 'g', 100, 200, 34, 0.5, 7, 'caña lomo'],
  ['Lomo de cerdo fresco', 'Carnes', 'g', 100, 143, 21.5, 0, 6.2, 'cerdo cinta'],
  ['Solomillo de cerdo', 'Carnes', 'g', 100, 135, 21.8, 0, 5, 'cerdo magro'],
  ['Ternera magra / filete', 'Carnes', 'g', 100, 138, 22, 0, 5.5, 'vaca bistec entrecot'],
  ['Carne picada de ternera (magra)', 'Carnes', 'g', 100, 175, 21, 0, 10, 'hamburguesa vacuno'],
  ['Carne picada mixta (cerdo y ternera)', 'Carnes', 'g', 100, 225, 18.5, 0, 16.5, 'picada'],
  ['Bacon / panceta', 'Carnes', 'g', 100, 417, 13, 1.4, 40, 'beicon'],
  ['Chorizo', 'Carnes', 'g', 100, 385, 22, 2, 32, 'embutido'],
  ['Fuet / salchichón', 'Carnes', 'g', 100, 410, 26, 2.5, 33, 'longaniza'],
  ['Conejo', 'Carnes', 'g', 100, 136, 21, 0, 5.5],

  // --- PESCADOS Y MARISCOS ---
  ['Salmón fresco', 'Pescados', 'g', 100, 208, 20, 0, 13.4, 'salmon lomo'],
  ['Salmón ahumado', 'Pescados', 'g', 100, 185, 22, 0, 10.5],
  ['Atún al natural (escurrido)', 'Pescados', 'g', 100, 109, 25, 0, 0.8, 'lata atun'],
  ['Atún al natural (1 lata 56g escurrida)', 'Pescados', 'u', 1, 61, 14, 0, 0.5, 'lata atun'],
  ['Atún en aceite de oliva (escurrido)', 'Pescados', 'g', 100, 198, 24, 0, 11, 'lata atun aceite'],
  ['Atún fresco', 'Pescados', 'g', 100, 144, 23.3, 0, 4.9],
  ['Merluza', 'Pescados', 'g', 100, 86, 17.5, 0, 1.8, 'pescado blanco'],
  ['Bacalao fresco', 'Pescados', 'g', 100, 82, 18, 0, 0.7],
  ['Lubina', 'Pescados', 'g', 100, 97, 18.4, 0, 2],
  ['Dorada', 'Pescados', 'g', 100, 115, 19.5, 0, 4],
  ['Sardinas en aceite (escurridas)', 'Pescados', 'g', 100, 208, 24.6, 0, 11.5, 'sardinillas lata'],
  ['Caballa en aceite (escurrida)', 'Pescados', 'g', 100, 220, 23, 0, 14, 'lata caballa'],
  ['Boquerones / anchoas', 'Pescados', 'g', 100, 131, 20, 0, 5],
  ['Gambas / langostinos pelados', 'Pescados', 'g', 100, 91, 20.5, 0.2, 0.9, 'marisco'],
  ['Calamar / sepia', 'Pescados', 'g', 100, 85, 16.5, 1.5, 1.4, 'chipiron'],
  ['Pulpo cocido', 'Pescados', 'g', 100, 82, 16, 1.4, 1],
  ['Mejillones al natural', 'Pescados', 'g', 100, 86, 12, 3.7, 2.2],

  // --- HUEVOS Y LÁCTEOS ---
  ['Huevo L', 'Huevos y lácteos', 'u', 1, 78, 6.5, 0.6, 5.3, 'huevos'],
  ['Huevo M', 'Huevos y lácteos', 'u', 1, 68, 5.7, 0.5, 4.6, 'huevos'],
  ['Clara de huevo líquida', 'Huevos y lácteos', 'g', 100, 50, 11, 0.7, 0.2, 'claras'],
  ['Leche entera', 'Huevos y lácteos', 'ml', 100, 62, 3.2, 4.7, 3.5],
  ['Leche semidesnatada', 'Huevos y lácteos', 'ml', 100, 46, 3.2, 4.8, 1.6],
  ['Leche desnatada', 'Huevos y lácteos', 'ml', 100, 34, 3.3, 4.9, 0.2],
  ['Bebida de avena', 'Huevos y lácteos', 'ml', 100, 45, 1, 7.5, 1.2, 'leche avena'],
  ['Bebida de soja sin azúcar', 'Huevos y lácteos', 'ml', 100, 33, 3.3, 0.8, 1.8, 'leche soja'],
  ['Bebida de almendra sin azúcar', 'Huevos y lácteos', 'ml', 100, 15, 0.5, 0.3, 1.2, 'leche almendra'],
  ['Yogur natural', 'Huevos y lácteos', 'g', 100, 61, 3.8, 4.5, 3.1],
  ['Yogur natural desnatado 0%', 'Huevos y lácteos', 'g', 100, 42, 4.2, 5.5, 0.1],
  ['Yogur griego natural', 'Huevos y lácteos', 'g', 100, 115, 4.5, 4, 9.2],
  ['Yogur griego ligero / 2%', 'Huevos y lácteos', 'g', 100, 73, 9, 4, 2, 'yogur proteico'],
  ['Yogur proteico natural (+Proteínas)', 'Huevos y lácteos', 'g', 100, 58, 10, 4, 0.2, 'hacendado proteina'],
  ['Queso fresco batido 0%', 'Huevos y lácteos', 'g', 100, 47, 8, 3.5, 0.1, 'mercadona hacendado'],
  ['Skyr natural', 'Huevos y lácteos', 'g', 100, 63, 11, 4, 0.2],
  ['Kéfir natural', 'Huevos y lácteos', 'g', 100, 55, 3.4, 4, 2.8],
  ['Queso cottage', 'Huevos y lácteos', 'g', 100, 98, 12.5, 2.7, 4.2, 'requeson granulado'],
  ['Queso fresco de Burgos', 'Huevos y lácteos', 'g', 100, 175, 12, 3, 13],
  ['Queso fresco de Burgos 0%', 'Huevos y lácteos', 'g', 100, 68, 12, 4, 0.2],
  ['Mozzarella fresca', 'Huevos y lácteos', 'g', 100, 250, 18, 1.5, 19],
  ['Mozzarella rallada light', 'Huevos y lácteos', 'g', 100, 235, 27, 2, 13],
  ['Queso semicurado', 'Huevos y lácteos', 'g', 100, 375, 24, 1, 31],
  ['Queso curado / manchego', 'Huevos y lácteos', 'g', 100, 415, 26, 0.5, 34],
  ['Queso parmesano', 'Huevos y lácteos', 'g', 100, 402, 35, 0, 29],
  ['Queso crema light (tipo Philadelphia)', 'Huevos y lácteos', 'g', 100, 155, 7, 4.5, 12],
  ['Mantequilla', 'Huevos y lácteos', 'g', 100, 717, 0.8, 0.1, 81],

  // --- CEREALES, PANES Y TUBÉRCULOS ---
  ['Arroz blanco (en crudo)', 'Cereales y pan', 'g', 100, 360, 7, 79, 0.7],
  ['Arroz blanco (cocido)', 'Cereales y pan', 'g', 100, 130, 2.7, 28, 0.3],
  ['Arroz basmati (en crudo)', 'Cereales y pan', 'g', 100, 354, 8.5, 77, 0.8],
  ['Arroz integral (en crudo)', 'Cereales y pan', 'g', 100, 357, 7.5, 74, 2.7],
  ['Pasta de trigo (en crudo)', 'Cereales y pan', 'g', 100, 358, 12, 72, 1.5, 'macarrones espaguetis'],
  ['Pasta cocida', 'Cereales y pan', 'g', 100, 155, 5.5, 30, 0.9, 'macarrones espaguetis'],
  ['Pasta integral (en crudo)', 'Cereales y pan', 'g', 100, 345, 13, 66, 2.5],
  ['Avena en copos', 'Cereales y pan', 'g', 100, 372, 13.5, 59, 7, 'copos avena'],
  ['Harina de avena', 'Cereales y pan', 'g', 100, 375, 13, 60, 7],
  ['Harina de trigo', 'Cereales y pan', 'g', 100, 345, 10, 72, 1.2],
  ['Quinoa (en crudo)', 'Cereales y pan', 'g', 100, 368, 14.1, 64.2, 6.1],
  ['Quinoa (cocida)', 'Cereales y pan', 'g', 100, 120, 4.4, 21.3, 1.9],
  ['Cuscús (en crudo)', 'Cereales y pan', 'g', 100, 360, 12.5, 72, 1.5],
  ['Pan de barra blanco', 'Cereales y pan', 'g', 100, 265, 8.5, 52, 1.5, 'baguette pistolas'],
  ['Pan integral', 'Cereales y pan', 'g', 100, 245, 9.5, 44, 2.5],
  ['Pan de molde integral (1 rebanada ~28g)', 'Cereales y pan', 'u', 1, 70, 3, 11.5, 1, 'bimbo tostada'],
  ['Pan de molde blanco (1 rebanada ~28g)', 'Cereales y pan', 'u', 1, 74, 2.4, 13.5, 1, 'bimbo'],
  ['Pan tostado / biscote (1 unidad)', 'Cereales y pan', 'u', 1, 38, 1.2, 7.2, 0.4, 'tostada'],
  ['Tortita de arroz (1 unidad)', 'Cereales y pan', 'u', 1, 29, 0.6, 6.2, 0.2, 'tortitas'],
  ['Tortita de maíz (1 unidad)', 'Cereales y pan', 'u', 1, 31, 0.7, 6.4, 0.3, 'tortitas'],
  ['Tortilla de trigo (wrap 1 unidad ~40g)', 'Cereales y pan', 'u', 1, 125, 3.4, 21, 3, 'fajita'],
  ['Patata cruda', 'Cereales y pan', 'g', 100, 77, 2, 17, 0.1, 'papa'],
  ['Patata cocida / al horno', 'Cereales y pan', 'g', 100, 87, 1.9, 20, 0.1, 'papa'],
  ['Patatas fritas', 'Cereales y pan', 'g', 100, 312, 3.4, 41, 15],
  ['Boniato / batata', 'Cereales y pan', 'g', 100, 86, 1.6, 20, 0.1, 'camote'],
  ['Corn flakes / cereales de maíz', 'Cereales y pan', 'g', 100, 378, 7.5, 84, 0.9],

  // --- LEGUMBRES ---
  ['Lentejas cocidas (de bote escurridas)', 'Legumbres', 'g', 100, 105, 7.8, 15, 0.5],
  ['Lentejas secas (en crudo)', 'Legumbres', 'g', 100, 335, 24, 52, 1.5],
  ['Garbanzos cocidos (de bote escurridos)', 'Legumbres', 'g', 100, 130, 7, 18.5, 2.3],
  ['Garbanzos secos (en crudo)', 'Legumbres', 'g', 100, 360, 19.5, 55, 6],
  ['Alubias blancas cocidas', 'Legumbres', 'g', 100, 102, 7, 15.5, 0.5, 'judias'],
  ['Guisantes cocidos / congelados', 'Legumbres', 'g', 100, 81, 5.4, 14, 0.4],
  ['Edamame pelado', 'Legumbres', 'g', 100, 122, 11.9, 8.9, 5.2, 'soja verde'],
  ['Tofu firme', 'Legumbres', 'g', 100, 125, 13, 1.5, 7.5],
  ['Hummus clásico', 'Legumbres', 'g', 100, 260, 7, 14, 19, 'garbanzo'],

  // --- FRUTAS ---
  ['Plátano', 'Frutas', 'g', 100, 89, 1.1, 22.8, 0.3, 'banana'],
  ['Plátano mediano (1 unidad ~110g)', 'Frutas', 'u', 1, 98, 1.2, 25, 0.3, 'banana'],
  ['Manzana', 'Frutas', 'g', 100, 52, 0.3, 13.8, 0.2],
  ['Manzana mediana (1 unidad ~170g)', 'Frutas', 'u', 1, 88, 0.5, 23.5, 0.3],
  ['Pera', 'Frutas', 'g', 100, 57, 0.4, 15.2, 0.1],
  ['Naranja', 'Frutas', 'g', 100, 47, 0.9, 11.8, 0.1],
  ['Mandarina', 'Frutas', 'g', 100, 53, 0.8, 13.3, 0.3, 'clementina'],
  ['Fresas', 'Frutas', 'g', 100, 32, 0.7, 7.7, 0.3, 'freson'],
  ['Arándanos', 'Frutas', 'g', 100, 57, 0.7, 14.5, 0.3, 'frutos rojos'],
  ['Frambuesas', 'Frutas', 'g', 100, 52, 1.2, 11.9, 0.7],
  ['Kiwi', 'Frutas', 'g', 100, 61, 1.1, 14.7, 0.5],
  ['Sandía', 'Frutas', 'g', 100, 30, 0.6, 7.6, 0.2],
  ['Melón', 'Frutas', 'g', 100, 34, 0.8, 8.2, 0.2],
  ['Piña natural', 'Frutas', 'g', 100, 50, 0.5, 13.1, 0.1],
  ['Uvas', 'Frutas', 'g', 100, 69, 0.7, 18.1, 0.2],
  ['Mango', 'Frutas', 'g', 100, 60, 0.8, 15, 0.4],
  ['Melocotón / nectarina', 'Frutas', 'g', 100, 42, 0.9, 10, 0.3],
  ['Cerezas', 'Frutas', 'g', 100, 63, 1.1, 16, 0.2],
  ['Aguacate', 'Frutas', 'g', 100, 160, 2, 8.5, 14.7, 'palta'],
  ['Dátiles secos', 'Frutas', 'g', 100, 282, 2.5, 75, 0.4],
  ['Pasas', 'Frutas', 'g', 100, 299, 3.1, 79, 0.5],

  // --- VERDURAS Y HORTALIZAS ---
  ['Tomate natural', 'Verduras', 'g', 100, 18, 0.9, 3.9, 0.2, 'ensalada'],
  ['Tomate cherry', 'Verduras', 'g', 100, 20, 0.9, 4, 0.2],
  ['Tomate triturado natural', 'Verduras', 'g', 100, 24, 1.2, 4.2, 0.2],
  ['Tomate frito', 'Verduras', 'g', 100, 80, 1.5, 10, 3.5],
  ['Lechuga / brotes verdes', 'Verduras', 'g', 100, 15, 1.4, 2.9, 0.2, 'ensalada rucula canonigos'],
  ['Espinacas frescas', 'Verduras', 'g', 100, 23, 2.9, 3.6, 0.4],
  ['Brócoli', 'Verduras', 'g', 100, 34, 2.8, 6.6, 0.4],
  ['Coliflor', 'Verduras', 'g', 100, 25, 1.9, 5, 0.3],
  ['Calabacín', 'Verduras', 'g', 100, 17, 1.2, 3.1, 0.3],
  ['Berenjena', 'Verduras', 'g', 100, 25, 1, 5.9, 0.2],
  ['Pimiento rojo', 'Verduras', 'g', 100, 31, 1, 6, 0.3],
  ['Pimiento verde', 'Verduras', 'g', 100, 20, 0.9, 4.6, 0.2],
  ['Cebolla', 'Verduras', 'g', 100, 40, 1.1, 9.3, 0.1],
  ['Zanahoria', 'Verduras', 'g', 100, 41, 0.9, 9.6, 0.2],
  ['Pepino', 'Verduras', 'g', 100, 15, 0.7, 3.6, 0.1],
  ['Champiñones / setas', 'Verduras', 'g', 100, 22, 3.1, 3.3, 0.3],
  ['Espárragos verdes', 'Verduras', 'g', 100, 20, 2.2, 3.9, 0.1],
  ['Judías verdes', 'Verduras', 'g', 100, 31, 1.8, 7, 0.2],
  ['Maíz dulce cocido', 'Verduras', 'g', 100, 86, 3.2, 19, 1.2],
  ['Calabaza', 'Verduras', 'g', 100, 26, 1, 6.5, 0.1],
  ['Aceitunas verdes', 'Verduras', 'g', 100, 145, 1, 3.8, 15, 'olivas'],
  ['Gazpacho tradicional', 'Verduras', 'ml', 100, 46, 0.8, 4.2, 2.8],

  // --- FRUTOS SECOS, SEMILLAS Y ACEITES ---
  ['Aceite de oliva virgen extra (AOVE)', 'Grasas y frutos secos', 'g', 10, 90, 0, 0, 10, 'aceite cucharada aove'],
  ['Almendras naturales / tostadas', 'Grasas y frutos secos', 'g', 100, 579, 21.2, 21.6, 49.9],
  ['Nueces peladas', 'Grasas y frutos secos', 'g', 100, 654, 15.2, 13.7, 65.2],
  ['Anacardos', 'Grasas y frutos secos', 'g', 100, 553, 18.2, 30.2, 43.9],
  ['Pistachos pelados', 'Grasas y frutos secos', 'g', 100, 560, 20.2, 27.2, 45.3],
  ['Avellanas', 'Grasas y frutos secos', 'g', 100, 628, 15, 16.7, 60.8],
  ['Cacahuetes tostados', 'Grasas y frutos secos', 'g', 100, 585, 25.8, 16.1, 49.7],
  ['Crema de cacahuete 100%', 'Grasas y frutos secos', 'g', 100, 598, 25, 15, 50, 'mantequilla mani'],
  ['Semillas de chía', 'Grasas y frutos secos', 'g', 100, 486, 16.5, 42.1, 30.7],
  ['Pipas de calabaza peladas', 'Grasas y frutos secos', 'g', 100, 559, 30.2, 10.7, 49],

  // --- SUPLEMENTOS, DULCES Y SALSAS ---
  ['Proteína whey (1 scoop 30g)', 'Suplementos y extras', 'g', 30, 118, 24, 2, 1.5, 'batido suero'],
  ['Proteína whey (por 100g)', 'Suplementos y extras', 'g', 100, 393, 80, 6.7, 5, 'batido suero'],
  ['Cacao puro desgrasado', 'Suplementos y extras', 'g', 100, 360, 23, 16, 16, 'valor cacao'],
  ['Chocolate negro 85%', 'Suplementos y extras', 'g', 100, 580, 11, 20, 48],
  ['Chocolate con leche', 'Suplementos y extras', 'g', 100, 535, 7.6, 59, 30],
  ['Miel', 'Suplementos y extras', 'g', 100, 304, 0.3, 82.4, 0],
  ['Mermelada sin azúcar añadido', 'Suplementos y extras', 'g', 100, 110, 0.5, 26, 0.2],
  ['Azúcar blanco', 'Suplementos y extras', 'g', 100, 387, 0, 100, 0],
  ['Mayonesa', 'Suplementos y extras', 'g', 100, 680, 1, 2, 74],
  ['Mayonesa ligera', 'Suplementos y extras', 'g', 100, 270, 0.8, 7, 26],
  ['Ketchup', 'Suplementos y extras', 'g', 100, 112, 1.7, 25, 0.2],
  ['Mostaza', 'Suplementos y extras', 'g', 100, 66, 4.4, 5.8, 3.3],
  ['Salsa de soja', 'Suplementos y extras', 'ml', 100, 53, 8, 4.9, 0.1],
  ['Café solo / espresso', 'Suplementos y extras', 'ml', 100, 2, 0.1, 0, 0],
  ['Cerveza (caña 250ml)', 'Suplementos y extras', 'ml', 250, 108, 1.2, 8.8, 0],
  ['Vino tinto (1 copa 150ml)', 'Suplementos y extras', 'ml', 150, 125, 0.1, 3.8, 0],
];

export const GENERIC_FOODS: GenericFood[] = RAW_FOODS.map(
  ([name, category, unit, ref, kcal, p, c, f, aliases], idx) => ({
    id: `g${idx + 1}`,
    name,
    category,
    unit,
    ref,
    kcal,
    p,
    c,
    f,
    aliases,
  })
);

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Instant accent-insensitive multi-word search across the offline Spanish food database.
 */
export function searchGenericFoods(query: string, limit = 15): GenericFood[] {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return [];

  const tokens = normQuery.split(' ').filter(Boolean);
  const scored: Array<{ food: GenericFood; score: number }> = [];

  for (const food of GENERIC_FOODS) {
    const normName = normalizeSearchText(food.name);
    const normHaystack = `${normName} ${normalizeSearchText(food.aliases || '')} ${normalizeSearchText(food.category)}`;

    if (!tokens.every((t) => normHaystack.includes(t))) continue;

    let score = 0;
    if (normName === normQuery) score += 100;
    else if (normName.startsWith(normQuery)) score += 60;
    else if (normName.includes(normQuery)) score += 40;

    for (const t of tokens) {
      if (normName.startsWith(t)) score += 15;
      else if (normName.includes(` ${t}`)) score += 10;
      else if (normName.includes(t)) score += 5;
    }

    scored.push({ food, score });
  }

  scored.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name, 'es'));
  return scored.slice(0, limit).map((s) => s.food);
}
