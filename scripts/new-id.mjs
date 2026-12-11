#!/usr/bin/env node
/** Generate permanent opaque ids:  node scripts/new-id.mjs mod 3   → three mod_… ids */
import { randomBytes } from 'node:crypto';
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZabcdefghijkmnpqrstuvwxyz';
const [prefix = 'mod', n = '1'] = process.argv.slice(2);
for (let i = 0; i < Number(n); i++) console.log(`${prefix}_${Array.from(randomBytes(14), (b) => ALPHABET[b % ALPHABET.length]).join('')}`);
