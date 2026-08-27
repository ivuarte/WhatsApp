import path from 'path'; //clave de cuenta de servicio
import { google } from 'googleapis';
//inicializo el cliente para manejar la api de sheet
const sheets = google.sheets('v4');

//funcion agregar datos en sheet: autenticacion - id del sheet - valores a agg
async function addRowSheet(auth, spreadsheetId, values) {
    const request = {
        spreadsheetId, //id del sheet
        range: 'DatosBot', //hoja donde se insertara
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS', // desplaza la primer fila hacia abajo y la nueva de 1
        resource: {
            values: [values], //array [name,falla,...]
        },
        auth,
    }
    try {//FUNCION LLAMA AL API DE GOOGLE PARA INSERTAR LOS DATOS ANTERIORMENTE OPTENIDOS
        const response = (await sheets.spreadsheets.values.append(request).data);
        return response;
    } catch (error) {
        console.error(error)
    }
}

// obtengo los datos que necesita la funcion addRowSheet autenticacion, id del doc
// mapea data como los valores a enviar, que se optendra de otra funcion
const appendToSheet = async (data) => {
    try {
        const auth = new google.auth.GoogleAuth({
            //obtengo las credenciales cuenta de servicio
            keyFile: path.join(process.cwd(), 'src/credentials', 'credentials.json'),
            scopes: ['https://www.googleapis.com/auth/spreadsheets'] //define el alcance, en este scope pide permiso para leer y escribir en las hojas
        });
        const authClient = await auth.getClient();
        const spreadsheetId = '1pc1G3GlDdQjt0ODaIpSo-BT0PXJGtExIpTWDCm6J6C8' // id en la URL del document

        await addRowSheet(authClient, spreadsheetId, data);
        console.log('Datos agregados');
        return 'Datos agregados'
    } catch (error) {
        console.error(error);
    }
}

//EXPORTO PARA QUE LA USE completeAppointment EN messageHandler.js
export default appendToSheet;