export const getIdiomaId = (idioma) =>
  idioma?.idioma_id ?? idioma?.idiomas_id ?? idioma?.id;

export const getIdiomaNombre = (idioma, fallback = 'Idioma no identificado') =>
  idioma?.nombres || idioma?.nombre || fallback;

export const getIdiomaBandera = (idioma) =>
  idioma?.url_icono_bandera || idioma?.url_icono || idioma?.url_bandera || null;

export const getUserDisplayName = (usuario, fallback = 'Autor no disponible') => {
  if (!usuario) return fallback;
  const nombre = [usuario.nombres || usuario.nombre, usuario.apellidos || usuario.apellido]
    .filter(Boolean)
    .join(' ')
    .trim();
  return nombre || usuario.correo || fallback;
};

export const findIdioma = (idiomas, id, embedded) => {
  if (embedded) return embedded;
  if (id === null || id === undefined) return null;
  return idiomas.find((idioma) => String(getIdiomaId(idioma)) === String(id)) || null;
};

export const parseDefinitionText = (value) => {
  const text = String(value || '').trim();
  const termino = text.match(/(?:Término|TÃ©rmino):\s*([^\n]+)/i)?.[1]?.trim() || '';
  const origen = text.match(/Origen:\s*([\s\S]*?)(?=\n?Destino:|$)/i)?.[1]?.trim() || '';
  const destino = text.match(/Destino:\s*([\s\S]*)$/i)?.[1]?.trim() || '';

  if (!termino && !origen && !destino) {
    return { termino: '', origen: '', destino: text, raw: text };
  }
  return { termino, origen, destino, raw: text };
};

const getVisibleTranslationContext = (value, sourceTerm = '', targetTerm = '') => {
  const context = String(value || '').trim();
  if (!context) return '';
  if (/^Traducción de .+(?: al [^\s.]+| como .+)\.?$/iu.test(context)) return '';
  const eqMatch = context.match(/^(.+?)\s*=\s*(.+)$/);
  if (eqMatch) {
    const left = eqMatch[1].trim().toLocaleLowerCase('es');
    const right = eqMatch[2].trim().toLocaleLowerCase('es');
    const source = String(sourceTerm || '').trim().toLocaleLowerCase('es');
    const target = String(targetTerm || '').trim().toLocaleLowerCase('es');
    if ((left === source && right === target) || (left === target && right === source)) {
      return '';
    }
  }
  return context;
};

