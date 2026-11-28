# -*- coding: utf-8 -*-
"""Genera el banco de preguntas (10 tipos x 10 preguntas x 48 lecciones).

Todas las preguntas son de opción múltiple con 4 alternativas, incluso las de
tipos como ordenar o pronunciar, para que el banco sea uniforme.

Uso:  python generar.py  ->  ../../docs/banco-preguntas-rimaqmasi.xlsx
"""
import itertools
import json
import os
import random
import re
import unicodedata

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

from datos import LECCIONES

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.normpath(os.path.join(AQUI, '..', '..', 'docs', 'banco-preguntas-rimaqmasi.xlsx'))
POR_TIPO = 10
LETRAS = 'ABCD'

TIPOS = [
    # código, etiqueta, puntos, dificultad, segundos
    ('opcion_multiple', 'Opción múltiple', 10, 1, 30),
    ('completar', 'Completar', 12, 2, 35),
    ('ordenar_palabras', 'Ordenar palabras', 15, 2, 45),
    ('relacionar', 'Relacionar', 12, 1, 35),
    ('traducir', 'Traducir', 12, 2, 35),
    ('escuchar_escribir', 'Escuchar y escribir', 15, 2, 40),
    ('pronunciar', 'Pronunciar', 15, 3, 40),
    ('lectura', 'Lectura', 12, 2, 40),
    ('conversacion', 'Conversación', 15, 3, 45),
    ('respuesta_imagen', 'Respuesta con imagen', 12, 1, 30),
]
ETIQUETA = {c: e for c, e, *_ in TIPOS}

DICCIONARIO = {t.lower() for t in json.load(open(os.path.join(AQUI, 'diccionario_quechua.json'), encoding='utf-8'))}

# ── Utilidades de lengua ───────────────────────────────────────────────
VOCALES = set('aiueoáíú')
CONSONANTES = sorted(["chh", "ch'", 'ch', 'll', 'kh', "k'", 'ph', "p'", 'qh', "q'", 'th', "t'"], key=len, reverse=True)


def con_mi(palabra):
    """Sufijo de certeza: -m tras vocal, -mi tras consonante."""
    return palabra + ('m' if palabra[-1].lower() in VOCALES else 'mi')


def raiz_verbal(verbo):
    return verbo[:-1] if verbo.endswith('y') else verbo


def mayus(texto):
    return texto[:1].upper() + texto[1:]


def grafemas(palabra):
    out, i = [], 0
    while i < len(palabra):
        for c in CONSONANTES:
            if palabra.startswith(c, i):
                out.append(c)
                i += len(c)
                break
        else:
            out.append(palabra[i])
            i += 1
    return out


def silabas(palabra):
    """Silabea una palabra quechua (V, CV, VC, CVC). None si no aplica."""
    if ' ' in palabra or '-' in palabra:
        return None
    g = grafemas(palabra.lower())
    nucleos = [i for i, x in enumerate(g) if x in VOCALES]
    if len(nucleos) < 2:
        return None
    cortes = []
    for a, b in zip(nucleos, nucleos[1:]):
        entre = b - a - 1
        cortes.append(a + 1 if entre <= 1 else a + 2)
    partes, inicio = [], 0
    for c in cortes:
        partes.append(''.join(g[inicio:c]))
        inicio = c
    partes.append(''.join(g[inicio:]))
    return partes


def con_acento(partes, idx):
    return '·'.join(p.upper() if i == idx else p for i, p in enumerate(partes))


