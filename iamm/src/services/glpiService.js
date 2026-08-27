// src/services/GLPIService.js
import axios from 'axios';
import config from '../config/env.js';

class GLPIService {
  constructor() {
    this.apiUrl = config.GLPI_API_URL;
    this.appToken = config.GLPI_APP_TOKEN;
    this.userToken = config.GLPI_USER_TOKEN;
  }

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

  // (opcional) cerrar sesión
  async killSession(sessionToken) {
    if (!sessionToken) return;
    try {
      await axios.get(`${this.apiUrl}/killSession`, {
        headers: {
          'Content-Type': 'application/json',
          'Session-Token': sessionToken,
          'App-Token': this.appToken,
        },
      });
    } catch (e) {
      // no bloquear por esto
    }
  }

  // === NUEVO: obtener ticket por ID ===
  async getTicketById(ticketId) {
    const sessionToken = await this.initSession();
    if (!sessionToken) return null;

    try {
      // expand_dropdowns intenta devolver nombres legibles de cat/status/etc. si el API lo soporta
      const url = `${this.apiUrl}/Ticket/${ticketId}?expand_dropdowns=true`;
      const response = await axios.get(url, {
        headers: {
          'Content-Type': 'application/json',
          'Session-Token': sessionToken,
          'App-Token': this.appToken,
        },
      });
      return response.data; // objeto ticket
    } catch (error) {
      // si no existe, GLPI enviará 404
      console.error('Error obteniendo ticket:', error.response?.data || error.message);
      return null;
    } finally {
      await this.killSession(sessionToken);
    }
  }

  // === NUEVO: formatear respuesta para WhatsApp ===
  formatTicketForWhatsapp(ticket) {
    if (!ticket || !ticket.id) {
      return 'No encontré información de ese ticket.';
    }

    // mapeos típicos (en GLPI clásico: 1..6 para status; 1..5 para prioridad/impacto/urgencia)
    const statusMap = {
      1: 'Nuevo',
      2: 'En proceso (Asignado)',
      3: 'En proceso (Planificado)',
      4: 'En espera',
      5: 'Resuelto',
      6: 'Cerrado'
    };
    const levelMap = {
      1: 'Muy Bajo',
      2: 'Bajo',
      3: 'Medio',
      4: 'Alto',
      5: 'Muy Alto'
    };

    // Algunos GLPI devuelven texto ya expandido; si no, usamos mapas
    const statusText   = ticket.status_name || statusMap[ticket.status] || `${ticket.status || '-'}`;
    const impactText   = ticket.impact_name || levelMap[ticket.impact] || `${ticket.impact || '-'}`;
    const urgencyText  = ticket.urgency_name || levelMap[ticket.urgency] || `${ticket.urgency || '-'}`;
    const priorityText = ticket.priority_name || levelMap[ticket.priority] || `${ticket.priority || '-'}`;
    const category     = ticket.itilcategories_name || ticket.itilcategories_id || '-';
    const entity       = ticket.entities_name || ticket.entities_id || '-';

    const name    = ticket.name || '(Sin título)';
    const content = (ticket.content || '').trim() || '(Sin descripción)';

    // Fechas comunes (si no existen, muestra -)
    const date        = ticket.date || '-';
    const solveDate   = ticket.solvedate || '-';
    const closeDate   = ticket.closedate || '-';
    const timeToRes   = ticket.time_to_resolve || '-';

    // Armado compacto para WhatsApp (máximo signal, mínimo ruido)
    return [
      `*Ticket #${ticket.id}*`,
      `*Asunto:* ${name}`,
      `*Estado:* ${statusText}`,
      `*Impacto/Urgencia/Prioridad:* ${impactText} / ${urgencyText} / ${priorityText}`,
      `*Categoría:* ${category}`,
      `*Entidad:* ${entity}`,
      `*Creado:* ${date}`,
      `*Resuelto:* ${solveDate}`,
      `*Cerrado:* ${closeDate}`,
      timeToRes !== '-' ? `*SLA (time_to_resolve):* ${timeToRes}` : null,
      '',
      `*Descripción:*`,
      content.length > 1800 ? content.slice(0, 1800) + '…' : content
    ].filter(Boolean).join('\n');
  }

  // === (ya lo tenías) Crear ticket ===
  async createTicket(question, answer, userName, userPhone) {
    const sessionToken = await this.initSession();
    if (!sessionToken) return null;

    const ticketData = {
      input: {
        name: `Nuevo Caso WhatsApp - ${userName}: ${question.substring(0, 40)}...`,
        content:
          `Usuario: ${userName}\n` +
          `Teléfono: ${userPhone}\n\n` +
          `--- Conversación ---\n` +
          `Consulta: ${question}\n\n` +
          `Respuesta IA: ${answer}`,
        type: 2,
        itilcategories_id: 0,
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
      return response.data;
    } catch (error) {
      console.error('Error al crear el ticket en GLPI:', error.response?.data || error.message);
      return null;
    } finally {
      await this.killSession(sessionToken);
    }
  }
}

export default new GLPIService();