export const getWordTranslations = (palabra, idiomas = []) => {
  const translations = [];
  const sourceWordId = palabra?.palabra_id ?? palabra?.palabras_id ?? palabra?.id;
  const sourceLanguageId = palabra?.idioma_id ?? palabra?.idiomas_id ?? getIdiomaId(palabra?.idioma);
  const sourceTerm = String(palabra?.termino || '').trim();
  const sourceDefinition = (palabra?.definiciones || []).find(
    (definition) => String(definition.idioma_definicion_id) === String(sourceLanguageId)
  );

  const relations = palabra?.traduccionesOrigen || palabra?.traducciones_origen || [];
  relations.forEach((relation) => {
    const destination = relation.palabraDestino || relation.palabra_destino;
    if (!destination || destination.eliminado_en) return;
    const destWordId = destination.palabra_id ?? destination.palabras_id ?? destination.id;
    if (sourceWordId != null && destWordId != null && String(destWordId) === String(sourceWordId)) return;

    const idioma = findIdioma(
      idiomas,
      destination.idioma_id || destination.idiomas_id,
      destination.idioma
    );
    const destinationLanguageId = getIdiomaId(idioma);
    const destinationDefinition = (destination.definiciones || []).find(
      (definition) => String(definition.idioma_definicion_id) === String(destinationLanguageId)
    );
    const legacyDestinationDefinition = (palabra?.definiciones || []).find(
      (definition) => String(definition.idioma_definicion_id) === String(destinationLanguageId)
    );
    const examples = (palabra?.ejemplos || []).filter((example) =>
      !example.idioma_significado_id || String(example.idioma_significado_id) === String(destinationLanguageId)
    );
    translations.push({
      key: `translation-${relation.traduccion_palabra_id || relation.id || destWordId || destination.termino}`,
      direction: 'outgoing',
      termino: destination.termino,
      fonetica: destination.transcripcion_fonetica || '',
      definicion: destinationDefinition?.definicion || legacyDestinationDefinition?.definicion || getVisibleTranslationContext(relation.contexto, sourceTerm, destination.termino),
      definicionOrigen: sourceDefinition?.definicion || '',
      ejemplos: examples,
      idioma,
      estado: relation.estado,
      principal: relation.es_principal,
      creadoPor: relation.creadoPor || relation.creado_por || destination.creadoPor || destination.creado_por || palabra?.creadoPor || palabra?.creado_por || null,
      creadoEn: relation.creado_en || destination.creado_en || palabra?.creado_en || null,
    });
  });

  const inverseRelations = palabra?.traduccionesDestino || palabra?.traducciones_destino || [];
  inverseRelations.forEach((relation) => {
    const origin = relation.palabraOrigen || relation.palabra_origen;
    if (!origin || origin.eliminado_en) return;
    const originWordId = origin.palabra_id ?? origin.palabras_id ?? origin.id;
    if (sourceWordId != null && originWordId != null && String(originWordId) === String(sourceWordId)) return;

    const idioma = findIdioma(
      idiomas,
      origin.idioma_id || origin.idiomas_id,
      origin.idioma
    );
    const originLanguageId = getIdiomaId(idioma);
    const originDefinition = (origin.definiciones || []).find(
      (definition) => String(definition.idioma_definicion_id) === String(originLanguageId)
    );
    const legacyOriginDefinition = (palabra?.definiciones || []).find(
      (definition) => String(definition.idioma_definicion_id) === String(originLanguageId)
    );
    const ownExamples = (palabra?.ejemplos || []).filter((example) =>
      !example.idioma_significado_id || String(example.idioma_significado_id) === String(originLanguageId)
    );
    const examples = ownExamples.length
      ? ownExamples
      : (() => {
          const matchingOrigin = (origin.ejemplos || []).filter(
            (example) => !example.idioma_significado_id || (sourceLanguageId != null && String(example.idioma_significado_id) === String(sourceLanguageId))
          );
          return matchingOrigin.length ? matchingOrigin : (origin.ejemplos || []);
        })();
    translations.push({
      key: `translation-inverse-${relation.traduccion_palabra_id || relation.id || originWordId || origin.termino}`,
      direction: 'incoming',
      termino: origin.termino,
      fonetica: origin.transcripcion_fonetica || '',
      definicion: originDefinition?.definicion || legacyOriginDefinition?.definicion || getVisibleTranslationContext(relation.contexto, sourceTerm, origin.termino),
      definicionOrigen: sourceDefinition?.definicion || '',
      ejemplos: examples,
      idioma,
      estado: relation.estado,
      principal: relation.es_principal,
      creadoPor: relation.creadoPor || relation.creado_por || origin.creadoPor || origin.creado_por || palabra?.creadoPor || palabra?.creado_por || null,
      creadoEn: relation.creado_en || origin.creado_en || palabra?.creado_en || null,
    });
  });

  (palabra?.definiciones || []).forEach((definition, index) => {
    const parsed = parseDefinitionText(definition.definicion);
    const idioma = findIdioma(
      idiomas,
      definition.idioma_definicion_id,
      definition.idioma
    );
    if (String(getIdiomaId(idioma)) === String(sourceLanguageId)) return;
    translations.push({
      key: `definition-${definition.definicion_id || definition.id || index}`,
      termino: parsed.termino || parsed.destino || definition.definicion,
      definicion: parsed.destino || parsed.raw,
      definicionOrigen: parsed.origen,
      idioma,
      estado: definition.estado,
      definition,
      creadoPor: palabra?.creadoPor || palabra?.creado_por || null,
      creadoEn: palabra?.creado_en || null,
    });
  });

  const deduped = translations.filter(
    (item, index, list) =>
      index === list.findIndex(
        (candidate) =>
          String(candidate.termino).toLocaleLowerCase() === String(item.termino).toLocaleLowerCase() &&
          String(getIdiomaId(candidate.idioma) ?? getIdiomaNombre(candidate.idioma, '')) === String(getIdiomaId(item.idioma) ?? getIdiomaNombre(item.idioma, ''))
      )
  );

  return deduped.sort((a, b) => {
    const primaryDiff = Number(b.principal === true) - Number(a.principal === true);
    if (primaryDiff !== 0) return primaryDiff;
    const langDiff = getIdiomaNombre(a.idioma, '').localeCompare(getIdiomaNombre(b.idioma, ''), 'es');
    if (langDiff !== 0) return langDiff;
    return String(a.termino || '').localeCompare(String(b.termino || ''), 'es');
  });
};
