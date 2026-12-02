import Ajv2020 from 'ajv/dist/2020.js';

import addFormats from 'ajv-formats';

import schema from './case-input.schema.json' with { type: 'json' };

const ajv = new Ajv2020();

addFormats(ajv);

const validate = ajv.compile(schema);

export function validateSnapshot(snapshot) {
  if (!validate(snapshot)) throw new Error(ajv.errorsText(validate.errors));
}
