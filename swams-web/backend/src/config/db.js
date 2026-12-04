import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/swams';

  mongoose.set('strictQuery', true);
  // Fail fast when the DB is down instead of buffering each query for 10s.
  // Buffering made POST /ingest take 30s+, past the ESP32's 10s timeout,
  // so the device dropped every push. Every route already catches DB errors.
  mongoose.set('bufferCommands', false);

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log(`[db] connected to MongoDB (${uri.replace(/\/\/.*@/, '//***@')})`);
  } catch (err) {
    console.error('[db] MongoDB connection failed:', err.message);
    console.error(
      '[db] Set MONGODB_URI in backend/.env to a running MongoDB instance ' +
        '(local `mongodb://127.0.0.1:27017/swams` or a MongoDB Atlas URI). ' +
        'The server will keep retrying in the background.'
    );
    // Retry rather than crash — lets you start Mongo after the server.
    setTimeout(connectDB, 5000);
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('[db] disconnected — attempting to reconnect...');
});
