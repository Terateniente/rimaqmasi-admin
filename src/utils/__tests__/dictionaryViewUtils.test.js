import { describe, it, expect } from 'vitest';
import { getWordTranslations } from '../dictionaryViewUtils';

const IDIOMAS = [
  { idioma_id: 1, nombre: 'Español', codigo: 'es' },
  { idioma_id: 2, nombre: 'Quechua', codigo: 'qu' },
  { idioma_id: 3, nombre: 'Aymara', codigo: 'ay' },
  { idioma_id: 4, nombre: 'Inglés', codigo: 'en' },
];

describe('dictionaryViewUtils - getWordTranslations', () => {
  it('combina traducciones directas e inversas (Español -> múltiples idiomas), deduplica y ordena', () => {
    const spanishWord = {
      palabra_id: 10,
      idioma_id: 1,
      termino: 'Familia',
      creadoPor: { nombres: 'Admin', apellidos: 'Principal' },
      ejemplos: [],
      traduccionesOrigen: [
        {
          traduccion_palabra_id: 1,
          es_principal: true,
          contexto: 'Traducción de Familia al inglés.',
          creadoPor: { nombres: 'Translator', apellidos: 'One' },
          palabraDestino: {
            palabra_id: 40,
            idioma_id: 4,
            termino: 'Family',
            idioma: IDIOMAS[3],
          },
        },
        {
          traduccion_palabra_id: 2,
          es_principal: true,
          palabraDestino: {
            palabra_id: 99,
            idioma_id: 3,
            termino: 'Eliminada',
            eliminado_en: '2026-11-19T00:00:00.000Z',
            idioma: IDIOMAS[2],
          },
        },
      ],
      traduccionesDestino: [
        {
          traduccion_palabra_id: 3,
          es_principal: true,
          contexto: 'Ayllu = Familia',
          creadoPor: { nombres: 'Kusi', apellidos: 'Quispe' },
          palabraOrigen: {
            palabra_id: 20,
            idioma_id: 2,
            termino: 'Ayllu',
            idioma: IDIOMAS[1],
            ejemplos: [
              {
                ejemplo_id: 100,
                texto_ejemplo: 'Aylluywan tiyani.',
                texto_significado: 'Vivo con mi familia.',
                idioma_significado_id: 1,
              },
              {
                ejemplo_id: 101,
                texto_ejemplo: 'Ignored other lang.',
                texto_significado: 'Ignored.',
                idioma_significado_id: 4,
              },
            ],
          },
        },
        {
          traduccion_palabra_id: 4,
          es_principal: true,
          palabraOrigen: {
            palabra_id: 30,
            idioma_id: 3,
            termino: 'Wila masi',
            idioma: IDIOMAS[2],
            creadoPor: { nombres: 'Lucho', apellidos: 'Mamani' },
            ejemplos: [],
          },
        },
        {
          // Duplicado inverso del mismo par Inglés -> Family
          traduccion_palabra_id: 5,
          es_principal: true,
          palabraOrigen: {
            palabra_id: 40,
            idioma_id: 4,
            termino: 'Family',
            idioma: IDIOMAS[3],
          },
        },
        {
          // Auto-referencia debe excluirse
          traduccion_palabra_id: 6,
          palabraOrigen: {
            palabra_id: 10,
            idioma_id: 1,
            termino: 'Familia',
            idioma: IDIOMAS[0],
          },
        },
      ],
    };

    const result = getWordTranslations(spanishWord, IDIOMAS);

    expect(result).toHaveLength(3);
    expect(result.map((t) => `${t.idioma.nombre}:${t.termino}`)).toEqual([
      'Aymara:Wila masi',
      'Inglés:Family',
      'Quechua:Ayllu',
    ]);

    const aymara = result[0];
    expect(aymara.direction).toBe('incoming');
    expect(aymara.creadoPor).toEqual({ nombres: 'Lucho', apellidos: 'Mamani' });

    const english = result[1];
    expect(english.direction).toBe('outgoing');
    expect(english.definicion).toBe('');
    expect(english.creadoPor).toEqual({ nombres: 'Translator', apellidos: 'One' });

    const quechua = result[2];
    expect(quechua.direction).toBe('incoming');
    expect(quechua.definicion).toBe('');
    expect(quechua.creadoPor).toEqual({ nombres: 'Kusi', apellidos: 'Quispe' });
    expect(quechua.ejemplos).toHaveLength(1);
    expect(quechua.ejemplos[0].texto_ejemplo).toBe('Aylluywan tiyani.');
  });
});