def slug(texto):
    t = unicodedata.normalize('NFKD', texto.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


# ── Frases modelo por categoría ────────────────────────────────────────
def frase(item, leccion):
    """(quechua, castellano, fichas para ordenar) o None."""
    q, es, cat = item['q'], item['es'], item['cat']
    if cat == 'n':
        return f'Ñuqa {q}ta rikuni.', f'Yo veo: {es}.', ['Ñuqa', f'{q}ta', 'rikuni.']
    if cat == 'a':
        sujeto_q, sujeto_es = leccion['apoyo']
        partes = sujeto_q.split()
        fichas = partes[:-1] + [f'{partes[-1]}qa', f'{con_mi(q)}.']
        return f'{sujeto_q}qa {con_mi(q)}.', f'{sujeto_es} es {es}.', fichas
    if cat == 'v':
        r = raiz_verbal(q)
        return f'Ñuqa kunan {r}ni.', f'Yo, ahora: {es}.', ['Ñuqa', 'kunan', f'{r}ni.']
    if cat == 't':
        return f'Kunan punchawqa {con_mi(q)}.', f'Hoy es {es}.', ['Kunan', 'punchawqa', f'{con_mi(q)}.']
    if cat == 'm':
        return f'Kunanqa {q} killam.', f'Ahora es el mes de {es}.', ['Kunanqa', q, 'killam.']
    if cat == 'p':
        return f'Ñuqa {q}manta kani.', f'Soy de {es}.', ['Ñuqa', f'{q}manta', 'kani.']
    if cat == 'num':
        return f'{mayus(q)} wasi kan.', ('Hay una casa.' if es == 'uno' else f'Hay {es} casas.'), [mayus(q), 'wasi', 'kan.']
    return None


def dialogo(item, leccion):
    """(pregunta A, traducción A, respuesta B correcta) o None."""
    q, cat = item['q'], item['cat']
    if cat == 'n':
        return '¿Imataq kay?', '¿Qué es esto?', f'Kayqa {con_mi(q)}.'
    if cat == 'a':
        sujeto_q, sujeto_es = leccion['apoyo']
        return f'¿Imaynataq {sujeto_q.lower()}?', f'¿Cómo es {sujeto_es.lower()}?', f'{mayus(con_mi(q))}.'
    if cat == 'v':
        return '¿Imatataq ruwachkanki?', '¿Qué estás haciendo?', f'{mayus(raiz_verbal(q))}chkani.'
    if cat == 't':
        return '¿Ima punchawtaq kunan?', '¿Qué día es hoy?', f'Kunan punchawqa {con_mi(q)}.'
    if cat == 'm':
        return '¿Ima killataq kunan?', '¿Qué mes es ahora?', f'Kunanqa {q} killam.'
    if cat == 'p':
        return '¿Maymantataq kanki?', '¿De dónde eres?', f'Ñuqa {q}manta kani.'
    if cat == 'num':
        return '¿Haykataq wasi kan?', '¿Cuántas casas hay?', f'{mayus(q)} wasi kan.'
    return None


# ── Distractores ──────────────────────────────────────────────────────
TODOS = [dict(it, leccion=l['id'], sesion=l['sesion_id']) for l in LECCIONES for it in l['vocab']]


def norm(t):
    return unicodedata.normalize('NFKD', t.lower()).encode('ascii', 'ignore').decode().strip()


def distractores(item, leccion, n=3, misma_cat=True, valida=None):
    """Elige n ítems distintos al correcto: misma lección, luego sesión, luego todo."""
    ya_q, ya_es = {norm(item['q'])}, {norm(item['es'])}
    capas = [
        [dict(v, leccion=leccion['id'], sesion=leccion['sesion_id']) for v in leccion['vocab']],
        [v for v in TODOS if v['sesion'] == leccion['sesion_id']],
        TODOS,
    ]
    rng = random.Random(f"{leccion['id']}-{item['q']}-{n}-{misma_cat}")
    elegidos = []
    for solo_cat in ([True, False] if misma_cat else [False]):
        for capa in capas:
            candidatos = [v for v in capa if (not solo_cat or v['cat'] == item['cat'])]
            rng.shuffle(candidatos)
            for v in candidatos:
                if len(elegidos) == n:
                    return elegidos
                if norm(v['q']) in ya_q or norm(v['es']) in ya_es:
                    continue
                if valida and not valida(v):
                    continue
                elegidos.append(v)
                ya_q.add(norm(v['q']))
                ya_es.add(norm(v['es']))
    return elegidos if len(elegidos) == n else None


# ── Plantillas de pregunta ─────────────────────────────────────────────
def pregunta(instruccion, contenido, correcta, otras, explicacion, item=None, imagen=None, audio=None):
    opciones = [correcta] + list(otras)
    if len({o.strip() for o in opciones}) != 4:
        return None
    return dict(instruccion=instruccion, contenido=contenido, correcta=correcta, otras=list(otras),
                explicacion=explicacion, item=item, imagen=imagen, audio=audio)


def p_significado(it, L):
    d = distractores(it, L)
    return d and pregunta('Elige el significado correcto.', f'¿Qué significa «{it["q"]}»?', it['es'],
                          [x['es'] for x in d], f'«{it["q"]}» significa «{it["es"]}».', it)


def p_inversa(it, L):
    d = distractores(it, L)
    return d and pregunta('Elige la palabra quechua correcta.', f'¿Qué palabra quechua significa «{it["es"]}»?', it['q'],
                          [x['q'] for x in d], f'«{it["es"]}» se dice «{it["q"]}».', it)


def p_completar(it, L):
    f = frase(it, L)
    if not f:
        return None
    q, es, _ = f
    d = distractores(it, L, valida=lambda v: frase(v, L) is not None)
    if not d:
        return None
    hueco = q.replace(it['q'] if it['cat'] != 'v' else raiz_verbal(it['q']), '_____', 1)
    if it['cat'] == 'v':
        return pregunta('Completa la oración con la raíz verbal correcta.', f'{hueco}  ({es})', raiz_verbal(it['q']),
                        [raiz_verbal(x['q']) if x['cat'] == 'v' else x['q'] for x in d], f'La oración completa es «{q}».', it)
    if it['cat'] == 'num':
        hueco = q.replace(mayus(it['q']), '_____', 1)
    return pregunta('Completa la oración con la palabra correcta.', f'{hueco}  ({es})', it['q'],
                    [x['q'] for x in d], f'La oración completa es «{q}».', it)


def p_completar_generico(it, L):
    d = distractores(it, L)
    return d and pregunta('Completa con la palabra correcta.', f'En quechua, «{it["es"]}» se dice _____.', it['q'],
                          [x['q'] for x in d], f'«{it["es"]}» se dice «{it["q"]}».', it)


def ordenes(fichas, correcta):
    perm = [' '.join(p) for p in itertools.permutations(fichas)]
    perm = [p for p in dict.fromkeys(perm) if p != correcta]
    return perm


def p_ordenar(it, L):
    f = frase(it, L)
    if not f or len(f[2]) < 3:
        return None
    q, es, fichas = f
    correcta = ' '.join(fichas)
    rng = random.Random(f'ord-{L["id"]}-{it["q"]}')
    otras = ordenes([x.rstrip('.') for x in fichas], correcta.rstrip('.'))
    rng.shuffle(otras)
    mezcla = fichas[:]
    rng.shuffle(mezcla)
    return pregunta('Ordena las palabras para formar la oración.', f'Fichas: [ {" | ".join(x.rstrip(".") for x in mezcla)} ]  →  «{es}»',
                    correcta.rstrip('.'), otras[:3], f'El orden correcto es «{q}» (sujeto · objeto · verbo).', it)


def p_ordenar_silabas(it, L):
    s = silabas(it['q'])
    if not s or len(s) < 3:
        return None
    correcta = '·'.join(s)
    rng = random.Random(f'sil-{L["id"]}-{it["q"]}')
    otras = ['·'.join(p) for p in itertools.permutations(s)]
    otras = [o for o in dict.fromkeys(otras) if o != correcta]
    rng.shuffle(otras)
    mezcla = s[:]
    rng.shuffle(mezcla)
    return pregunta('Ordena las sílabas para formar la palabra.', f'Sílabas: [ {" | ".join(mezcla)} ]  →  «{it["es"]}»',
                    correcta, otras[:3], f'La palabra es «{it["q"]}» ({correcta}).', it)


def p_relacionar(it, L):
    d = distractores(it, L)
    if not d:
        return None
    # pares mal relacionados: cada distractor con el significado de otro
    otros = [d[0]['q'] + ' — ' + d[1]['es'], d[1]['q'] + ' — ' + d[2]['es'], d[2]['q'] + ' — ' + it['es']]
    return pregunta('Elige la pareja correctamente relacionada.', '¿Qué palabra quechua está unida con su significado correcto?',
                    f'{it["q"]} — {it["es"]}', otros, f'«{it["q"]}» significa «{it["es"]}».', it)


def p_traducir(it, L):
    f = frase(it, L)
    if not f:
        d = distractores(it, L)
        return d and pregunta('Traduce al quechua.', f'«{it["es"]}»', it['q'], [x['q'] for x in d],
                              f'«{it["es"]}» se traduce «{it["q"]}».', it)
    q, es, _ = f
    d = distractores(it, L, valida=lambda v: frase(v, L) is not None)
    return d and pregunta('Traduce la oración al quechua.', f'«{es}»', q, [frase(x, L)[0] for x in d],
                          f'La traducción es «{q}».', it)


def p_escuchar(it, L):
    d = distractores(it, L)
    archivo = f'audio/{slug(it["q"])}.mp3'
    return d and pregunta('Escucha el audio y elige lo que oíste.', f'[Audio: {archivo}]', it['q'], [x['q'] for x in d],
                          f'En el audio se dice «{it["q"]}» ({it["es"]}).', it, audio=archivo)


def separaciones_erradas(partes):
    """Mueve el primer corte silábico un carácter para crear distractores."""
    plano = ''.join(partes)
    cortes = list(itertools.accumulate(len(x) for x in partes))[:-1]
    for delta in (1, -1, 2, -2):
        nuevos = [cortes[0] + delta] + cortes[1:]
        if all(0 < c < len(plano) for c in nuevos) and nuevos == sorted(set(nuevos)):
            bordes = [0] + nuevos + [len(plano)]
            yield [plano[i:j] for i, j in zip(bordes, bordes[1:])]


def p_pronunciar(it, L):
    palabras = it['q'].split()
    archivo = f'audio/{slug(it["q"])}.mp3'
    instr = 'Elige cómo se pronuncia (sílabas separadas y acento en MAYÚSCULA).'
    if len(palabras) == 2:
        s1, s2 = silabas(palabras[0]), silabas(palabras[1])
        if not s1 or not s2:
            return None
        pen = lambda x: con_acento(x, len(x) - 2)
        ult = lambda x: con_acento(x, len(x) - 1)
        correcta = f'{pen(s1)} {pen(s2)}'
        otras = [f'{ult(s1)} {ult(s2)}', f'{pen(s1)} {ult(s2)}', f'{ult(s1)} {pen(s2)}']
        return pregunta(instr, f'¿Cómo se pronuncia «{it["q"]}» ({it["es"]})?', correcta, otras,
                        f'Cada palabra lleva el acento en su penúltima sílaba: {correcta}.', it, audio=archivo)
    s = silabas(it['q'])
    if not s:
        return None
    correcta = con_acento(s, len(s) - 2)
    otras = [con_acento(s, len(s) - 1)]
    if len(s) >= 3:
        otras.append(con_acento(s, 0))
    otras += [con_acento(m, len(m) - 2) for m in separaciones_erradas(s)]
    otras = [o for o in dict.fromkeys(otras) if o != correcta][:3]
    return len(otras) == 3 and pregunta(
        instr, f'¿Cómo se pronuncia «{it["q"]}» ({it["es"]})?', correcta, otras,
        f'Se separa {"·".join(s)} y el acento va en la penúltima sílaba: {correcta}.', it, audio=archivo)


def p_lectura(it, L):
    f = frase(it, L)
    if not f:
        return None
    q, es, _ = f
    d = distractores(it, L, valida=lambda v: frase(v, L) is not None)
    return d and pregunta('Lee la oración y elige su significado.', f'«{q}»', es, [frase(x, L)[1] for x in d],
                          f'«{q}» significa «{es}».', it)


def p_conversacion(it, L):
    dl = dialogo(it, L)
    if not dl:
        return None
    a, a_es, b = dl
    d = distractores(it, L, valida=lambda v: dialogo(v, L) is not None)
    return d and pregunta('Completa el diálogo con la respuesta correcta.',
                          f'A: {a} ({a_es})  B: _____  →  B quiere decir «{it["es"]}».', b,
                          [dialogo(x, L)[2] for x in d], f'La respuesta adecuada es «{b}».', it)


def p_conversacion_generica(it, L):
    d = distractores(it, L)
    return d and pregunta('Completa el diálogo con la respuesta correcta.',
                          f'A: ¿Imaynatataq ninki «{it["es"]}» runa simipi? (¿Cómo dices «{it["es"]}» en quechua?)  B: _____',
                          it['q'], [x['q'] for x in d], f'Se dice «{it["q"]}».', it)


def p_imagen(it, L):
    d = distractores(it, L)
    archivo = f'imagenes/{slug(it["q"])}.webp'
    return d and pregunta('Observa la imagen y elige la palabra correcta.', f'[Imagen: {archivo}]', it['q'],
                          [x['q'] for x in d], f'La imagen muestra «{it["es"]}»: «{it["q"]}».', it, imagen=archivo)


def p_hecho(h, encabezado):
    return pregunta(encabezado, h['p'], h['ok'], h['mal'], f'Respuesta: {h["ok"]}.')


PLANTILLAS = {
    'opcion_multiple': [p_significado, p_inversa],
    'completar': [p_completar, p_completar_generico],
    'ordenar_palabras': [p_ordenar, p_ordenar_silabas],
    'relacionar': [p_relacionar],
    'traducir': [p_traducir, p_inversa],
    'escuchar_escribir': [p_escuchar],
    'pronunciar': [p_pronunciar],
    'lectura': [p_lectura, p_significado],
    'conversacion': [p_conversacion, p_conversacion_generica],
    'respuesta_imagen': [p_imagen],
}


def generar_leccion(L):
    salida = {}
    hechos = L['hechos']
    mitad = (len(hechos) + 1) // 2
    for tipo, *_ in TIPOS:
        preguntas, vistos = [], set()

        def agregar(p):
            if p and len(preguntas) < POR_TIPO:
                clave = (p['contenido'], p['correcta'])
                if clave not in vistos:
                    vistos.add(clave)
                    preguntas.append(p)

        # Las lecciones teóricas reparten sus datos entre opción múltiple y lectura
        if tipo == 'opcion_multiple':
            for h in hechos[:mitad]:
                agregar(p_hecho(h, 'Elige la respuesta correcta.'))
        if tipo == 'lectura':
            for h in hechos[mitad:]:
                agregar(p_hecho(h, 'Según la lectura de la lección, elige la respuesta correcta.'))
        for plantilla in PLANTILLAS[tipo]:
            for it in L['vocab']:
                agregar(plantilla(it, L))
        # Último recurso: todas las plantillas de vocabulario
        for plantilla in (p_significado, p_inversa, p_completar_generico):
            for it in L['vocab']:
                agregar(plantilla(it, L))
        salida[tipo] = preguntas
    return salida


# ── Excel ─────────────────────────────────────────────────────────────
ARIAL = 'Arial'
CRIMSON = 'B91C3C'
COBALTO = '1E40AF'
F_TIT = Font(name=ARIAL, size=16, bold=True, color=CRIMSON)
F_HEAD = Font(name=ARIAL, size=10, bold=True, color='FFFFFF')
F_BASE = Font(name=ARIAL, size=10)
F_BOLD = Font(name=ARIAL, size=10, bold=True)
F_OK = Font(name=ARIAL, size=10, bold=True, color='15803D')
F_FALTA = Font(name=ARIAL, size=10, bold=True, color='B91C1C')
FILL_HEAD = PatternFill('solid', fgColor=CRIMSON)
FILL_OK = PatternFill('solid', fgColor='DCFCE7')
FILL_FALTA = PatternFill('solid', fgColor='FEE2E2')
FILL_SUAVE = PatternFill('solid', fgColor='F8FAFC')
BORDE = Border(bottom=Side(style='thin', color='E2E8F0'))
ENVOLVER = Alignment(wrap_text=True, vertical='top')


def cabecera(ws, fila, columnas, anchos):
    for i, (nombre, ancho) in enumerate(zip(columnas, anchos), start=1):
        c = ws.cell(row=fila, column=i, value=nombre)
        c.font, c.fill = F_HEAD, FILL_HEAD
        c.alignment = Alignment(wrap_text=True, vertical='center', horizontal='center')
        ws.column_dimensions[get_column_letter(i)].width = ancho
    ws.row_dimensions[fila].height = 32


def tabla(ws, nombre, ref):
    t = Table(displayName=nombre, ref=ref)
    t.tableStyleInfo = TableStyleInfo(name='TableStyleLight1', showRowStripes=True)
    ws.add_table(t)


def construir():
    filas, recursos = [], {}
    for L in LECCIONES:
        banco = generar_leccion(L)
        for tipo, etiqueta, puntos, dificultad, segundos in TIPOS:
            lista = banco[tipo]
            for n, p in enumerate(lista, start=1):
                rng = random.Random(f'pos-{L["id"]}-{tipo}-{n}')
                pos = rng.randrange(4)
                opciones = p['otras'][:]
                opciones.insert(pos, p['correcta'])
                it = p['item']
                palabra = it['q'] if it else ''
                en_dic = 'Sí' if palabra and palabra.lower() in DICCIONARIO else ('No' if palabra else '—')
                falta = []
                if p['imagen']:
                    falta.append('Imagen')
                if p['audio']:
                    falta.append('Audio' if tipo == 'escuchar_escribir' else 'Audio modelo (recomendado)')
                filas.append([
                    f'L{L["id"]:02d}-{tipo[:4].upper()}-{n:02d}', L['id'], L['titulo'], L['sesion_id'], L['sesion'],
                    tipo, etiqueta, n, p['instruccion'], p['contenido'], *opciones, LETRAS[pos], p['correcta'],
                    p['explicacion'], puntos, dificultad, segundos, palabra, it['es'] if it else '', en_dic,
                    'Sí' if p['imagen'] else 'No', 'Sí' if p['audio'] else 'No',
                    ' + '.join(falta) if falta else 'Ninguno', p['imagen'] or p['audio'] or '',
                ])
                for clase, archivo in (('Imagen', p['imagen']), ('Audio', p['audio'])):
                    if archivo:
                        r = recursos.setdefault((clase, palabra), dict(
                            clase=clase, palabra=palabra, es=it['es'], archivo=archivo, lecciones=set(), usos=0,
                            obligatorio=False, en_dic=en_dic))
                        r['lecciones'].add(L['id'])
                        r['usos'] += 1
                        if clase == 'Imagen' or tipo == 'escuchar_escribir':
                            r['obligatorio'] = True
            if len(lista) < POR_TIPO:
                raise SystemExit(f'Lección {L["id"]} · {tipo}: solo {len(lista)} preguntas')
    return filas, recursos


def escribir(filas, recursos):
    wb = Workbook()

    # 1. Instrucciones
    ws = wb.active
    ws.title = 'Instrucciones'
    ws.sheet_view.showGridLines = False
    ws['A1'] = 'Banco de preguntas · RimaqMasi'
    ws['A1'].font = F_TIT
    lineas = [
        ('Qué contiene', f'{len(filas)} preguntas: 10 tipos × 10 preguntas × 48 lecciones. Todas son de opción múltiple con 4 alternativas (A–D) y una sola correcta.'),
        ('Hoja «Preguntas»', 'Una fila por pregunta: instrucción, enunciado, alternativas A–D, letra correcta, explicación, puntos, dificultad y tiempo. Filtra por lección o tipo con los botones del encabezado.'),
        ('Hoja «Resumen por lección»', 'Cuenta preguntas por tipo y recursos multimedia pendientes en cada lección (se recalcula sola si editas «Preguntas»).'),
        ('Hoja «Recursos faltantes»', 'Lista única de imágenes y audios por producir, con el nombre de archivo sugerido. Hoy ninguna palabra del diccionario tiene imagen ni audio, así que todos figuran como pendientes.'),
        ('Qué falta', 'Imágenes: obligatorias para «Respuesta con imagen». Audios: obligatorios para «Escuchar y escribir»; en «Pronunciar» son recomendados como modelo de pronunciación.'),
        ('Cómo marcar avance', 'En «Recursos faltantes» cambia la columna Estado de «Falta» a «Listo» cuando subas el archivo.'),
        ('Formato de archivos', 'Imágenes cuadradas .webp de 512×512 px; audios .mp3 mono de 1–3 s, voz nativa, sin ruido.'),
        ('Revisión lingüística', 'El vocabulario sigue la escritura chanka (collao en las lecciones 6 y 7). Conviene que un docente quechuahablante revise el banco antes de publicarlo.'),
        ('Tipos', ' · '.join(f'{e}' for _, e, *_ in TIPOS)),
    ]
    for i, (k, v) in enumerate(lineas, start=3):
        ws.cell(row=i, column=1, value=k).font = F_BOLD
        c = ws.cell(row=i, column=2, value=v)
        c.font, c.alignment = F_BASE, ENVOLVER
        ws.row_dimensions[i].height = 44
    ws.column_dimensions['A'].width = 26
    ws.column_dimensions['B'].width = 110

    # 2. Preguntas
    wp = wb.create_sheet('Preguntas')
    cols = ['ID', 'Lección ID', 'Lección', 'Sesión ID', 'Sesión', 'Tipo (código)', 'Tipo', 'N°', 'Instrucción',
            'Enunciado', 'Opción A', 'Opción B', 'Opción C', 'Opción D', 'Correcta', 'Respuesta correcta',
            'Explicación / pista', 'Puntos', 'Dificultad', 'Tiempo (s)', 'Palabra clave', 'Significado',
            'En diccionario', 'Requiere imagen', 'Requiere audio', 'Recurso faltante', 'Archivo sugerido']
    anchos = [15, 8, 26, 8, 26, 17, 18, 5, 34, 46, 24, 24, 24, 24, 9, 26, 40, 7, 9, 8, 16, 22, 11, 10, 10, 22, 26]
    cabecera(wp, 1, cols, anchos)
    for r, fila in enumerate(filas, start=2):
        for c, v in enumerate(fila, start=1):
            cell = wp.cell(row=r, column=c, value=v)
            cell.font = F_BASE
            cell.alignment = ENVOLVER
        wp.cell(row=r, column=15).font = F_OK
        falta = wp.cell(row=r, column=26)
        if falta.value != 'Ninguno':
            falta.font, falta.fill = F_FALTA, FILL_FALTA
    wp.freeze_panes = 'C2'
    tabla(wp, 'Preguntas', f'A1:{get_column_letter(len(cols))}{len(filas) + 1}')

    # 3. Resumen por lección (fórmulas sobre «Preguntas»)
    wr = wb.create_sheet('Resumen por lección', 1)
    wr.sheet_view.showGridLines = False
    cols_r = ['Lección ID', 'Lección', 'Sesión'] + [e for _, e, *_ in TIPOS] + ['Total', 'Imágenes pendientes', 'Audios pendientes']
    cabecera(wr, 1, cols_r, [8, 28, 26] + [11] * len(TIPOS) + [9, 12, 12])
    n = len(filas) + 1
    for r, L in enumerate(LECCIONES, start=2):
        wr.cell(row=r, column=1, value=L['id'])
        wr.cell(row=r, column=2, value=L['titulo'])
        wr.cell(row=r, column=3, value=L['sesion'])
        for j, (codigo, *_rest) in enumerate(TIPOS, start=4):
            wr.cell(row=r, column=j, value=f'=COUNTIFS(Preguntas!$B$2:$B${n},$A{r},Preguntas!$F$2:$F${n},"{codigo}")')
        tot = 4 + len(TIPOS)
        wr.cell(row=r, column=tot, value=f'=SUM({get_column_letter(4)}{r}:{get_column_letter(tot - 1)}{r})')
        wr.cell(row=r, column=tot + 1, value=f'=COUNTIFS(Preguntas!$B$2:$B${n},$A{r},Preguntas!$X$2:$X${n},"Sí")')
        wr.cell(row=r, column=tot + 2, value=f'=COUNTIFS(Preguntas!$B$2:$B${n},$A{r},Preguntas!$Y$2:$Y${n},"Sí")')
        for c in range(1, tot + 3):
            wr.cell(row=r, column=c).font = F_BASE
            wr.cell(row=r, column=c).border = BORDE
    fin = len(LECCIONES) + 1
    tr = fin + 1
    wr.cell(row=tr, column=2, value='TOTAL').font = F_BOLD
    for c in range(4, 4 + len(TIPOS) + 3):
        col = get_column_letter(c)
        cell = wr.cell(row=tr, column=c, value=f'=SUM({col}2:{col}{fin})')
        cell.font, cell.fill = F_BOLD, FILL_SUAVE
    wr.freeze_panes = 'D2'

    # 4. Recursos faltantes
    wf = wb.create_sheet('Recursos faltantes')
    cols_f = ['Recurso', 'Palabra quechua', 'Significado', 'Qué producir', 'Archivo sugerido', 'Lecciones',
              'Preguntas que lo usan', 'Prioridad', 'Palabra en diccionario', 'Estado']
    cabecera(wf, 1, cols_f, [10, 20, 26, 54, 30, 16, 11, 14, 12, 10])
    orden = sorted(recursos.values(), key=lambda r: (r['clase'], min(r['lecciones']), r['palabra']))
    for r, rec in enumerate(orden, start=2):
        if rec['clase'] == 'Imagen':
            que = f'Ilustración clara y sin texto que represente «{rec["es"]}».'
        else:
            que = f'Grabación de voz nativa diciendo «{rec["palabra"]}» ({rec["es"]}).'
        valores = [rec['clase'], rec['palabra'], rec['es'], que, rec['archivo'],
                   ', '.join(str(x) for x in sorted(rec['lecciones'])), rec['usos'],
                   'Obligatorio' if rec['obligatorio'] else 'Recomendado', rec['en_dic'], 'Falta']
        for c, v in enumerate(valores, start=1):
            cell = wf.cell(row=r, column=c, value=v)
            cell.font, cell.alignment = F_BASE, ENVOLVER
        wf.cell(row=r, column=10).font, wf.cell(row=r, column=10).fill = F_FALTA, FILL_FALTA
    wf.freeze_panes = 'C2'
    tabla(wf, 'Recursos', f'A1:J{len(orden) + 1}')
    # Totales con fórmula
    base = len(orden) + 3
    resumen = [('Imágenes pendientes', '=COUNTIFS(A:A,"Imagen",J:J,"Falta")'),
               ('Audios pendientes', '=COUNTIFS(A:A,"Audio",J:J,"Falta")'),
               ('Audios obligatorios pendientes', '=COUNTIFS(A:A,"Audio",H:H,"Obligatorio",J:J,"Falta")')]
    for i, (k, f) in enumerate(resumen):
        wf.cell(row=base + i, column=4, value=k).font = F_BOLD
        wf.cell(row=base + i, column=5, value=f).font = F_BOLD

    # 5. Vocabulario por lección
    wv = wb.create_sheet('Vocabulario')
    cabecera(wv, 1, ['Lección ID', 'Lección', 'Quechua', 'Castellano', 'Categoría', 'En diccionario'], [8, 28, 20, 30, 12, 12])
    cat_nombre = {'n': 'Sustantivo', 'a': 'Adjetivo', 'v': 'Verbo', 't': 'Día', 'm': 'Mes', 'p': 'Nombre propio', 'num': 'Número', 'x': 'Frase/forma'}
    r = 2
    for L in LECCIONES:
        for it in L['vocab']:
            for c, v in enumerate([L['id'], L['titulo'], it['q'], it['es'], cat_nombre[it['cat']],
                                   'Sí' if it['q'].lower() in DICCIONARIO else 'No'], start=1):
                wv.cell(row=r, column=c, value=v).font = F_BASE
            r += 1
    wv.freeze_panes = 'C2'
    tabla(wv, 'Vocabulario', f'A1:F{r - 1}')

    wb.calculation.fullCalcOnLoad = True  # Excel recalcula las fórmulas al abrir
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    wb.save(SALIDA)
    return SALIDA


if __name__ == '__main__':
    filas, recursos = construir()
    ruta = escribir(filas, recursos)
    img = sum(1 for r in recursos.values() if r['clase'] == 'Imagen')
    aud = sum(1 for r in recursos.values() if r['clase'] == 'Audio')
    print(f'{len(filas)} preguntas · {img} imágenes y {aud} audios por producir → {ruta}')
