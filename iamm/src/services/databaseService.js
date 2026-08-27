// src/services/databaseService.js
import mysql from 'mysql2/promise';
import config from '../config/env.js';

class DatabaseService {
  constructor() {
    this.pool = mysql.createPool({
      host: config.DB_HOST,
      user: config.DB_USER,
      password: config.DB_PASSWORD,
      database: config.DB_DATABASE,
      port: config.DB_PORT,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }

  // Busca un ingeniero disponible que tenga un contacto telefónico
  async findAvailableAgent() {
    try {
      const connection = await this.pool.getConnection();
      const query = `
        SELECT Nombre, Contacto 
        FROM disponibles 
        WHERE TipoComunicacion = 'Teléfono' 
          AND Disponible = 1 
          AND Contacto IS NOT NULL
        ORDER BY RAND() 
        LIMIT 1;
      `;
      const [rows] = await connection.execute(query);
      connection.release();

      if (rows.length > 0) {
        // Devuelve el primer (y único) resultado
        return rows[0]; 
      }
      return null; // No se encontró ningún agente disponible
    } catch (error) {
      console.error('Error al consultar la base de datos:', error);
      return null;
    }
  }
}

export default new DatabaseService();