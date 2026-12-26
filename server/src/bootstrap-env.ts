import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const rootEnv = path.resolve(__dirname, '../../.env');
const cwdEnv = path.resolve(process.cwd(), '.env');

if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}
if (cwdEnv !== rootEnv && fs.existsSync(cwdEnv)) {
  dotenv.config({ path: cwdEnv });
}
