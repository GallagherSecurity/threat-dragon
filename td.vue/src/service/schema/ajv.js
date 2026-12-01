import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const schemaV1 = require('@/assets/schema/threat-dragon-v1.schema');
const schemaV2 = require('@/assets/schema/threat-dragon-v2.schema');
const schemaV3 = require('@/assets/schema/threat-dragon-v3.schema');
const schemaOtm = require('@/assets/schema/open-threat-model.schema');
const schemaTmbom = require('@/assets/schema/threat-model.schema');
const schemaTemplate = require('@/assets/schema/owasp-threat-dragon-template.schema.json');
const schemaThreatLibrary = require('@/assets/schema/owasp-threat-dragon-threatLibrary.schema.json');
const schemaMitigationLibrary = require('@/assets/schema/owasp-threat-dragon-mitigationLibrary.schema.json');

const ajv = new Ajv({'allowUnionTypes' : true});
addFormats(ajv);

const validateV1 = ajv.compile(schemaV1);
const validateV2 = ajv.compile(schemaV2);
const validateV3 = ajv.compile(schemaV3);
const validateOtm = ajv.compile(schemaOtm);
const validateTmbom = ajv.compile(schemaTmbom);
const validateTemplate = ajv.compile(schemaTemplate);
const validateThreatLibrary = ajv.compile(schemaThreatLibrary);
const validateMitigationLibrary = ajv.compile(schemaMitigationLibrary);

export const isValid = (jsonFile) => {

    if (isV3(jsonFile)) { // try the latest V3 schema, which V2 models also match
        console.debug('Schema validate success');
    } else if (isV1(jsonFile)) { // try the V1 schema
        console.debug('Schema validate success for V1.x model');
    } else if (isTmBom(jsonFile)) { // try other formats
        console.debug('Schema validate success for Threat Model in TM-BOM');
    } else if (isOtm(jsonFile)) {
        console.debug('Schema validate success for Open Threat Model');
    } else {
        console.warn('Failed to validate', validateV3.errors);
        return false;
    }

    return true;
};

export const checkV2 = (jsonFile) => {
    validateV2(jsonFile);
    return validateV2.errors;
};

export const checkV3 = (jsonFile) => {
    validateV3(jsonFile);
    return validateV3.errors;
};

export const isV1 = (jsonFile) => {
    return validateV1(jsonFile);
};

export const isV2 = (jsonFile) => {
    return validateV2(jsonFile);
};

export const isV3 = (jsonFile) => {
    return validateV3(jsonFile);
};

const isTmBom = (jsonFile) => {
    return validateTmbom(jsonFile);
};

const checkTmBom = (jsonFile) => {
    validateTmbom(jsonFile);
    return validateTmbom.errors;
};

const isOtm = (jsonFile) => {
    return validateOtm(jsonFile);
};

const checkOtm = (jsonFile) => {
    validateOtm(jsonFile);
    return validateOtm.errors;
};

export const isTemplate = (jsonFile) => {
    return validateTemplate(jsonFile);
};

export const validateTemplateFormat = (jsonFile) => {
    if (validateTemplate(jsonFile)) {
        console.debug('Schema validate success for Template format');
        return { valid: true, errors: null };
    }
    console.warn('Failed to validate template', validateTemplate.errors);
    return { valid: false, errors: validateTemplate.errors };
};

export const validateThreatLibraryFormat = (jsonFile) => {
    if (validateThreatLibrary(jsonFile)) {
        console.debug('Schema validate success for Threat Library format');
        return { valid: true, errors: null };
    }
    console.warn('Failed to validate threat library', validateThreatLibrary.errors);
    return { valid: false, errors: validateThreatLibrary.errors };
};

export const validateMitigationLibraryFormat = (jsonFile) => {
    if (validateMitigationLibrary(jsonFile)) {
        console.debug('Schema validate success for Mitigation Library format');
        return { valid: true, errors: null };
    }
    console.warn('Failed to validate mitigation library', validateMitigationLibrary.errors);
    return { valid: false, errors: validateMitigationLibrary.errors };
};

export default {
    checkOtm,
    checkTmBom,
    checkV2,
    checkV3,
    isV1,
    isV2,
    isV3,
    isOtm,
    isTmBom,
    isValid,
    isTemplate,
    validateTemplateFormat,
    validateThreatLibraryFormat,
    validateMitigationLibraryFormat
};
