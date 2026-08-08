import mongoose from 'mongoose';

const readingSchema = new mongoose.Schema(
  {
    soilMoisture: { type: Number, required: true },
    temperature: { type: Number, required: true },
    humidity: { type: Number, required: true },
    rain: { type: Boolean, default: false },
    // Optional — not every rig has a water-level sensor wired up.
    // Defaults to "full" so tank-low alerts and the tank gauge don't
    // misbehave when a device simply never reports this field.
    tankLevel: { type: Number, default: 100 },
    flowRate: { type: Number, default: 0 },
    pumpOn: { type: Boolean, default: false },
    valveOpen: { type: Boolean, default: false },
    wifiConnected: { type: Boolean, default: true },
    systemHealth: { type: String, enum: ['good', 'warning', 'fault'], default: 'good' },
    zone: { type: String, default: 'Terrace Garden' },
  },
  { timestamps: true }
);

// Fast range queries for analytics (e.g. "last 24h", "last 7 days").
readingSchema.index({ createdAt: -1 });

// Multi-zone rigs interleave readings from every zone into this one
// collection, so "newest reading for each zone" needs zone as the leading
// key — the createdAt-only index above can't serve it without a full scan.
readingSchema.index({ zone: 1, createdAt: -1 });

// At 1 reading/second that's ~86,400 documents/day. Auto-expire raw
// readings after 30 days so storage doesn't grow unbounded — daily/weekly
// summaries in the Analytics page are computed on the fly from whatever's
// still within this window. Increase this if you want longer raw history;
// for long-term trends beyond 30 days, aggregate into a separate rollup
// collection instead of raising this indefinitely.
readingSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export default mongoose.model('Reading', readingSchema);
