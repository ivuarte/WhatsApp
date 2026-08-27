import axios from 'axios';
import config from '../config/env.js';

class GLPIService {
  constructor() {
    this.apiUrl = config.GLPI_API_URL;
    this.appToken = config.GLPI_APP_TOKEN;
    this.userToken = config.GLPI_USER_TOKEN;
  }

  // Obtiene un token de sesión temporal para realizar acciones
  async initSession() {
    try {
      const response = await axios.get(`${this.apiUrl}/initSession`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `user_token ${this.userToken}`,
          'App-Token': this.appToken,
        },
      });
      return response.data.session_token;
    } catch (error) {
      console.error('Error al iniciar sesión en GLPI:', error.response?.data || error.message);
      return null;
    }
  }

  // Crea un ticket en GLPI
  async createTicket(question, answer, userName, userPhone) {
    const sessionToken = await this.initSession();
    if (!sessionToken) {
      return null; // No se pudo iniciar sesión
    }

    const ticketData = {
      input: {
        name: `Nuevo Caso WhatsApp - ${userName}: ${question.substring(0, 40)}...`, // Título del ticket
        content: `Usuario: ${userName}\n` +
                 `Teléfono: ${userPhone}\n\n` +
                 `--- Conversación ---\n` +
                 `Consulta: ${question}\n\n` +
                 `Respuesta IA: ${answer}`, // Cuerpo del ticket
        type: 2, // 1 para Petición, 2 para Incidente
        itilcategories_id: 0, // ID de la categoría (0 es la raíz por defecto)
      },
    };

    try {
      const response = await axios.post(`${this.apiUrl}/Ticket`, ticketData, {
        headers: {
          'Content-Type': 'application/json',
          'Session-Token': sessionToken,
          'App-Token': this.appToken,
        },
      });
      console.log('Ticket creado en GLPI:', response.data);
      return response.data; // Devuelve el ticket creado { id, message }
    } catch (error) {
      console.error('Error al crear el ticket en GLPI:', error.response?.data || error.message);
      return null;
    }
  }
}

export default new GLPIService();