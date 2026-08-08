import mongoose from 'mongoose';

const zoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    plantId: { type: String, default: null }, // references plantCatalog id, or null = unassigned

    // Desired irrigation mode for this zone's relay. The ESP32 polls this
    // (GET /api/control/zones) rather than being called directly, so control
    // keeps working when the device is behind NAT / on a phone hotspot.
    //   auto → device decides from its own soil-moisture threshold
    //   on   → force the relay on
    //   off  → force the relay off
    mode: { type: String, enum: ['auto', 'on', 'off'], default: 'auto' },
  },
  { timestamps: true }
);

export default mongoose.model('Zone', zoneSchema);
