import mongoose from 'mongoose';
import { env } from '../config/env.js';

/**
 * Safe one-time migration script:
 * 1. Inspects existing indexes and reports any half-saved direct rooms / friendships (read-only).
 * 2. Drops the old joinCode_1 index (if present) and creates the partial unique index
 *    that applies only when joinCode is a string.
 * Never deletes any collections or documents.
 */
async function run() {
  await mongoose.connect(env.MONGODB_URI);
  const db = mongoose.connection.db;
  const rooms = db.collection('rooms');
  const friendships = db.collection('friendships');

  console.log('--- Existing rooms indexes ---');
  const indexes = await rooms.indexes();
  console.log(indexes);

  const oldJoinCodeIndex = indexes.find((i) => i.name === 'joinCode_1');
  if (oldJoinCodeIndex && !oldJoinCodeIndex.partialFilterExpression) {
    console.log('Dropping old non-partial joinCode_1 index...');
    await rooms.dropIndex('joinCode_1');
  }

  console.log('Creating partial unique index on rooms.joinCode...');
  await rooms.createIndex(
    { joinCode: 1 },
    { unique: true, partialFilterExpression: { joinCode: { $type: 'string' } } }
  );

  // Read-only audit of potentially half-saved documents
  const nullJoinCodeRooms = await rooms.find({ joinCode: null }).toArray();
  const acceptedWithoutRoom = await friendships
    .find({ status: 'accepted', directRoomId: null })
    .toArray();
  const pendingWithRoom = await friendships
    .find({ status: 'pending', directRoomId: { $ne: null } })
    .toArray();

  console.log('\n--- Read-only audit ---');
  console.log('Direct/group rooms with joinCode == null:', nullJoinCodeRooms.length);
  console.log('Accepted friendships missing directRoomId:', acceptedWithoutRoom.length);
  console.log('Pending friendships already having directRoomId:', pendingWithRoom.length);

  await mongoose.disconnect();
  console.log('\nDone. No documents were modified or deleted.');
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
