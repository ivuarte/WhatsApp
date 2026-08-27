import axios from 'axios';
//import config from '../config/env.js';

class RetellService {
  constructor() {
    this.apiUrl = 'https://api.retellai.com/v2/create-phone-call';
    this.apiKey = 'key_b5a505c8e3a8555fd4b7384431e1'; // Por seguridad, esto debería estar en tu archivo .env
  }

  /**
   * Inicia una llamada al usuario y utiliza un agente de transferencia para conectar con un ingeniero.
   * @param {string} userPhone El número del cliente que inició el chat (destino inicial).
   * @param {string} agentPhone El número del ingeniero al que se transferirá la llamada.
   * @param {string} retellPhone El número de Retell que origina la llamada.
   */
  async createBridgedCall(userPhone, agentPhone, retellPhone) {
    if (!this.apiKey) {
      console.error("Error: La API Key de Retell no está configurada.");
      return null;
    }

    const callData = {
      from_number: retellPhone,
      to_number: userPhone, 
      
      // Especifica el ID de tu nuevo "Agente de Transferencia".
      agent_id: "agent_edbbb7c77bd72790b715fb4e11",

      // El agente usará esta variable en su herramienta de transferencia.
      retell_llm_dynamic_variables: {
        numero_ingeniero: agentPhone 
      }
    };

    try {
      console.log(`Iniciando llamada de transferencia. Llamando a ${userPhone} para luego conectar con ${agentPhone}`);
      
      const response = await axios.post(this.apiUrl, callData, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('Llamada de transferencia iniciada con éxito:', response.data);
      return response.data;

    } catch (error) {
      console.error('Error al crear la llamada de transferencia:', error.response?.data || error.message);
      return null;
    }
  }
}

export default new RetellService();