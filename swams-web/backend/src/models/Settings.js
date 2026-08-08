import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    darkMode: { type: Boolean, default: false },
    units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
    moistureThreshold: { type: Number, default: 35 },
    notifications: {
      soilDry: { type: Boolean, default: true },
      wateringStart: { type: Boolean, default: true },
      wateringComplete: { type: Boolean, default: true },
      rainDetected: { type: Boolean, default: true },
      tankEmpty: { type: Boolean, default: true },
      pumpFault: { type: Boolean, default: true },
      leakDetected: { type: Boolean, default: true },
      wifiDisconnect: { type: Boolean, default: false },
      highTemperature: { type: Boolean, default: true },
    },
    holidayMode: { type: Boolean, default: false },
    rainDelay: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Settings', settingsSchema);
