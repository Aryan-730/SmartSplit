import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generatePublicId, isValidPublicId } from '../src/utils/friendCode.js';
import { serializeSearchUser, serializeConnectedUser } from '../src/utils/privacy.js';
import { makePairKey } from '../src/models/Friendship.js';
import { Room } from '../src/models/Room.js';

describe('friends & privacy rules', () => {
  it('generates valid SS-XXXXXX IDs', () => {
    const id = generatePublicId();
    assert.match(id, /^SS-[A-Z0-9]{6}$/);
    assert.equal(isValidPublicId(id), true);
    assert.equal(isValidPublicId('ss-7k4p9q'), true);
    assert.equal(isValidPublicId('7K4P9Q'), false);
    assert.equal(isValidPublicId('SS-123'), false);
  });

  it('produces symmetric pair keys to prevent duplicate friend requests', () => {
    assert.equal(makePairKey('userA', 'userB'), makePairKey('userB', 'userA'));
  });

  it('exposes only name, username, avatar, and publicId in search results', () => {
    const user = {
      _id: 'u1',
      publicId: 'SS-7K4P9Q',
      name: 'Aryan',
      username: 'aryan',
      email: 'aryan@example.com',
      avatar: 'https://example.com/a.png',
      upiId: 'aryan@okicici',
      contactNumber: '+919876543210',
      shareContactNumber: true,
    };

    const result = serializeSearchUser(user);
    assert.deepEqual(result, {
      id: 'u1',
      publicId: 'SS-7K4P9Q',
      name: 'Aryan',
      username: 'aryan',
      avatar: 'https://example.com/a.png',
    });
    assert.equal('email' in result, false);
    assert.equal('upiId' in result, false);
    assert.equal('contactNumber' in result, false);
  });

  it('hides contact number from friends/roommates unless sharing is enabled', () => {
    const hidden = serializeConnectedUser({
      _id: 'u2',
      publicId: 'SS-ABC234',
      name: 'Mayur',
      username: 'mayur',
      upiId: 'mayur@ybl',
      contactNumber: '+919876543210',
      shareContactNumber: false,
    });
    assert.equal(hidden.upiId, 'mayur@ybl');
    assert.equal(hidden.contactNumber, '');

    const shared = serializeConnectedUser({
      _id: 'u2',
      publicId: 'SS-ABC234',
      name: 'Mayur',
      username: 'mayur',
      upiId: 'mayur@ybl',
      contactNumber: '+919876543210',
      shareContactNumber: true,
    });
    assert.equal(shared.contactNumber, '+919876543210');
  });

  it('masks deleted users as "Deleted user" with no personal details', () => {
    const deleted = serializeConnectedUser({
      _id: 'u3',
      name: 'Old Name',
      upiId: 'old@upi',
      contactNumber: '+919999999999',
      shareContactNumber: true,
      isDeleted: true,
    });
    assert.equal(deleted.name, 'Deleted user');
    assert.equal(deleted.upiId, '');
    assert.equal(deleted.contactNumber, '');
    assert.equal(serializeSearchUser({ _id: 'u3', isDeleted: true }), null);
  });

  it('uses a partial unique index on Room.joinCode for strings only (no null default)', () => {
    const indexes = Room.schema.indexes();
    const joinIdx = indexes.find(([fields]) => fields.joinCode === 1);
    assert.ok(joinIdx, 'Expected joinCode index on Room schema');
    assert.equal(joinIdx[1].unique, true);
    assert.deepEqual(joinIdx[1].partialFilterExpression, { joinCode: { $type: 'string' } });

    const r1 = new Room({ name: 'Direct', type: 'direct', createdBy: '507f1f77bcf86cd799439011' });
    const r2 = new Room({ name: 'Direct', type: 'direct', createdBy: '507f1f77bcf86cd799439012' });
    assert.equal(r1.joinCode, undefined);
    assert.equal(r2.joinCode, undefined);
  });
});
