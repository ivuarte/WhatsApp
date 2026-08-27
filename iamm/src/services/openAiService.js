import OpenAI from "openai";
import config from "../config/env.js";
import {QdrantClient} from '@qdrant/qdrant-js';

const client = new OpenAI({
    apiKey: config.CHATGPT_API_KEY,
});

const qdrantClient = new QdrantClient({ url: 'http://localhost:6333' });


//SERVICIO CON EL CUAL ENVIARA EL MENSAJE DEL USER Y RETORNA LA RESPUESTA DE GPT
const openAiService = async (message) => {
    try {
        // --- PASO 1: CREAR EMBEDDING DE LA PREGUNTA ---
        const embeddingResponse = await client.embeddings.create({
            model: "text-embedding-3-small",
            input: message,
        });
        const userMessageVector = embeddingResponse.data[0].embedding;

        // --- PASO 2: BUSCAR EN QDRANT ---
        const searchResult = await qdrantClient.search('testrac01', { // nombre de colección donde esta la data
            vector: userMessageVector,
            limit: 3,
            with_payload: true,
        });
        // --- LOG DE DEPURACIÓN 1: MIRA QUÉ ENCONTRÓ QDRANT ---
        //console.log('--- RESULTADO DE QDRANT ---:', JSON.stringify(searchResult, null, 2));


        const systemPrompt = `
            Eres un asistente preciso y eficiente. Tu única tarea es responder las preguntas del usuario basándote estricta y únicamente en el CONTEXTO proporcionado.
            Extrae la información relevante del CONTEXTO para formular una respuesta completa.
            Si la información solicitada no se encuentra en el CONTEXTO, responde claramente que no encontraste los datos.
        `;

        
        const context = searchResult
            .map(result => result.payload.content) // payload tenga el campo 'content'
            .join("\n---\n");
            // --- LOG DE DEPURACIÓN 2: MIRA QUÉ CONTEXTO SE ENVÍA A LA IA ---
        console.log('--- CONTEXTO ENVIADO A LA IA ---:', context);

        // --- PASO 3: CONSTRUIR PROMPT Y LLAMAR A OPENAI ---
        const userPrompt = `Usando el siguiente CONTEXTO, responde la PREGUNTA DEL USUARIO.
            CONTEXTO:
            ${context}

            PREGUNTA DEL USUARIO:
            ${message}
        `;


        const response = await client.chat.completions.create({
            messages: [{ 
                role: 'system', content: systemPrompt  
            }, 
            { 
                role: 'user', content: userPrompt 
            }],
            model: 'gpt-4o-mini'
        });
        // el response de GPT es grande, aca filtro lo que me interesa, la respuesta limpia
        return response.choices[0].message.content; 
    } catch (error) {
        console.error(error);
    }
}

export default openAiService;