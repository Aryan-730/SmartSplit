/**
 * Server-enforced visibility helpers.
 * - Search: only name, username, avatar, publicId (never email, UPI, contact)
 * - Friends & roommates: adds upiId; adds contactNumber ONLY if shareContactNumber is true
 * - Self: full safe profile including email and settings
 */

export function serializeSearchUser(user) {
  if (!user || user.isDeleted) return null;
  return {
    id: user._id || user.id,
    publicId: user.publicId,
    name: user.name,
    username: user.username,
    avatar: user.avatar || '',
  };
}

export function serializeConnectedUser(user) {
  if (!user) return null;
  if (user.isDeleted) {
    return {
      id: user._id || user.id,
      name: 'Deleted user',
      username: 'deleted',
      avatar: '',
      upiId: '',
      contactNumber: '',
      isDeleted: true,
    };
  }
  return {
    id: user._id || user.id,
    publicId: user.publicId,
    name: user.name,
    username: user.username,
    avatar: user.avatar || '',
    upiId: user.upiId || '',
    contactNumber: user.shareContactNumber ? user.contactNumber || '' : '',
  };
}
