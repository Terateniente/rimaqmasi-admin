# -*- coding: utf-8 -*-
"""Prepara las palabras del banco que aún no existen en el diccionario.

Salida: palabras_nuevas.json con el formato de POST /dictionary/words
(idioma quechua = 2, traducción al español = 1).
"""
import json
import os

from datos import LECCIONES
from generar import DICCIONARIO, frase, grafemas, silabas

AQUI = os.path.dirname(os.path.abspath(__file__))

# Categorías del diccionario (id → nombre)
FAMILIA, CUERPO, ANIMALES, PLANTAS, ALIMENTOS, NATURALEZA, COLORES = 1, 2, 3, 4, 5, 6, 7
NUMEROS, HOGAR, TIEMPO, LUGARES, METALES, VERBOS, CUALIDADES = 8, 9, 10, 11, 12, 13, 14

POR_LECCION = {
    1: LUGARES, 2: HOGAR, 3: LUGARES, 4: CUALIDADES, 5: HOGAR, 6: HOGAR, 7: HOGAR, 8: FAMILIA, 9: ANIMALES, 10: PLANTAS,
    11: NUMEROS, 12: COLORES, 13: NATURALEZA, 14: ALIMENTOS, 15: METALES, 16: CUERPO, 17: HOGAR,
    18: TIEMPO, 19: TIEMPO, 20: HOGAR, 21: HOGAR, 22: VERBOS, 23: HOGAR, 24: LUGARES, 25: LUGARES,
    26: LUGARES, 27: LUGARES, 28: FAMILIA, 29: ANIMALES, 30: HOGAR,
    **{i: CUALIDADES for i in range(31, 37)}, **{i: VERBOS for i in range(37, 49)},
}
POR_PALABRA = {
    'khuchi': ANIMALES, 'qhapaq': CUALIDADES, 'thanta': HOGAR, 'chhalla': PLANTAS, 'khipu': HOGAR,
    'mikhuy': VERBOS, 'qhari': FAMILIA, 'qhatu': LUGARES, "t'ika": PLANTAS, "p'acha": HOGAR,
    "ch'aki": CUALIDADES, "q'illu": COLORES, "k'aspi": HOGAR, "t'anta": ALIMENTOS, "q'umir": COLORES,
    "k'anchay": VERBOS, "ch'uspa": HOGAR, "p'unchay": TIEMPO, 'kinwa': ALIMENTOS,
    'rimani': VERBOS, 'mikuni': VERBOS, 'rimachkani': VERBOS, 'rimanki': VERBOS, 'mamaywan': FAMILIA,
    'Mamaqucha': NATURALEZA, 'yana uma': CUERPO, 'runakuna': FAMILIA, 'qari wawa': FAMILIA,
    'warmi wawa': FAMILIA, 'tikakuna': PLANTAS, 'allqukuna': ANIMALES, 'misikuna': ANIMALES,
    'wawakuna': FAMILIA, 'mayukuna': NATURALEZA, 'kimsa wasi': NUMEROS, 'muhu': PLANTAS,
    'pukllana': HOGAR, 'wikuña': ANIMALES, 'qina': HOGAR, 'pinkullu': HOGAR, 'kuchuna': HOGAR,
}

IPA = {
    'ch': 't͡ʃ', 'chh': 't͡ʃʰ', "ch'": 't͡ʃʼ', 'kh': 'kʰ', "k'": 'kʼ', 'ph': 'pʰ', "p'": 'pʼ',
    'qh': 'qʰ', "q'": 'qʼ', 'th': 'tʰ', "t'": 'tʼ', 'll': 'ʎ', 'ñ': 'ɲ', 'r': 'ɾ', 'y': 'j',
}


def fonetica_palabra(palabra):
    partes = silabas(palabra)
    if not partes:  # monosílabos
        partes = [palabra.lower()]
    salida = []
    for i, silaba in enumerate(partes):
        g = grafemas(silaba)
        uvular = any(x.startswith('q') for x in g)
        ipa = ''.join({'i': 'e', 'u': 'o'}.get(x, x) if uvular and x in 'iu' else IPA.get(x, x) for x in g)
        salida.append(('ˈ' if len(partes) > 1 and i == len(partes) - 2 else '') + ipa)
    return '.'.join(salida)


def fonetica(termino):
    return '/' + ' '.join(fonetica_palabra(w) for w in termino.split()) + '/'


def mayus(texto):
    return texto[:1].upper() + texto[1:]


def main():
    retos = json.load(open(os.path.join(AQUI, 'retos.json'), encoding='utf-8'))
    necesarias = {r['palabra'] for r in retos if r['requiere']}
    vistas, salida = set(), []
    for L in LECCIONES:
        for it in L['vocab']:
            q = it['q']
            if q not in necesarias or q.lower() in DICCIONARIO or q.lower() in vistas:
                continue
            vistas.add(q.lower())
            f = frase(it, L)
            significado = it['es']
            salida.append({
                'termino': mayus(q),
                'idioma_id': 2,
                'nivel_dificultad': 1 if L['sesion_id'] <= 4 else 2,
                'transcripcion_fonetica': fonetica(q),
                'categorias_ids': [POR_PALABRA.get(q, POR_LECCION[L['id']])],
                'traducciones': [{
                    'idioma_destino_id': 1,
                    'termino_traducido': mayus(significado),
                    'definicion_origen': mayus(q),
                    'definicion_destino': mayus(significado),
                    **({'ejemplo_origen': f[0], 'ejemplo_traduccion': f[1]} if f else {}),
                }],
                'leccion_id': L['id'],
            })
    ruta = os.path.join(AQUI, 'palabras_nuevas.json')
    json.dump(salida, open(ruta, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(salida), 'palabras →', ruta)


if __name__ == '__main__':
    main()
