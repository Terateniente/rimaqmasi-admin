// Enlaza las imágenes y audios del diccionario con los retos del banco y
// publica los que ya tienen su recurso. Se ejecuta desde el panel admin
// (sesión iniciada) con:
//   const m = await import('/scripts/banco-preguntas/sincronizar-media.js');
//   await m.sincronizarMedia({ simular: true });   // solo informa
//   await m.sincronizarMedia();                     // aplica los cambios
import { getPalabras } from '/src/services/diccionarioService.js';
import { getResumenRetos, updateReto } from '/src/services/retoService.js';

const LECCIONES = Array.from({ length: 48 }, (_, i) => i + 1);

export async function sincronizarMedia({ simular = false } = {}) {
  const respuesta = await getPalabras();
  const palabras = (Array.isArray(respuesta) ? respuesta : respuesta.data)
    .filter((p) => p.idioma_id === 2 || p.idiomas_id === 2);
  const porTermino = new Map(palabras.map((p) => [String(p.termino).trim().toLowerCase(), p]));
  const informe = { publicados: 0, audioModelo: 0, pendientes: 0, sinPalabraEnDiccionario: new Set() };

  for (const leccionId of LECCIONES) {
    const resumen = await getResumenRetos(leccionId);
    const retos = (resumen.data || resumen).leccion.retos || [];
    for (const reto of retos) {
      const banco = reto.pistas?.banco;
      const palabra = reto.contenido?.palabra
        ?? (banco?.tipo === 'pronunciar' ? String(reto.contenido?.texto ?? '').match(/«([^»]+)»/)?.[1] : null);
      if (!banco || !palabra) continue;
      const w = porTermino.get(palabra.toLowerCase());
      if (!w) {
        if (reto.estado !== 'publicado') informe.sinPalabraEnDiccionario.add(palabra);
        continue;
      }
      const palabraId = Number(w.palabra_id ?? w.palabras_id ?? w.id);
      let cambio = null;
      if (banco.tipo === 'respuesta_imagen' && w.url_imagen && reto.contenido?.imagen !== w.url_imagen) {
        cambio = { contenido: { ...reto.contenido, palabra_id: palabraId, imagen: w.url_imagen }, estado: 'publicado', disponible_seleccion: true };
        informe.publicados++;
      } else if (banco.tipo === 'escuchar_escribir' && w.url_audio && reto.contenido?.audio !== w.url_audio) {
        cambio = { contenido: { ...reto.contenido, palabra_id: palabraId, audio: w.url_audio }, estado: 'publicado', disponible_seleccion: true };
        informe.publicados++;
      } else if (banco.tipo === 'pronunciar' && w.url_audio && reto.contenido?.audio_referencia !== w.url_audio) {
        cambio = { contenido: { ...reto.contenido, palabra_id: palabraId, audio_referencia: w.url_audio } };
        informe.audioModelo++;
      } else if (reto.estado !== 'publicado') {
        informe.pendientes++;
      }
      if (cambio && !simular) await updateReto(reto.reto_id, cambio);
    }
  }
  return { ...informe, sinPalabraEnDiccionario: [...informe.sinPalabraEnDiccionario] };
}
