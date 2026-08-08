import mongoose from 'mongoose';

const customPlantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'custom' },
    waterNeed: { type: String, enum: ['low', 'moderate', 'high'], required: true },
    idealMoistureMin: { type: Number, required: true, min: 0, max: 100 },
    idealMoistureMax: { type: Number, required: true, min: 0, max: 100 },
    idealTempMin: { type: Number, default: 18 },
    idealTempMax: { type: Number, default: 35 },
    soilCompatible: { type: String, default: '' },
    soilType: { type: String, default: 'Loamy' },
    icon: { type: String, default: '🌱' },
    description: { type: String, default: '' },
    wateringTips: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('CustomPlant', customPlantSchema);
