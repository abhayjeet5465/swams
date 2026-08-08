import { plantCatalog, getPlantById } from '../data/plantCatalog.js';
import CustomPlant from '../models/CustomPlant.js';

function fromDoc(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    category: doc.category || 'custom',
    waterNeed: doc.waterNeed,
    idealMoistureMin: doc.idealMoistureMin,
    idealMoistureMax: doc.idealMoistureMax,
    idealTempMin: doc.idealTempMin ?? 18,
    idealTempMax: doc.idealTempMax ?? 35,
    soilCompatible: doc.soilCompatible || '',
    soilType: doc.soilType || 'Loamy',
    icon: doc.icon || '🌱',
    description: doc.description || '',
    wateringTips: doc.wateringTips || '',
    custom: true,
  };
}

// Looks up a plant by id, checking the built-in catalog first (fast, no
// DB hit) then falling back to user-added custom plants.
export async function resolvePlant(id) {
  if (!id) return null;

  const builtin = getPlantById(id);
  if (builtin) return { ...builtin, custom: false };

  try {
    const doc = await CustomPlant.findById(id).lean();
    return doc ? fromDoc(doc) : null;
  } catch {
    return null; // invalid id shape, or DB not connected
  }
}

// Built-in catalog + every custom plant, for the plant picker.
export async function getAllPlants() {
  let customs = [];
  try {
    const docs = await CustomPlant.find().sort({ createdAt: -1 }).lean();
    customs = docs.map(fromDoc);
  } catch {
    customs = []; // DB not connected — still show the built-in catalog
  }
  return [...plantCatalog.map((p) => ({ ...p, custom: false })), ...customs];
}
