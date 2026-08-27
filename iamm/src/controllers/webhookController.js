//Propósito: intermediario entre las rutas y la lógica de servicio, maneja las peticiones (req) y respuestas (res) HTTP.
import config from '../config/env.js';
import messageHandler from '../services/messageHandler.js';

class WebhookController {
  //Maneja la solicitud POST que Meta envía cuando llega un nuevo mensaje
  async handleIncoming(req, res) {
    //escucha las peticiones que llegan al webhook e invoca a handleIncomingMessage para que procese si hay mensajes nuevos
    const message = req.body.entry?.[0]?.changes[0]?.value?.messages?.[0];
    //extraigo la información del usuario que me envia mensajes para utilizarla
    const senderInfo = req.body.entry?.[0]?.changes[0]?.value?.contacts?.[0];
    if (message) {
      await messageHandler.handleIncomingMessage(message, senderInfo);
    }
    res.sendStatus(200);
  }

  //GET verifica quue los datos de conexión a meta sean correctos
  verifyWebhook(req, res) {
    const mode = req.query['hub.mode'];//confirma que esté subscrito
    const token = req.query['hub.verify_token'];//que el token sea correcto
    const challenge = req.query['hub.challenge'];//si está bien esto lo envia a 200

    if (mode === 'subscribe' && token === config.WEBHOOK_VERIFY_TOKEN) {
      res.status(200).send(challenge);
      console.log('Webhook verified successfully!');
    } else {
      res.sendStatus(403);
    }
  }
}

export default new WebhookController();