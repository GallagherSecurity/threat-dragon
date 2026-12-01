import { expect } from 'chai';
import sinon from 'sinon';

import { computeThreatHash, importThreatLibraryAsync } from '../../src/controllers/threatLibraryImport.js';
import { computeMitigationHash } from '../../src/controllers/mitigationCatalogueController.js';

describe('controllers/threatLibraryImport.js', () => {
    const accessToken = 'token';
    let mockRepository;

    const getThreat = (title, mitigations) => ({ id: title, title, modelType: 'STRIDE', type: 'Tampering', description: 'description', mitigations });
    const getMitigation = (title) => ({ title, description: 'description', status: 'Recommended', clauses: [] });

    const savedThreats = () => mockRepository.bulkSaveThreatsAsync.firstCall.args[1];
    const savedMitigationId = (title) => mockRepository.bulkSaveMitigationsAsync.firstCall.args[1].find((m) => m.title === title).id;

    beforeEach(() => {
        mockRepository = {
            listThreatsAsync: sinon.stub().resolves({ threats: [] }),
            listMitigationsAsync: sinon.stub().resolves({ mitigations: [] }),
            listStandardsAsync: sinon.stub().resolves({ standards: [] }),
            bulkSaveThreatsAsync: sinon.stub().resolves(),
            bulkSaveMitigationsAsync: sinon.stub().resolves(),
            initializeMitigationCatalogueAsync: sinon.stub().resolves(),
            updateThreatMitigationRefsAsync: sinon.stub().resolves()
        };
    });

    describe('threat repeated within the library', () => {
        let results;

        beforeEach(async () => {
            results = await importThreatLibraryAsync(mockRepository, accessToken, [
                getThreat('Threat', [getMitigation('A'), getMitigation('B')]),
                getThreat(' threat ', [getMitigation('B'), getMitigation('C')])
            ]);
        });

        it('creates the threat once', () => {
            expect(results.created).to.equal(1);
        });

        it('counts the repeat as skipped', () => {
            expect(results.skipped).to.equal(1);
        });

        it('creates each mitigation once', () => {
            expect(results.mitigationsCreated).to.equal(3);
        });

        it('links the mitigations of every copy once', () => {
            expect(savedThreats()[0].mitigationRefs).to.deep.equal(['A', 'B', 'C'].map(savedMitigationId));
        });

        it('does not embed the mitigations in the saved threat', () => {
            expect(savedThreats()[0]).not.to.have.property('mitigations');
        });
    });

    it('links mitigations when only a later copy has them', async () => {
        await importThreatLibraryAsync(mockRepository, accessToken, [getThreat('Threat'), getThreat('Threat', [getMitigation('A')])]);
        expect(savedThreats()[0].mitigationRefs).to.deep.equal([savedMitigationId('A')]);
    });

    it('does not share mitigations between different threats', async () => {
        await importThreatLibraryAsync(mockRepository, accessToken, [
            getThreat('First', [getMitigation('A')]),
            getThreat('Second', [getMitigation('B')])
        ]);
        expect(savedThreats().map((t) => t.mitigationRefs)).to.deep.equal([[savedMitigationId('A')], [savedMitigationId('B')]]);
    });

    it('links an existing catalogue mitigation', async () => {
        mockRepository.listMitigationsAsync.resolves({ mitigations: [{ id: 'existing', hash: computeMitigationHash(getMitigation('A')) }] });
        await importThreatLibraryAsync(mockRepository, accessToken, [getThreat('Threat', [getMitigation('A')])]);
        expect(savedThreats()[0].mitigationRefs).to.deep.equal(['existing']);
    });

    it('shortens a long description', async () => {
        await importThreatLibraryAsync(mockRepository, accessToken, [{ ...getThreat('Threat'), description: 'x'.repeat(151) }]);
        expect(savedThreats()[0].briefDescription).to.equal('x'.repeat(150) + '...');
    });

    it('imports entries without any details', async () => {
        await importThreatLibraryAsync(mockRepository, accessToken, [{ mitigations: [{ title: 'A' }] }]);
        expect(savedThreats()[0].briefDescription).to.equal('');
    });

    describe('library without mitigations', () => {
        beforeEach(async () => {
            await importThreatLibraryAsync(mockRepository, accessToken, [getThreat('Threat')]);
        });

        it('saves the threat without links', () => {
            expect(savedThreats()[0].mitigationRefs).to.deep.equal([]);
        });

        it('does not save mitigations', () => {
            expect(mockRepository.bulkSaveMitigationsAsync).not.to.have.been.called;
        });
    });

    describe('threat already in the catalogue', () => {
        let results;

        beforeEach(async () => {
            mockRepository.listThreatsAsync.resolves({
                threats: [{ id: 'existing', hash: computeThreatHash(getThreat('Threat')), mitigationRefs: ['linked'] }]
            });
            results = await importThreatLibraryAsync(mockRepository, accessToken, [
                getThreat('Threat', [getMitigation('A')]),
                getThreat('Threat', [getMitigation('B')])
            ]);
        });

        it('does not create the threat', () => {
            expect(mockRepository.bulkSaveThreatsAsync).not.to.have.been.called;
        });

        it('adds the mitigations of every copy to its links', () => {
            expect(mockRepository.updateThreatMitigationRefsAsync).to.have.been.calledWith(accessToken, {
                existing: ['linked', savedMitigationId('A'), savedMitigationId('B')]
            });
        });

        it('counts the linked threat', () => {
            expect(results.threatsLinked).to.equal(1);
        });
    });

    it('leaves an existing threat alone when there is nothing to link', async () => {
        mockRepository.listThreatsAsync.resolves({ threats: [{ id: 'existing', hash: computeThreatHash(getThreat('Threat')) }] });
        await importThreatLibraryAsync(mockRepository, accessToken, [getThreat('Threat')]);
        expect(mockRepository.updateThreatMitigationRefsAsync).to.have.been.calledWith(accessToken, {});
    });

    it('initializes the mitigation catalogue when needed', async () => {
        mockRepository.listMitigationsAsync.resolves({ mitigations: [], status: 'NOT_INITIALIZED' });
        await importThreatLibraryAsync(mockRepository, accessToken, [getThreat('Threat', [getMitigation('A')])]);
        expect(mockRepository.initializeMitigationCatalogueAsync).to.have.been.calledOnceWith(accessToken);
    });

    it('does not save threats when saving the mitigations fails', async () => {
        mockRepository.bulkSaveMitigationsAsync.rejects(new Error('save failed'));
        await importThreatLibraryAsync(mockRepository, accessToken, [getThreat('Threat', [getMitigation('A')])]).catch(() => null);
        expect(mockRepository.bulkSaveThreatsAsync).not.to.have.been.called;
    });
});
