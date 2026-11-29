import express from 'express';

import { verificarCsrf } from '../middlewares/csrf.js';
import AvaliacaoController from '../controllers/AvaliacaoController.js';
import { autenticado, autorizar } from '../middlewares/autenticacao.js';

const router = express.Router();
router.get('/avaliacoes', autenticado, AvaliacaoController.listar);
router.post(
  '/avaliacoes',
  autenticado,
  autorizar('ESTUDANTE', 'EMPRESA'),
  verificarCsrf,
  AvaliacaoController.criar
);
router.get(
  '/avaliacoes/:id/editar',
  autenticado,
  autorizar('ESTUDANTE', 'EMPRESA'),
  AvaliacaoController.editar
);
router.post(
  '/avaliacoes/:id/editar',
  autenticado,
  autorizar('ESTUDANTE', 'EMPRESA'),
  verificarCsrf,
  AvaliacaoController.atualizar
);
export default router;
