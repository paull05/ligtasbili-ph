import crypto from 'node:crypto';

const pepper = crypto.randomBytes(32).toString('hex');
const jwtAccess = crypto.randomBytes(32).toString('hex');
const jwtRefresh = crypto.randomBytes(32).toString('hex');

console.log('# Copy these unique production secrets into your hosting provider Environment Variables (or .env):');
console.log('# NEVER commit production secrets to Git!');
console.log('');
console.log(`HMAC_IDENTIFIER_PEPPER=${pepper}`);
console.log(`JWT_ACCESS_SECRET=${jwtAccess}`);
console.log(`JWT_REFRESH_SECRET=${jwtRefresh}`);
