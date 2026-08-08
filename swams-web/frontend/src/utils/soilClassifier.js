import * as tf from '@tensorflow/tfjs';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const MODEL_URL = `${BASE_URL}/models/soil-mobilenet/model.json`;

// Trained class order — must match the order the model was trained in.
// See swams_project/app.py (the original training/inference prototype)
// for the source of truth.
export const SOIL_CLASSES = ['soil1_sandy', 'soil2_loamy', 'soil3_clay'];

// Maps model class ids to the exact label strings used by the existing
// soilType dropdown in GardenManager (Loamy/Sandy/Clay/Silty) — Silty has
// no model class and stays manual-only.
export const SOIL_CLASS_TO_UI_LABEL = {
  soil1_sandy: 'Sandy',
  soil2_loamy: 'Loamy',
  soil3_clay: 'Clay',
};

let modelPromise = null;
function loadModel() {
  if (!modelPromise) {
    modelPromise = tf.loadGraphModel(MODEL_URL);
  }
  return modelPromise;
}

// imageElement: an <img> (or <canvas>/<video>) element with the photo already loaded.
// Preprocessing must match training exactly: 224x224 RGB, scaled to 0-1
// (NOT the standard MobileNetV2 [-1,1] preprocessing — this model was
// trained with a plain /255.0 rescale).
export async function classifySoilImage(imageElement) {
  const model = await loadModel();

  const prediction = tf.tidy(() => {
    const input = tf.browser
      .fromPixels(imageElement)
      .resizeBilinear([224, 224])
      .toFloat()
      .div(255.0)
      .expandDims(0);
    return model.predict(input);
  });

  const probs = await prediction.data();
  prediction.dispose();

  const all = {};
  SOIL_CLASSES.forEach((cls, i) => {
    all[SOIL_CLASS_TO_UI_LABEL[cls]] = probs[i];
  });

  let bestIdx = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[bestIdx]) bestIdx = i;
  }

  return {
    label: SOIL_CLASS_TO_UI_LABEL[SOIL_CLASSES[bestIdx]],
    confidence: probs[bestIdx],
    all,
  };
}
