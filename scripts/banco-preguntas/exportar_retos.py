# -*- coding: utf-8 -*-
"""Exporta el banco a retos.json con el formato de POST /admin/retos/retos.

La app del estudiante solo muestra alternativas en `opcion_multiple` y
`respuesta_imagen`, así que todo se sube como opción múltiple (las de imagen
como respuesta_imagen). El tipo original del banco queda en pistas.banco.
Las preguntas que necesitan imagen o audio se marcan con `requiere` para que
la subida las deje en borrador hasta que el diccionario tenga ese recurso.
"""
import json
import os

from generar import construir

AQUI = os.path.dirname(os.path.abspath(__file__))

PISTAS = {
    'ordenar_palabras': 'Recuerda: en quechua el verbo va al final y cada sílaba tiene una vocal.',
    'pronunciar': 'En quechua el acento cae en la penúltima sílaba.',
}


def main():
    filas, _ = construir()
    retos = []
    for f in filas:
        (bid, lid, titulo, _sid, _ses, tipo, _etq, _n, instr, enunciado, a, b, c, d, letra, correcta,
         _expl, puntos, dif, seg, palabra, _sig, _dic, req_img, req_aud, *_resto) = f
        opciones = [{'id': str(i + 1), 'texto': t} for i, t in enumerate((a, b, c, d))]
        requiere = 'imagen' if req_img == 'Sí' else ('audio' if tipo == 'escuchar_escribir' else None)
        if tipo == 'respuesta_imagen':
            contenido = {'imagen': None}
        elif tipo == 'escuchar_escribir':
            contenido = {'audio': None}
        elif tipo == 'pronunciar':
            contenido = {'texto': enunciado, 'audio_referencia': None}
        else:
            contenido = {'texto': enunciado}
        retos.append({
            'banco_id': bid, 'palabra': palabra, 'requiere': requiere,
            'audio_opcional': tipo == 'pronunciar',
            'payload': {
                'leccion_id': lid,
                'tipo': 'respuesta_imagen' if tipo == 'respuesta_imagen' else 'opcion_multiple',
                'instruccion': instr,
                'contenido': contenido,
                'opciones': opciones,
                'solucion': {'opcion_id': str('ABCD'.index(letra) + 1), 'respuestas_aceptadas': [correcta]},
                'pistas': {
                    'nivel_1': {'texto': PISTAS.get(tipo, f'Repasa la lectura y el vocabulario de «{titulo}».')},
                    'banco': {'id': bid, 'tipo': tipo},
                },
                'puntos': puntos, 'dificultad': dif, 'tiempo_limite_seg': seg,
            },
        })
    ruta = os.path.join(AQUI, 'retos.json')
    with open(ruta, 'w', encoding='utf-8') as fh:
        json.dump(retos, fh, ensure_ascii=False)
    print(len(retos), 'retos →', ruta)


if __name__ == '__main__':
    main()
