import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';
import { File } from 'expo-file-system';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';
const MODEL_URL = `${API_URL}/models/soil-mobilenet/model.json`;

// Trained class order — must match the order the model was trained in.
// See swams_project/app.py (the original training/inference prototype)
// for the source of truth.
export const SOIL_CLASSES = ['soil1_sandy', 'soil2_loamy', 'soil3_clay'];

// Maps model class ids to the exact label strings used by the existing
// soilType chips in GardenManagerMobile (Loamy/Sandy/Clay/Silty) — Silty
// has no model class and stays manual-only.
export const SOIL_CLASS_TO_UI_LABEL = {
  soil1_sandy: 'Sandy',
  soil2_loamy: 'Loamy',
  soil3_clay: 'Clay',
};

let readyPromise = null;
function ensureReady() {
  if (!readyPromise) readyPromise = tf.ready();
  return readyPromise;
}

let modelPromise = null;
function loadModel() {
  if (!modelPromise) {
    modelPromise = ensureReady().then(() => tf.loadGraphModel(MODEL_URL));
  }
  return modelPromise;
}

// imageUri: a local file URI from expo-image-picker.
// Preprocessing must match training exactly: 224x224 RGB, scaled to 0-1
// (NOT the standard MobileNetV2 [-1,1] preprocessing — this model was
// trained with a plain /255.0 rescale).
export async function classifySoilImage(imageUri) {
  const model = await loadModel();

  const arrayBuffer = await new File(imageUri).arrayBuffer();
  const imageData = new Uint8Array(arrayBuffer);

  const prediction = tf.tidy(() => {
    const decoded = decodeJpeg(imageData, 3);
    const input = decoded.resizeBilinear([224, 224]).toFloat().div(255.0).expandDims(0);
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
