//Propósito: Gestion de variables de entorno
import dotenv from 'dotenv';

dotenv.config();

export default { //si quiero poner valores por default separalo con ||
  WEBHOOK_VERIFY_TOKEN: process.env.WEBHOOK_VERIFY_TOKEN,
  API_TOKEN: process.env.API_TOKEN,
  BUSINESS_PHONE: process.env.BUSINESS_PHONE,
  API_VERSION: process.env.API_VERSION,
  PORT: process.env.PORT || 3000,
  CHATGPT_API_KEY: process.env.CHATGPT_API_KEY,
  GLPI_API_URL: process.env.GLPI_API_URL,
  GLPI_USER_TOKEN: process.env.GLPI_USER_TOKEN,
  GLPI_APP_TOKEN: process.env.GLPI_APP_TOKEN,
  DB_HOST: process.env.DB_HOST,
  DB_USER: process.env.DB_USER,
  DB_PASSWORD: process.env.DB_PASSWORD,
  DB_DATABASE: process.env.DB_DATABASE,
  DB_PORT: process.env.DB_PORT || 3306,
};