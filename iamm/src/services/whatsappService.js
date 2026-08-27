//Propósito: Este es el comunicador directo con la API de WhatsApp. Contiene toda la lógica para enviar peticiones a los servidores de Meta. SIN ACCIONES AUN (otro lo activa messageHandler.js)
import sendToWhatsApp from "../services/httpRequest/sendToWhatsApp.js";  //para realizar peticiones HTTP

//este programa es activado por messageHandler.js allí se importa este
class WhatsAppService {
  async sendMessage(to, body, messageId) {
    const data = {
      messaging_product: 'whatsapp',
      to,
      text: { body },
    };
    await sendToWhatsApp(data);
  }

//para marcar mensaje como leido chulitos azules
  async markAsRead(messageId) {
    const data = {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    };
    await sendToWhatsApp(data);
  }

  // enviar interacción con botones
  async sendInteractiveButtons(to, BodyText, buttons) { //buttons:botones o acciones que preparare- to: neumero destino - BodyText: cuerpo de info
    const data = {
      messaging_product: 'whatsapp', //standar para ws, si fuera mesinger o instagram se pondria
      to,
      type: 'interactive', // porque espera interacción de user
      interactive: {
        type: 'button',
        body: { text: BodyText },
        action: { buttons: buttons }
      },
    }
    await sendToWhatsApp(data);
  }

  // enviar documentos de media
  async sendMediaMessage(to, type, mediaUrl, caption) {
    //filtrar por el tipo de dato primero
    const mediaObject = {};

    switch (type) {
      case 'image':
        mediaObject.image = { link: mediaUrl, caption: caption }
        break;
      case 'audio':
        mediaObject.audio = { link: mediaUrl }
        break;
      case 'video':
        mediaObject.video = { link: mediaUrl, caption: caption }
        break;
      case 'document':
        mediaObject.document = { link: mediaUrl, caption: caption, filename: 'iamm.pdf' }
        break;
      default:
        throw new Error('Not supported Media Type');
    }
    const data = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: type,
      ...mediaObject,
    };

    await sendToWhatsApp(data);
  }

  // construyo la estructura el api para enviar un contacto humano si se necesitara
  async sendContactMessage(to, contact) {
    const data = {
      messaging_product: 'whatsapp', //standar para ws, si fuera mesinger o instagram se pondria
      to,
      type: 'contacts', // se usa para enviar contactos
      contacts: [contact]
    };
    await sendToWhatsApp(data);
  }

  // ESTRUCTURA DEL API PARA ENVIAR EL TIPO UBICACION (location)
  async sendLocationMessage(to, latitude, longitude, name, address) {
    const data = {
      messaging_product: 'whatsapp', //standar para ws, si fuera mesinger o instagram se pondria
      to,
      type: 'location', // tipo ubicacion
      location: {
        latitude: latitude,
        longitude: longitude,
        name: name,
        address: address
      }
    };

    await sendToWhatsApp(data);
  }

}

export default new WhatsAppService();