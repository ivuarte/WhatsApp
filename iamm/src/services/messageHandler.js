//Propósito: Contiene la lógica de negocio sobre qué hacer cuando llega un mensaje.
import whatsappService from './whatsappService.js';
import appendToSheet from './googleSheetsService.js'; 
import openAiService from './openAiService.js';
import glpiService from './glpiService.js';
import databaseService from './databaseService.js';
import retellService from './retellService.js';

//para estraer el ID del ticket de un mensaje de texto
function extractTicketIdFromText(text) {
  if (!text) return null;
  const s = String(text).trim();

  // Patrones soportados (insensibles a mayúsculas):
  // "caso 42111", "ticket 42111", "id 42111", "#42111", "42111"
  // Admite espacios opcionales y # opcional
  // Toma el primer número de 3+ dígitos
  const m =
    s.match(/\b(?:caso|ticket|id)?\s*#?\s*(\d{3,})\b/i) ||
    s.match(/^\s*#?(\d{3,})\s*$/);

  return m ? m[1] : null;
}


class MessageHandler {//DESDE EL CONTROLADOR DEL WEBHOOK ESTÁ ESCUCHANDO EL MENSAJE
  
  constructor() {
    // constructor para flujo de agendar para ir agregandole los estados conforme se hacen las preguntas.
    this.appointmentState = {};
    this.assistandState = {}; // inicializacion stado para GPT
  }
  // agregamos el senderInfo para que sepa el nombre del user el cual viene del controlador
  async handleIncomingMessage(message, senderInfo) {
    //las opciones que escribirá e usuario para activar los elementod de media
    const mediakeywords = ["video", "imagen", "audio", "pdf"];
    //Verifica si el mensaje es de tipo texto
    if (message?.type === 'text') {
      // estandarizar los mnsajes en minuscula sin espacios
      const incomingMessage = message.text.body.toLowerCase().trim(); 
      //si aplica para un saludo del template
      if(this.isGreeting(incomingMessage)){
        //si aplica espera y envia el mensage bienvenida, le pasamos senderInfo para que tenga el name del user
        await this.senWelcomeMessage(message.from, message.id, senderInfo);
        await this.sendWelcomeMenu(message.from);
      } else if (mediakeywords.includes(incomingMessage.toLowerCase().trim())) {
        await this.sendMedia(message.from, incomingMessage);
      }else {
        // 1) ¿El usuario pidió un ticket?
        const ticketId = extractTicketIdFromText(message.text.body);
        if (ticketId) {
          const ticket = await glpiService.getTicketById(ticketId);
          if (!ticket) {
            await whatsappService.sendMessage(
              message.from,
              `No encontré el ticket #${ticketId} o no está accesible.`,
              message.id
            );
            await whatsappService.markAsRead(message.id);
            return;
          }
          const formatted = glpiService.formatTicketForWhatsapp(ticket);
          await whatsappService.sendMessage(message.from, formatted, message.id);
          await whatsappService.markAsRead(message.id);
          return; // importante: ya respondimos el caso
        }

        // 2) Si no es ticket, seguimos con tus flujos existentes:
        if (this.appointmentState[message.from]) {
          await this.handleAppointmentFlow(message.from, incomingMessage, senderInfo);

        } else if (this.assistandState[message.from]) {
          await this.handleAssistandFlow(message.from, incomingMessage);

        } else {
          // respuesta simple por defecto
          const response = `Me Enviaste: ${message.text.body}`;
          await whatsappService.sendMessage(message.from, response, message.id);
        }
      }
      await whatsappService.markAsRead(message.id);//para marcar mensaje como leido chulitos azules
    } else if (message?.type === 'interactive') { //Para los menus
      const option = message?.interactive?.button_reply?.id; // id de cada caso del MENU
      await this.handleMenuOption(message.from, option, senderInfo);
      await whatsappService.markAsRead(message.id);
    }
  }

  isGreeting(message) {
    const normalizedMessage = this.normalizeText(message);
    //saludos del usuario posibles con los cuales inicializaria la aplicacion
    const greetings = ["hola", "hi", "hello", "buen dia", "buenos dias", "buenas tardes", "buenas noches", "que tal", "hey", "epa", "buenas"];
    //si alguno de los templates usadon en el saludo está incluido en el mensaje desencadenamos algo
    // return greetings.includes(message); //RETORNA UN BOLEANO coinsidencia exacta
    return greetings.some(greeting => normalizedMessage.includes(greeting)); //busca si el mensaje contiene alguna de las palabras
  }
  normalizeText(text) {
    return text
      .toLowerCase()
      .normalize("NFD") // Separa caracteres de acentos
      .replace(/[\u0300-\u036f]/g, ""); // Elimina los acentos
  }


  getSenderName(senderInfo) { //recibe como parámetro la información del usuario y extraigo su nombre
    //si no encuentra el nombre, envio el id del ws y si tampoco lo encuentra envio por default la palabra ingeniero
        const fullName = senderInfo.profile?.name;

    // 1. Primero, verificar si existe un nombre de perfil.
    if (fullName) {
      const words = fullName.split(' ');
      // 2. Ahora, verificar si el nombre parece una frase (más de 2 palabras o muy largo).
      const isPhrase = words.length > 2 || fullName.length > 20;
      // 3. Si NO es una frase, entonces sí tomamos el primer nombre.
      if (!isPhrase) {
        return words[0];
      }
    }
    // 4. Si no hay nombre de perfil O si el nombre es una frase,
    // usamos el ID de WhatsApp o el valor por defecto
    return senderInfo.wa_id || "Ingeniero";
  }

    //agrego la constante namedentro de async senWelcomeMessage extraída de la función anterior y por ultimo la paso como variable al mensaje de bienvenida
  async senWelcomeMessage(to, messageId, senderInfo) {
    const name = this.getSenderName(senderInfo)
    const welcomeMessage = `Hola ${name}, Bienvenido a IAMMTECHS ¿En qué puedo ayudarte hoy?`;
    await whatsappService.sendMessage(to, welcomeMessage, messageId);
  }

  //estructura delmenu inicial
  async sendWelcomeMenu(to) {
    const menuMessage = "Elige una Opción"
    const buttons = [ // por tema de UX whatsapp solo permite 3 opciones max en botones
      {
        type: 'reply', reply: { id: 'option_1', title: 'Agendar' }
      },
      {
        type: 'reply', reply: { id: 'option_2', title: 'Asesoria Comercial' }
      },
      {
        type: 'reply', reply: { id: 'option_3', title: 'Ubicación' }
      }
    ];

    await whatsappService.sendInteractiveButtons(to, menuMessage, buttons)

  }
  //controlador del MENU
  async handleMenuOption(to, option, senderInfo) {
    const userName = this.getSenderName(senderInfo)
    console.log(option)
    let response; //para guardar la respuesta de la opcion
    switch (option) {
      case 'option_1':
        this.appointmentState[to] = {step: 'email'} //inicializo el state del constructor
        response = `${userName} Por favor ingresa tu correo:`;
        break;
      case 'option_2':
        this.assistandState[to] = { step: 'question' };
        response = "Realiza tu consulta";
        break;
      case 'option_3':
        response = 'Te esperamos en nuestra sucursal';
        await this.sendLocation(to);
        break;
      case 'option_4': // "Si, Gracias"
        response = "¡De nada! Si necesitas algo más, no dudes en escribir.";
        delete this.assistandState[to]; // Limpiamos el estado
        break;
      case 'option_5': // 'Crear caso en GLPI'
        const conversationState = this.assistandState[to];
        if (conversationState && conversationState.lastQuestion) {
          response = "Entendido, creando tu caso en GLPI con la última conversación...";
          await whatsappService.sendMessage(to, response); // Mensaje de espera

          const ticket = await glpiService.createTicket(
            conversationState.lastQuestion,
            conversationState.lastAnswer,
            userName, // <-- El nombre del usuario que ya tenemos disponible en esta funcion
            to
          );

          if (ticket && ticket.id) {
            response = `¡Listo! Se ha creado tu caso en GLPI con el ID: ${ticket.id}. Un ingeniero se pondrá en contacto pronto.`;
          } else {
            response = 'Hubo un error al crear tu caso. Por favor, intenta de nuevo o contacta a un ingeniero directamente.';
          }
          delete this.assistandState[to]; // Limpiamos el estado
        } else {
          response = "No hay una conversación reciente para registrar. Por favor, realiza una consulta primero.";
        }
        break;

      case 'option_6':
        response = 'Si es un incidente critico, te invitamos a contactar la linea de soporte'
        await this.sendContact(to);
        await whatsappService.sendMessage(to, "¡Entendido! Buscando un ingeniero disponible para conectarte por teléfono. Un momento...");

        // 2. Buscar un ingeniero disponible
        const agent = await databaseService.findAvailableAgent();

        if (agent && agent.Contacto) {
          // 3. Si se encuentra, iniciar la llamada
          const userPhoneNumber = `+${to}`; // Asumiendo que 'to' es el número sin el '+'
          const agentPhoneNumber = `+57${agent.Contacto}`; // `+57${agent.Contacto}`; Número del ingeniero de la BD Asegúrate de que el formato sea E.164 (+[código país][número])
          const retellPhoneNumber = '+573009140525';

          const callResult = await retellService.createBridgedCall(userPhoneNumber, agentPhoneNumber, retellPhoneNumber);

          if (callResult) {
            // Si la API de Retell responde con éxito, no necesitas enviar otro mensaje.
            // La llamada se encargará de todo.
            console.log("La conexión telefónica se ha solicitado correctamente.");
            return; // Salimos para no enviar el mensaje de 'response' por defecto.
          } else {
            // Si la API de Retell falla
            response = 'En este momento no pudimos procesar tu solicitud de llamada. Por favor, intenta de nuevo más tarde.';
          }
        } else {
          // 4. Si no se encuentra un ingeniero
          response = 'Lo sentimos, todos nuestros ingenieros están ocupados. Por favor, intenta en unos minutos o crea un ticket en GLPI.';
        }
        break;
      default:
        response = 'lo siento no entendí la selección por favor intenta de nuevo';
    }
    await whatsappService.sendMessage(to, response);
  }

  async sendMedia_last (to) {
    //construir el envio de la informacion del tipo media para enviar al servicio sendMediaMessage()
    //EN AUDIO SE PODRIA INTEGRAR UNA IA

    // const mediaUrl = 'https://s3.amazonaws.com/gndx.dev/medpet-audio.aac';
    const mediaUrl = 'https://drive.google.com/uc?export=download&id=1vUFcxLcTMXga5SVd8JYa4y7Fx8yUozaP';
    const caption = 'Podcast IAMMTECHS';
    const type = 'audio';

    // const mediaUrl = 'https://s3.amazonaws.com/gndx.dev/medpet-imagen.png';
    //const mediaUrl = 'https://glpi.iammtechs.com/pics/horario.png';
    //const caption = 'LOGO IAMMTECHS';
    //const type = 'image';

    // const mediaUrl = 'https://s3.amazonaws.com/gndx.dev/medpet-video.mp4';
    // const mediaUrl = 'https://s3.amazonaws.com/gndx.dev/medpet-video.mp4';
    // const caption = '¡Esto es una video!';
    // const type = 'video';

    // const mediaUrl = 'https://s3.amazonaws.com/gndx.dev/medpet-file.pdf';
    //const mediaUrl = 'https://drive.google.com/uc?export=download&id=1qcJOwVrLv8coSdTmlhu4fhNhvDoG8qSb';
    //const caption = '¿Quiénes somos?';
    //const type = 'document';

    await whatsappService.sendMediaMessage(to, type, mediaUrl, caption)
  }
  //enviar archivos de la empresa
  async sendMedia (to, incomingMessage) {
    let mediaUrl = "";
    let caption = "";
    let type = "";

    switch (incomingMessage) {
      case "imagen":
        mediaUrl = 'https://glpi.iammtechs.com/pics/horario.png';
        caption = 'LOGO IAMMTECHS';
        type = 'image';
        break;
      case "audio":
        mediaUrl = 'https://drive.google.com/uc?export=download&id=1vUFcxLcTMXga5SVd8JYa4y7Fx8yUozaP';
        caption = 'Podcast IAMMTECHS';
        type = 'audio';
        break;
      case "pdf":
        mediaUrl = 'https://drive.google.com/uc?export=download&id=1qcJOwVrLv8coSdTmlhu4fhNhvDoG8qSb';
        caption = '¿Quiénes somos?';
        type = 'document';
        break;
      case "video":
        mediaUrl = 'https://s3.amazonaws.com/gndx.dev/medpet-video.mp4';
        caption = 'video';
        type = 'video';
        break;
      default:
    }
    await whatsappService.sendMediaMessage(to, type, mediaUrl, caption)
  }

//proceso de completado y envio de sita a sheet
  completeAppointment (to, senderInfo) {
    const name = this.getSenderName(senderInfo)
    const appointment = this.appointmentState[to]; //hago una copia de los datos del constructor
    delete this.appointmentState[to]; // luego de la copia los borro para libear el constructor

    const userData = [
      to,
      name,
      appointment.email,
      appointment.userArea,
      appointment.userDevice,
      appointment.reason,
      new Date().toISOString()
    ]

    appendToSheet(userData); //aca envio la data a las funciones de googleSheetsService.js
    //console.log(userData);

    return `¡Gracias! Hemos agendado tu solicitud de soporte. Resumen:
    Nombre: ${name}
    Correo: ${appointment.email}
    Area: ${appointment.userArea}
    Dispositivo Relacionado: ${appointment.userDevice}
    Motivo: ${appointment.reason}
    
    Nos pondremos en contacto`
  }

  //flujo del menu para crear la sita y tomar sus datos
  async handleAppointmentFlow(to, message, senderInfo) {
    const state = this.appointmentState[to]; //aca inicia el constructor y state ira agregando las respuestas
    let response;

    switch (state.step) {
      case 'email':
        state.email = message;
        state.step = 'userArea';
        response = "A qué area pertenece tu solicitud de soporte?"
        break;
      case 'userArea':
        state.userArea = message;
        state.step = 'userDevice';
        response = 'Qué tipo de equipo está relacionado a tu solicitud?'
        break;
      case 'userDevice':
        state.userDevice = message;
        state.step = 'reason';
        response = '¿Cuál es el motivo de la Consulta?';
        break;
      case 'reason': // Se ejecuta cuando el usuario envía el motivo
        state.reason = message;
        response = this.completeAppointment(to, senderInfo);
        break;
    
      default: // Por si algo sale mal
        response = "Lo siento, hubo un error en el flujo. Por favor, intenta de nuevo."
        delete this.appointmentState[to];
        break;
    }
    await whatsappService.sendMessage(to, response);
  }
  
  //para la IA lo que la iniciara y lo que respondera luego de openIA
  async handleAssistandFlow(to, message) {
    const state = this.assistandState[to]; //estado para que no mescle la informacion de otros usuarios (to) logica de gabinetes, solo abre el cabinete de ese user si ya habia hablado
    let response

    
    const menuMessage = "¿La respuesta fue de tu ayuda?"
    const buttons = [
      { type: 'reply', reply: { id: 'option_4', title: "Si, Gracias" } },
      { type: 'reply', reply: { id: 'option_5', title: 'Crea un Ticket' } },
      { type: 'reply', reply: { id: 'option_6', title: 'Contactar Asesor'}} 
    ];

    if (state.step === 'question') {
      response = await openAiService(message);
      // --- GUARDA LA CONVERSACIÓN EN EL ESTADO ---
      state.lastQuestion = message;
      state.lastAnswer = response;
    }

    // No borramos el estado aquí para poder usarlo si el usuario crea un caso
    // delete this.assistandState[to] 
    await whatsappService.sendMessage(to, response);
    await whatsappService.sendInteractiveButtons(to, menuMessage, buttons);

  }

  //estructura para enviar un contacto
  async sendContact(to) {
    // 1. Busca un agente disponible en la base de datos
    const agent = await databaseService.findAvailableAgent();

    // 2. Si se encuentra un agente, construye y envía su contacto
    if (agent && agent.Contacto) {
      const contact = {
        addresses: [
          { street: "Av El dorado", city: "Bogota", state: "Cundinamarca", zip: "12345", country: "Colombia", country_code: "CO", type: "WORK" }
        ],
        emails: [{ email: "contactenos@iammtechs.com", type: "WORK" }],
        name: {
          formatted_name: agent.Nombre,
          first_name: agent.Nombre.split(' ')[0], // Toma el primer nombre
          last_name: "Soporte IAMMTECHS",
          middle_name: "", suffix: "", prefix: ""
        },
        org: { company: "IAMMTECHS", department: "Mesa De Ayuda", title: "Ingeniero de Soporte" },
        phones: [
          {
            phone: `+57${agent.Contacto}`, // Añade el prefijo de Colombia
            wa_id: `57${agent.Contacto}`,  // Añade el prefijo de Colombia
            type: "WORK"
          }
        ],
        urls: [{ url: "https://glpi.iammtechs.com/inicio.html", type: "WORK" }]
      };

      await whatsappService.sendContactMessage(to, contact);

    } else {
      // 3. Si no se encuentra un agente, envía un mensaje de respaldo
      const fallbackMessage = "En este momento, todos nuestros ingenieros se encuentran ocupados. Por favor, intenta de nuevo en unos minutos o crea un caso en GLPI.";
      await whatsappService.sendMessage(to, fallbackMessage);
    }
  }

  //copartir ubicacion si el usuario lo pulsa en el menu
  async sendLocation(to) {
    const latitude = 7.0548507;
    const longitude = -73.8419022
    const name = 'IAMMTECHS COLOMBIA'
    const address = 'TV35 #1 - 28, SIMON BOLIVAR, BARRANCABERMEJA'

    //invoco a la estructura del api de ws para enviar location
    await whatsappService.sendLocationMessage(to,latitude,longitude,name,address)
  }


}

export default new MessageHandler();