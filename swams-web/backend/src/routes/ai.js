import { Router } from 'express';
import { getAiRecommendation } from '../utils/aiRecommendation.js';
import { getState } from '../simulator/sensorSimulator.js';
import Reading from '../models/Reading.js';
import Zone from '../models/Zone.js';
import { resolvePlant } from '../services/plantResolver.js';

const router = Router();

// GET /api/ai/recommendation
// Looks up the current reading's zone, finds the plant assigned to that
// zone (if any — built-in or custom), and produces a recommendation
// tailored to that plant's ideal moisture range instead of one flat
// threshold for everything.
router.get('/recommendation', async (req, res) => {
  try {
    const latest = (await Reading.findOne().sort({ createdAt: -1 }).lean()) || getState();

    let plant = null;
    if (latest.zone) {
      try {
        const zoneDoc = await Zone.findOne({ name: latest.zone }).lean();
        if (zoneDoc?.plantId) plant = await resolvePlant(zoneDoc.plantId);
      } catch {
        // no DB — proceed without plant-specific tuning
      }
    }

    res.json(getAiRecommendation(latest, plant));
  } catch {
    res.json(getAiRecommendation(getState(), null));
  }
});

// POST /api/ai/resolve-plant
// Uses Gemini API to detect plant details and soil compatibility, or falls back to a smart local catalog.
router.post('/resolve-plant', async (req, res) => {
  const { name, soilType = 'Loamy' } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Plant name is required' });
  }

  const plantName = name.trim();
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey) {
    try {
      const prompt = `You are a horticultural expert. Analyze the plant/crop: "${plantName}" when grown in "${soilType}" soil.
Return a JSON object matching this schema exactly. Do not include markdown code block syntax like \`\`\`json. Return only the raw JSON.
{
  "name": "${plantName}",
  "icon": "A single emoji representing the plant",
  "waterNeed": "low" | "moderate" | "high",
  "idealMoistureMin": number (0-100),
  "idealMoistureMax": number (0-100, greater than min),
  "idealTempMin": number (in Celsius),
  "idealTempMax": number (in Celsius),
  "soilCompatible": "1 sentence describing the plant's compatibility with ${soilType} soil",
  "description": "1-2 sentence description of this plant/crop",
  "wateringTips": "1-2 sentence watering tip specific to growing this plant in ${soilType} soil."
}`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text.trim());
          return res.json(parsed);
        }
      }
    } catch (e) {
      console.warn('[AI] Gemini call failed, falling back to local resolver:', e);
    }
  }

  // --- LOCAL FALLBACK HORTICULTURAL RESOLVER ---
  const lowerName = plantName.toLowerCase();
  let basePlant = {
    name: plantName,
    icon: '🌱',
    waterNeed: 'moderate',
    idealMoistureMin: 35,
    idealMoistureMax: 60,
    idealTempMin: 15,
    idealTempMax: 35,
    soilCompatible: `${plantName} is generally compatible with ${soilType} soil.`,
    description: `A custom crop added to the smart garden.`,
    wateringTips: `Maintain regular soil moisture observations.`
  };

  const catalog = {
    tomato: { icon: '🍅', waterNeed: 'moderate', idealMoistureMin: 45, idealMoistureMax: 70, idealTempMin: 15, idealTempMax: 35, soilCompatible: 'Thrives in rich, organic soil with good aeration.', description: 'Vibrant fruit crop requiring consistent hydration and sun.' },
    aloe: { icon: '🪴', waterNeed: 'low', idealMoistureMin: 15, idealMoistureMax: 35, idealTempMin: 18, idealTempMax: 40, soilCompatible: 'Requires excellent drainage to prevent root moisture logging.', description: 'Succulent plant species known for its soothing gel-filled leaves.' },
    rose: { icon: '🌹', waterNeed: 'moderate', idealMoistureMin: 40, idealMoistureMax: 65, idealTempMin: 10, idealTempMax: 30, soilCompatible: 'Prefers deep, nutrient-rich soil with good moisture hold.', description: 'Classic woody perennial flowering plant with fragrant blooms.' },
    mint: { icon: '🌿', waterNeed: 'high', idealMoistureMin: 55, idealMoistureMax: 80, idealTempMin: 12, idealTempMax: 28, soilCompatible: 'Adapts to most soils but thrives in moist, rich substrates.', description: 'Highly aromatic herb that prefers damp soil conditions.' },
    cactus: { icon: '🌵', waterNeed: 'low', idealMoistureMin: 10, idealMoistureMax: 25, idealTempMin: 20, idealTempMax: 45, soilCompatible: 'Requires coarse, sandy, and gravelly low-retention soil.', description: 'Desert plant adapted to tolerate long periods of dryness.' },
    basil: { icon: '🌿', waterNeed: 'moderate', idealMoistureMin: 40, idealMoistureMax: 65, idealTempMin: 15, idealTempMax: 32, soilCompatible: 'Needs fertile, well-draining soil with good organic build.', description: 'Warm-weather culinary herb sensitive to frost and dry spells.' },
    mango: { icon: '🥭', waterNeed: 'moderate', idealMoistureMin: 35, idealMoistureMax: 60, idealTempMin: 20, idealTempMax: 40, soilCompatible: 'Favors deep, sandy-loam or loamy soils.', description: 'Tropical fruit tree that needs moderate watering once established.' },
    chili: { icon: '🌶️', waterNeed: 'moderate', idealMoistureMin: 40, idealMoistureMax: 65, idealTempMin: 18, idealTempMax: 35, soilCompatible: 'Likes warm, well-aerated, fertile loam.', description: 'Spicy pepper crop that requires warm temperatures and steady moisture.' },
    pepper: { icon: '🫑', waterNeed: 'moderate', idealMoistureMin: 40, idealMoistureMax: 65, idealTempMin: 18, idealTempMax: 35, soilCompatible: 'Likes warm, well-aerated, fertile loam.', description: 'Bell pepper crop that requires warm temperatures and steady moisture.' },
    strawberry: { icon: '🍓', waterNeed: 'moderate', idealMoistureMin: 45, idealMoistureMax: 70, idealTempMin: 10, idealTempMax: 28, soilCompatible: 'Prefers slightly acidic, rich, organic sandy loam.', description: 'Low-growing fruit crop with shallow roots that dry out easily.' },
    fern: { icon: '🌿', waterNeed: 'high', idealMoistureMin: 55, idealMoistureMax: 85, idealTempMin: 15, idealTempMax: 26, soilCompatible: 'Requires rich, organic, humus-heavy soil that stays damp.', description: 'Shade-loving vascular plant that thrives in high humidity and damp soil.' }
  };

  // Find fuzzy match
  let matchedKey = Object.keys(catalog).find(key => lowerName.includes(key));
  if (matchedKey) {
    Object.assign(basePlant, catalog[matchedKey]);
  } else {
    // Key-based heuristic
    if (lowerName.includes('succulent') || lowerName.includes('desert') || lowerName.includes('dry') || lowerName.includes('snake')) {
      basePlant.icon = '🌵';
      basePlant.waterNeed = 'low';
      basePlant.idealMoistureMin = 15;
      basePlant.idealMoistureMax = 35;
      basePlant.idealTempMin = 18;
      basePlant.idealTempMax = 40;
      basePlant.description = `Hardy dry-climate plant adapted to low hydration conditions.`;
    } else if (lowerName.includes('fern') || lowerName.includes('moss') || lowerName.includes('orchid') || lowerName.includes('tropical') || lowerName.includes('water')) {
      basePlant.icon = '🌿';
      basePlant.waterNeed = 'high';
      basePlant.idealMoistureMin = 55;
      basePlant.idealMoistureMax = 80;
      basePlant.idealTempMin = 15;
      basePlant.idealTempMax = 28;
      basePlant.description = `Moisture-loving plant native to humid environments.`;
    }
  }

  // Adjust parameters based on soilType
  if (soilType === 'Sandy') {
    basePlant.idealMoistureMin = Math.max(10, basePlant.idealMoistureMin - 5);
    basePlant.idealMoistureMax = Math.max(25, basePlant.idealMoistureMax - 5);
    basePlant.soilCompatible = `${basePlant.name} in Sandy soil has fast drainage but low nutrient retention.`;
    basePlant.wateringTips = `Sandy soil drains rapidly. Water "${basePlant.name}" more frequently but in smaller volumes to avoid runoff.`;
  } else if (soilType === 'Clay') {
    basePlant.idealMoistureMin = Math.min(80, basePlant.idealMoistureMin + 5);
    basePlant.idealMoistureMax = Math.min(95, basePlant.idealMoistureMax + 5);
    basePlant.soilCompatible = `${basePlant.name} in Clay soil experiences high water retention but poor aeration.`;
    basePlant.wateringTips = `Clay soil holds water heavily. Space out watering sessions for "${basePlant.name}" and monitor drainage to avoid root rot.`;
  } else if (soilType === 'Silty') {
    basePlant.soilCompatible = `${basePlant.name} in Silty soil retains moisture well but is prone to surface crusting.`;
    basePlant.wateringTips = `Silty soil retains water efficiently. Water gently to maintain soil structure and aeration around "${basePlant.name}".`;
  } else {
    // Loamy
    basePlant.soilCompatible = `${basePlant.name} in Loamy soil has the perfect balance of drainage and moisture storage.`;
    basePlant.wateringTips = `Loamy soil is ideal. Maintain standard watering cycles for "${basePlant.name}" as recommended.`;
  }

  res.json(basePlant);
});

export default router;
