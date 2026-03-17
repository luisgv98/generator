/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  // Parseamos nuestro encabezado personalizado: [FEAT|FIX]: mensaje
  parserPreset: {
    parserOpts: {
      headerPattern: /^\[(?<type>FEAT|FIX)\]:\s(?<subject>.+)$/,
      headerCorrespondence: ['type', 'subject'],
    },
  },
  rules: {
    'type-enum': [2, 'always', ['FEAT', 'FIX']],
    'subject-empty': [2, 'never'],
    // Desactivamos restricciones de mayúsculas/minúsculas del subject
    'subject-case': [0],
  },
};
