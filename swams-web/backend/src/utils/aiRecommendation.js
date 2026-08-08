// Explainable rule-based recommendation engine (deliberately not a
// black-box model, so every decision can be shown to the user in plain
// language, per the SWaMS spec).
//
// `plant` is optional — an entry from plantCatalog.js with
// idealMoistureMin/Max. When provided, the recommendation is tailored to
// that specific plant's watering needs instead of one flat threshold for
// every zone in the garden.
export function getAiRecommendation(reading, plant = null) {
  if (!reading) {
    return { action: 'skip', minutes: 0, explanation: 'No sensor data available yet.' };
  }

  const { soilMoisture, rain, temperature } = reading;
  const plantLabel = plant ? ` for ${plant.name}` : '';

  if (rain) {
    return {
      action: 'skip',
      minutes: 0,
      explanation: `Rain detected. Irrigation${plantLabel} skipped to avoid overwatering.`,
    };
  }

  // Plant-specific range: below idealMin needs water, at/above idealMax is
  // already optimal. Without a plant assigned, fall back to the original
  // flat 55% "optimal" cutoff.
  const idealMin = plant ? plant.idealMoistureMin : 55;
  const idealMax = plant ? plant.idealMoistureMax : 55;

  if (soilMoisture >= idealMax) {
    return {
      action: 'skip',
      minutes: 0,
      explanation: plant
        ? `Soil moisture is ${soilMoisture.toFixed(0)}%, within ${plant.name}'s ideal range (${idealMin}–${idealMax}%). No irrigation required.`
        : `Soil moisture is ${soilMoisture.toFixed(0)}%, which is optimal. No irrigation required.`,
    };
  }

  const deficit = idealMin - soilMoisture;
  const heatFactor = temperature > 32 ? 1.3 : 1.0;
  const minutes = Math.max(2, Math.round((Math.max(deficit, 5) / 5) * heatFactor));

  return {
    action: 'irrigate',
    minutes,
    explanation: plant
      ? `Soil moisture is ${soilMoisture.toFixed(0)}%, below ${plant.name}'s ideal range (${idealMin}–${idealMax}%). Rain is not expected today. Recommended irrigation: ${minutes} minutes.`
      : `Soil moisture is ${soilMoisture.toFixed(0)}%. Rain is not expected today. Recommended irrigation: ${minutes} minutes.`,
  };
}
