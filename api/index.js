import 'dotenv/config';

import app from '../app.js';
import { conectarBanco } from '../config/conexao.js';
import { garantirCampusBage } from '../utils/campus.js';

await conectarBanco();
await garantirCampusBage();
export default app;
