import express from 'express';

import { gerenciarExclusoes } from '../middlewares/permissoes.js';
import { verificarCsrf } from '../middlewares/csrf.js';
import TermoController from '../controllers/TermoController.js';
import { uploadDocumento } from '../config/upload.js';
import { autenticado, autorizar } from '../middlewares/autenticacao.js';
import { carregarTermoVinculado, responsavelPeloSeguro } from '../middlewares/termo.js';

const router = express.Router();
router.get('/termos', autenticado, TermoController.listar);
router.post(
  '/termos',
  autenticado,
  autorizar('ESTUDANTE'),
  verificarCsrf,
  TermoController.solicitar
);
router.post(
  '/termos/:id/documentos',
  autenticado,
  autorizar('ESTUDANTE', 'EMPRESA', 'ADMIN'),
  carregarTermoVinculado,
  uploadDocumento.single('documento'),
  verificarCsrf,
  TermoController.enviarDocumento
);
router.post(
  '/termos/:id/seguro',
  autenticado,
  autorizar('ADMIN', 'EMPRESA'),
  carregarTermoVinculado,
  responsavelPeloSeguro,
  uploadDocumento.single('apolice'),
  verificarCsrf,
  TermoController.salvarSeguro
);
router.get(
  '/termos/:id/seguro/apolice-pendente',
  autenticado,
  carregarTermoVinculado,
  TermoController.apolicePendente
);
router.post(
  '/termos/:id/tce-assinado',
  autenticado,
  autorizar('ESTUDANTE'),
  carregarTermoVinculado,
  uploadDocumento.single('tceAssinado'),
  verificarCsrf,
  TermoController.enviarTceAssinado
);
router.post(
  '/termos/:id/enviar-analise',
  autenticado,
  autorizar('ESTUDANTE'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.enviarAnalise
);
router.get('/termos/documentos/:documentoId', autenticado, TermoController.documento);
router.get('/termos/:id/tce-assinado', autenticado, TermoController.tceAssinado);
router.post(
  '/termos/:id/analisar',
  autenticado,
  autorizar('ADMIN'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.analisar
);
router.post(
  '/termos/:id/iniciar',
  autenticado,
  autorizar('ADMIN'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.iniciar
);
router.post(
  '/termos/:id/documentos/:documentoId/validar',
  autenticado,
  autorizar('ADMIN'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.validarDocumento
);
router.post(
  '/termos/:id/encerrar',
  autenticado,
  autorizar('ADMIN'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.encerrar
);
router.post(
  '/termos/:id/rescindir',
  autenticado,
  autorizar('ADMIN'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.rescindir
);
router.post(
  '/termos/:id/corrigir',
  autenticado,
  autorizar('ESTUDANTE'),
  carregarTermoVinculado,
  verificarCsrf,
  TermoController.corrigirRascunho
);
router.post(
  '/termos/:id/aditivos',
  autenticado,
  autorizar('ADMIN'),
  gerenciarExclusoes,
  carregarTermoVinculado,
  uploadDocumento.fields([
    { name: 'aditivo', maxCount: 1 },
    { name: 'autorizacao', maxCount: 1 }
  ]),
  verificarCsrf,
  TermoController.registrarAditivo
);
router.use(TermoController.erroUpload);
export default router;
