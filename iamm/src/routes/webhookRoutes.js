//Propósito: Define las rutas o endpoints de la API relacionados con el webhook
import express from 'express';
import webhookController from '../controllers/webhookController.js';

const router = express.Router();

router.post('/webhook', webhookController.handleIncoming);
router.get('/webhook', webhookController.verifyWebhook);

export default router;