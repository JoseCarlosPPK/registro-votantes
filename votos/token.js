'use strict';

const crypto = require('node:crypto');

function generateToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') {
    return false;
  }

  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function extractBearerToken(req) {
  const header = typeof req?.get === 'function' ? req.get('authorization') : undefined;
  if (!header) {
    return null;
  }

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

function isAuthorized(req, expectedToken) {
  const provided = extractBearerToken(req);
  return provided !== null && safeEqual(provided, expectedToken);
}

module.exports = {
  generateToken,
  safeEqual,
  extractBearerToken,
  isAuthorized,
};
