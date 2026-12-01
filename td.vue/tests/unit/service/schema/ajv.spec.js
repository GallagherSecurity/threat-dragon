import schema from '@/service/schema/ajv';
import tmModel from './test-threat-model';
import otmModel from './otm_example';
import v1Model from './test-v1-model';
import v2Model from './test-v2-model';
import template from './test-template';

describe('service/schema/ajv.js', () => {
    const invalidV2Model = JSON.parse(JSON.stringify(v2Model));
    delete invalidV2Model.summary.title;
    const invalidTmModel = JSON.parse(JSON.stringify(tmModel));
    invalidTmModel['version'] = 0;

    const validMitigation = { mitigationId: 'mitigation-1', number: 1, title: 'Encrypt', description: '', status: 'Recommended', clauses: [], mandatory: false };
    const validThreat = { title: 'Threat', status: 'Open', severity: 'TBD', type: 'Tampering', description: '', mitigations: [validMitigation] };
    const withoutKey = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));

    // saved models hold the threats in the data of each cell
    const modelWithThreat = (threat) => ({
        ...v2Model,
        detail: {
            ...v2Model.detail,
            diagrams: [{
                id: 0, title: 'Diagram', diagramType: 'STRIDE', thumbnail: 'thumbnail.jpg', version: '2.6.2',
                cells: [{ id: 'cell-1', shape: 'process', zIndex: 1, data: { type: 'tm.Process', hasOpenThreats: true, threats: [threat] } }]
            }]
        }
    });
    const modelWithMitigation = (mitigation) => modelWithThreat({ ...validThreat, mitigations: [mitigation] });
    const templateWithMitigation = (mitigation) => ({ ...template, model: modelWithMitigation(mitigation) });

    const invalidMitigations = [
        ['an unknown status', { ...validMitigation, status: 'Done' }],
        ['no mitigationId', withoutKey(validMitigation, 'mitigationId')],
        ['no title', withoutKey(validMitigation, 'title')],
        ['no status', withoutKey(validMitigation, 'status')],
        ['no clauses', withoutKey(validMitigation, 'clauses')],
        ['no mandatory flag', withoutKey(validMitigation, 'mandatory')],
        ['a clause without a standard', { ...validMitigation, clauses: [{ clause: 'A.8.24' }] }]
    ];

    beforeEach(() => {
        console.debug = jest.fn();
        console.warn = jest.fn();
    });

    describe('isValid', () => {
        it('validates V1 models', () => {
            expect(schema.isValid(v1Model)).toBe(true);
            expect(console.warn).not.toHaveBeenCalled();
        });

        it('validates V2 models', () => {
            expect(schema.isValid(v2Model)).toBe(true);
            expect(console.warn).not.toHaveBeenCalled();
        });

        it('rejects models with an invalid mitigation', () => {
            expect(schema.isValid(modelWithMitigation({ ...validMitigation, status: 'Done' }))).toBe(false);
        });

        it('validates TM models', () => {
            expect(schema.isValid(tmModel)).toBe(true);
            expect(console.warn).not.toHaveBeenCalled();
        });

        it('validates OTM models', () => {
            expect(schema.isValid(otmModel)).toBe(true);
            expect(console.warn).not.toHaveBeenCalled();
        });

        it('detects no schema match', () => {
            expect(schema.isValid({'invalidJson': 'made up'})).toBe(false);
            expect(console.warn).toHaveBeenCalled();
        });

        it('rejects invalid JSON', () => {
            expect(schema.isValid('invalidJson')).toBe(false);
            expect(console.warn).toHaveBeenCalled();
        });
    });

    describe('checkTmBom', () => {
        it('reports TM-BOM schema passing', () => {
            const report = schema.checkTmBom(tmModel);
            expect(report).toBe(null);
        });

        it('reports TM-BOM schema errors', () => {
            const report = schema.checkTmBom(invalidTmModel);
            expect(report[0].message).toBe('must be string');
        });

    });

    describe('checkV2', () => {
        it('reports V2 schema passing', () => {
            const report = schema.checkV2(v2Model);
            expect(report).toBe(null);
        });

        it('reports V2 schema errors', () => {
            const report = schema.checkV2(invalidV2Model);
            expect(report[0].message).toContain("required property 'title'");
        });

    });

    describe('checkV3', () => {
        it('reports V3 schema passing', () => {
            expect(schema.checkV3(modelWithMitigation(validMitigation))).toBe(null);
        });

        it('reports V3 schema errors', () => {
            const report = schema.checkV3(modelWithMitigation({ ...validMitigation, status: 'Done' }));
            expect(report[0].instancePath).toContain('/data/threats/0/mitigations/0/status');
        });
    });

    describe('isV1', () => {
        it('validates V1 Threat Dragon models', () => {
            expect(schema.isV1(v1Model)).toBe(true);
        });

        it('rejects invalid V1 Threat Dragon models', () => {
            const invalidModel = JSON.parse(JSON.stringify(v1Model));
            delete invalidModel.summary.title;
            expect(schema.isV1(invalidModel)).toBe(false);
        });

        it('rejects other models', () => {
            expect(schema.isV1(tmModel)).toBe(false);
            expect(schema.isV1(otmModel)).toBe(false);
            expect(schema.isV1(v2Model)).toBe(false);
        });

        it('rejects invalid JSON', () => {
            expect(schema.isV1('invalidJson')).toBe(false);
        });
    });

    describe('isV2', () => {
        it('validates V2 Threat Dragon models', () => {
            expect(schema.isV2(v2Model)).toBe(true);
        });

        it('rejects invalid V2 Threat Dragon models', () => {
            expect(schema.isV2(invalidV2Model)).toBe(false);
        });

        it('rejects other models', () => {
            expect(schema.isV2(tmModel)).toBe(false);
            expect(schema.isV2(otmModel)).toBe(false);
            expect(schema.isV2(v1Model)).toBe(false);
        });

        it('rejects invalid JSON', () => {
            expect(schema.isV2('invalidJson')).toBe(false);
        });
    });

    describe('isV3', () => {
        it('validates models with a valid mitigation', () => {
            expect(schema.isV3(modelWithMitigation(validMitigation))).toBe(true);
        });

        it('validates V2 models', () => {
            expect(schema.isV3(v2Model)).toBe(true);
        });

        it('validates threats without mitigations', () => {
            expect(schema.isV3(modelWithThreat(withoutKey(validThreat, 'mitigations')))).toBe(true);
        });

        it('validates threats with a numeric score', () => {
            expect(schema.isV3(modelWithThreat({ ...validThreat, score: 33 }))).toBe(true);
        });

        it('validates EOP threats without a type', () => {
            expect(schema.isV3(modelWithThreat({ ...validThreat, type: null, eopGameId: 'cornucopia' }))).toBe(true);
        });

        it.each(invalidMitigations)('rejects a mitigation with %s', (_, mitigation) => {
            expect(schema.isV3(modelWithMitigation(mitigation))).toBe(false);
        });

        it('rejects V1 models', () => {
            expect(schema.isV3(v1Model)).toBe(false);
        });

        it('rejects TM models', () => {
            expect(schema.isV3(tmModel)).toBe(false);
        });

        it('rejects OTM models', () => {
            expect(schema.isV3(otmModel)).toBe(false);
        });

        it('rejects invalid JSON', () => {
            expect(schema.isV3('invalidJson')).toBe(false);
        });
    });

    describe('isTmBom', () => {
        it('validates TM models', () => {
            expect(schema.isTmBom(tmModel)).toBe(true);
        });

        it('rejects invalid TM models', () => {
            expect(schema.isTmBom(invalidTmModel)).toBe(false);
        });

        it('rejects other models', () => {
            expect(schema.isTmBom(otmModel)).toBe(false);
            expect(schema.isTmBom(v1Model)).toBe(false);
            expect(schema.isTmBom(v2Model)).toBe(false);
        });

        it('rejects invalid JSON', () => {
            expect(schema.isTmBom('invalidJson')).toBe(false);
        });
    });

    describe('isOtm', () => {
        it('validates OTM models', () => {
            expect(schema.isOtm(otmModel)).toBe(true);
        });

        it('rejects invalid OTM models', () => {
            const invalidModel = JSON.parse(JSON.stringify(otmModel));
            invalidModel['otmVersion'] = 0;
            expect(schema.isOtm(invalidModel)).toBe(false);
        });

        it('rejects other models', () => {
            expect(schema.isOtm(tmModel)).toBe(false);
            expect(schema.isOtm(v1Model)).toBe(false);
            expect(schema.isOtm(v2Model)).toBe(false);
        });

        it('rejects invalid JSON', () => {
            expect(schema.isOtm('invalidJson')).toBe(false);
        });
    });

    describe('isTemplate', () => {
        it('validates templates', () => {
            expect(schema.isTemplate(template)).toBe(true);
        });

        it('rejects standard models', () => {
            expect(schema.isTemplate(v2Model)).toBe(false);
        });
    });

    describe('validateTemplateFormat', () => {
        it('reports valid template format', () => {
            expect(schema.validateTemplateFormat(template).valid).toBe(true);
            expect(console.warn).not.toHaveBeenCalled();
        });

        it('reports a valid template with a mitigation', () => {
            expect(schema.validateTemplateFormat(templateWithMitigation(validMitigation)).valid).toBe(true);
        });

        it.each(invalidMitigations)('rejects a template mitigation with %s', (_, mitigation) => {
            expect(schema.validateTemplateFormat(templateWithMitigation(mitigation)).valid).toBe(false);
        });

        it('rejects invalid template format', () => {
            expect(schema.validateTemplateFormat(v2Model).valid).toBe(false);
            expect(console.warn).toHaveBeenCalled();
        });
    });

    describe('validateThreatLibraryFormat', () => {
        const threat = { title: 'Threat', modelType: 'STRIDE', type: 'Tampering', description: '' };
        const libraryWith = (mitigation) => ({ threatLibrary: [{ ...threat, mitigations: [mitigation] }] });

        it('reports a valid threat library', () => {
            expect(schema.validateThreatLibraryFormat(libraryWith(validMitigation)).errors).toBe(null);
        });

        it('rejects an invalid mitigation', () => {
            expect(schema.validateThreatLibraryFormat(libraryWith({ ...validMitigation, status: 'Done' })).valid).toBe(false);
        });
    });

    describe('validateMitigationLibraryFormat', () => {
        it('reports a valid mitigation library', () => {
            expect(schema.validateMitigationLibraryFormat({ mitigationLibrary: [validMitigation] }).errors).toBe(null);
        });

        it('rejects an invalid mitigation', () => {
            expect(schema.validateMitigationLibraryFormat({ mitigationLibrary: [{ ...validMitigation, status: 'Done' }] }).valid).toBe(false);
        });
    });

});
