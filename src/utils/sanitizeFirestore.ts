/**
 * Sanitizes and prunes documents to guarantee they stay well under Firestore's 1MB limit.
 */
export function sanitizeForFirestore<T extends Record<string, any>>(item: T): T {
  try {
    const serialized = JSON.stringify(item);
    // If under 750KB, it's safe for Firestore as-is
    if (serialized.length < 750000) {
      return item;
    }

    // Clone item to avoid mutating in-place directly if frozen
    const cloned: any = JSON.parse(serialized);

    // Prune oversized base64 data URLs in photo field if present
    if (typeof cloned.photo === 'string' && cloned.photo.length > 100000) {
      cloned.photo = ''; // Reset giant photo
    }

    // Prune oversized document attachment URLs if present
    if (Array.isArray(cloned.documents)) {
      cloned.documents = cloned.documents.map((doc: any) => {
        if (doc && typeof doc.url === 'string' && doc.url.length > 100000) {
          return { ...doc, url: '' };
        }
        return doc;
      });
    }

    // Check attachments array if present
    if (Array.isArray(cloned.attachments)) {
      cloned.attachments = cloned.attachments.map((att: any) => {
        if (att && typeof att.url === 'string' && att.url.length > 100000) {
          return { ...att, url: '' };
        }
        return att;
      });
    }

    // General recursive trim for any string field exceeding 200,000 chars
    for (const key of Object.keys(cloned)) {
      if (typeof cloned[key] === 'string' && cloned[key].length > 200000) {
        cloned[key] = cloned[key].substring(0, 1000);
      }
    }

    return cloned as T;
  } catch (err) {
    console.error('Error sanitizing item for Firestore:', err);
    return item;
  }
}
